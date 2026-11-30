import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2 } from "@/lib/units";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const turnoAbierto = await prisma.turnoCaja.findFirst({
    where: { id_sucursal: auth.user.id_sucursal, estado: "ABIERTA" },
    include: {
      usuarioApertura: { select: { nombre: true } },
      ventas: {
        where: { estado: "COMPLETADA" },
        include: {
          usuario: { select: { id_usuario: true, nombre: true } },
          pagos: true,
        },
      },
      cobrosFiado: true,
    },
    orderBy: { fecha_apertura: "desc" },
  });

  let resumen = null;
  if (turnoAbierto) {
    const porMetodo: Record<string, number> = {
      EFECTIVO: 0,
      TRANSFERENCIA: 0,
      DEBITO: 0,
      CREDITO: 0,
      CUENTA_CORRIENTE: 0,
    };
    const porUsuarioMap = new Map<string, { nombre: string; cantidad: number; total: number }>();

    for (const v of turnoAbierto.ventas) {
      for (const p of v.pagos) {
        porMetodo[p.metodo_pago] = round2(
          (porMetodo[p.metodo_pago] || 0) + Number(p.monto)
        );
      }
      const key = String(v.usuario.id_usuario);
      const prev = porUsuarioMap.get(key) || {
        nombre: v.usuario.nombre,
        cantidad: 0,
        total: 0,
      };
      prev.cantidad += 1;
      prev.total = round2(prev.total + Number(v.total));
      porUsuarioMap.set(key, prev);
    }

    const cobrosFiadoEfectivo = round2(
      turnoAbierto.cobrosFiado
        .filter((c) => c.metodo_pago === "EFECTIVO")
        .reduce((acc, c) => acc + Number(c.monto), 0)
    );
    const cobrosFiadoOtros = round2(
      turnoAbierto.cobrosFiado
        .filter((c) => c.metodo_pago !== "EFECTIVO")
        .reduce((acc, c) => acc + Number(c.monto), 0)
    );

    const totalVendido = round2(
      turnoAbierto.ventas.reduce((acc, v) => acc + Number(v.total), 0)
    );
    const efectivoEsperado = round2(
      Number(turnoAbierto.monto_inicial) + porMetodo.EFECTIVO + cobrosFiadoEfectivo
    );

    resumen = {
      cantidad_ventas: turnoAbierto.ventas.length,
      total_vendido: totalVendido,
      por_metodo: porMetodo,
      por_usuario: Array.from(porUsuarioMap.values()),
      cobros_fiado_efectivo: cobrosFiadoEfectivo,
      cobros_fiado_otros: cobrosFiadoOtros,
      efectivo_esperado: efectivoEsperado,
    };
  }

  const historial = await prisma.turnoCaja.findMany({
    where: { id_sucursal: auth.user.id_sucursal, estado: "CERRADA" },
    include: {
      usuarioApertura: { select: { nombre: true } },
      usuarioCierre: { select: { nombre: true } },
      _count: { select: { ventas: true } },
    },
    orderBy: { fecha_cierre: "desc" },
    take: 25,
  });

  return NextResponse.json({
    turnoAbierto,
    resumen,
    historial,
  });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const accion = String(body.accion || "");

    if (accion === "ABRIR") {
      const yaAbierta = await prisma.turnoCaja.findFirst({
        where: { id_sucursal: auth.user.id_sucursal, estado: "ABIERTA" },
      });
      if (yaAbierta) {
        return NextResponse.json(
          { error: "Ya existe un turno de caja abierto." },
          { status: 400 }
        );
      }

      const montoInicial = Math.max(0, round2(Number(body.monto_inicial || 0)));
      const turno = await prisma.turnoCaja.create({
        data: {
          id_sucursal: auth.user.id_sucursal,
          id_usuario_apertura: auth.user.id_usuario,
          monto_inicial: montoInicial,
          estado: "ABIERTA",
        },
      });

      await registrarAuditoria({
        id_usuario: auth.user.id_usuario,
        entidad: "CAJA",
        entidad_id: turno.id_turno,
        accion: "ABRIR_CAJA",
        detalle: { monto_inicial: montoInicial },
      });

      return NextResponse.json({ turno }, { status: 201 });
    }

    if (accion === "CERRAR") {
      const turnoAbierto = await prisma.turnoCaja.findFirst({
        where: { id_sucursal: auth.user.id_sucursal, estado: "ABIERTA" },
        include: {
          ventas: {
            where: { estado: "COMPLETADA" },
            include: { pagos: true },
          },
          cobrosFiado: true,
        },
      });
      if (!turnoAbierto) {
        return NextResponse.json(
          { error: "No hay ningún turno abierto para cerrar." },
          { status: 400 }
        );
      }

      const ventasEfectivo = turnoAbierto.ventas.reduce(
        (acc, v) =>
          acc +
          v.pagos
            .filter((p) => p.metodo_pago === "EFECTIVO")
            .reduce((s, p) => s + Number(p.monto), 0),
        0
      );
      const cobrosEfectivo = turnoAbierto.cobrosFiado
        .filter((c) => c.metodo_pago === "EFECTIVO")
        .reduce((acc, c) => acc + Number(c.monto), 0);

      const esperado = round2(
        Number(turnoAbierto.monto_inicial) + ventasEfectivo + cobrosEfectivo
      );
      const real = round2(Number(body.monto_real_efectivo ?? esperado));
      const diferencia = round2(real - esperado);

      const cerrado = await prisma.turnoCaja.update({
        where: { id_turno: turnoAbierto.id_turno },
        data: {
          id_usuario_cierre: auth.user.id_usuario,
          fecha_cierre: new Date(),
          monto_esperado_efectivo: esperado,
          monto_real_efectivo: real,
          diferencia,
          estado: "CERRADA",
          observaciones: body.observaciones ? String(body.observaciones).trim() : null,
        },
      });

      await registrarAuditoria({
        id_usuario: auth.user.id_usuario,
        entidad: "CAJA",
        entidad_id: cerrado.id_turno,
        accion: "CERRAR_CAJA",
        detalle: { esperado, real, diferencia },
      });

      return NextResponse.json({ turno: cerrado });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error caja:", error);
    return NextResponse.json(
      { error: "No se pudo procesar la operación de caja." },
      { status: 400 }
    );
  }
}
