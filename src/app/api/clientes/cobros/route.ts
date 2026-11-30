import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2 } from "@/lib/units";

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const idCliente = Number(body.id_cliente);
    const monto = round2(Number(body.monto));
    const metodo = body.metodo_pago || "EFECTIVO";

    if (!idCliente || monto <= 0) {
      return NextResponse.json(
        { error: "Cliente y monto válido son obligatorios." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({
        where: { id_cliente: idCliente },
      });
      if (!cliente) throw new Error("Cliente no encontrado.");

      const saldoActual = Number(cliente.saldo_fiado);
      const montoAplicar = Math.min(monto, saldoActual);
      if (montoAplicar <= 0) {
        throw new Error("El cliente no posee saldo pendiente en cuenta corriente.");
      }

      const turnoAbierto = await tx.turnoCaja.findFirst({
        where: { id_sucursal: auth.user.id_sucursal, estado: "ABIERTA" },
      });

      const cobro = await tx.cobroFiado.create({
        data: {
          id_cliente: idCliente,
          id_usuario: auth.user.id_usuario,
          id_turno: turnoAbierto?.id_turno ?? null,
          monto: montoAplicar,
          metodo_pago: metodo,
        },
      });

      const updatedCliente = await tx.cliente.update({
        where: { id_cliente: idCliente },
        data: { saldo_fiado: round2(saldoActual - montoAplicar) },
      });

      return { cobro, cliente: updatedCliente };
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "COBRO_FIADO",
      entidad_id: result.cobro.id_cobro,
      accion: "REGISTRAR_COBRO",
      detalle: { id_cliente: idCliente, monto: Number(result.cobro.monto) },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo registrar el cobro.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
