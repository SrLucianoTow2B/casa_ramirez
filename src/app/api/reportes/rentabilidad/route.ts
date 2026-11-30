import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { exportRowsToCsv } from "@/lib/audit";
import { round2, round3 } from "@/lib/units";
import type { Rubro } from "@prisma/client";

export async function GET(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const desdeStr = searchParams.get("desde");
  const hastaStr = searchParams.get("hasta");
  const rubro = searchParams.get("rubro") as Rubro | null;
  const format = searchParams.get("format");

  const now = new Date();
  const desde = desdeStr
    ? new Date(`${desdeStr}T00:00:00`)
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const hasta = hastaStr ? new Date(`${hastaStr}T23:59:59`) : now;

  const detalles = await prisma.detalleVenta.findMany({
    where: {
      venta: {
        estado: "COMPLETADA",
        fecha: { gte: desde, lte: hasta },
      },
      ...(rubro ? { producto: { rubro } } : {}),
    },
    include: {
      venta: { select: { fecha: true, numero_ticket: true, descuento: true } },
      producto: {
        select: {
          id_producto: true,
          nombre: true,
          codigo_barra: true,
          rubro: true,
          unidad_base: true,
        },
      },
    },
  });

  let ingresosTotales = 0;
  let costoTotal = 0;

  const porRubro: Record<
    string,
    { rubro: string; ventas: number; costo: number; ganancia: number }
  > = {
    LIMPIEZA: { rubro: "LIMPIEZA", ventas: 0, costo: 0, ganancia: 0 },
    FERRETERIA: { rubro: "FERRETERIA", ventas: 0, costo: 0, ganancia: 0 },
    LIBRERIA: { rubro: "LIBRERIA", ventas: 0, costo: 0, ganancia: 0 },
  };

  const rankingMap = new Map<
    number,
    {
      id_producto: number;
      nombre: string;
      rubro: string;
      unidad_base: string;
      cantidad_base_vendida: number;
      ingresos: number;
      costo: number;
      ganancia: number;
    }
  >();

  for (const d of detalles) {
    const ventaLinea = Number(d.subtotal);
    const costoLinea = round2(
      Number(d.cantidad_base) * Number(d.costo_unitario_historico)
    );
    const gananciaLinea = round2(ventaLinea - costoLinea);

    ingresosTotales = round2(ingresosTotales + ventaLinea);
    costoTotal = round2(costoTotal + costoLinea);

    const r = d.producto.rubro;
    if (porRubro[r]) {
      porRubro[r].ventas = round2(porRubro[r].ventas + ventaLinea);
      porRubro[r].costo = round2(porRubro[r].costo + costoLinea);
      porRubro[r].ganancia = round2(porRubro[r].ganancia + gananciaLinea);
    }

    const prev = rankingMap.get(d.id_producto) || {
      id_producto: d.id_producto,
      nombre: d.producto.nombre,
      rubro: r,
      unidad_base: d.producto.unidad_base,
      cantidad_base_vendida: 0,
      ingresos: 0,
      costo: 0,
      ganancia: 0,
    };

    prev.cantidad_base_vendida = round3(
      prev.cantidad_base_vendida + Number(d.cantidad_base)
    );
    prev.ingresos = round2(prev.ingresos + ventaLinea);
    prev.costo = round2(prev.costo + costoLinea);
    prev.ganancia = round2(prev.ganancia + gananciaLinea);
    rankingMap.set(d.id_producto, prev);
  }

  const ranking = Array.from(rankingMap.values()).sort(
    (a, b) => b.ingresos - a.ingresos
  );

  const gananciaNeta = round2(ingresosTotales - costoTotal);
  const margenPromedio =
    ingresosTotales > 0 ? round2((gananciaNeta / ingresosTotales) * 100) : 0;

  if (format === "csv") {
    const csv = exportRowsToCsv(
      [
        "Producto",
        "Rubro",
        "Unidad Base",
        "Cantidad Vendida",
        "Ingresos ($)",
        "Costo ($)",
        "Ganancia Neta ($)",
      ],
      ranking.map((r) => [
        r.nombre,
        r.rubro,
        r.unidad_base,
        r.cantidad_base_vendida,
        r.ingresos.toFixed(2),
        r.costo.toFixed(2),
        r.ganancia.toFixed(2),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="reporte_rentabilidad_casa_ramirez.csv"',
      },
    });
  }

  return NextResponse.json({
    resumen: {
      ingresos_totales: ingresosTotales,
      costo_total: costoTotal,
      ganancia_neta: gananciaNeta,
      margen_promedio: margenPromedio,
    },
    por_rubro: Object.values(porRubro),
    ranking,
  });
}
