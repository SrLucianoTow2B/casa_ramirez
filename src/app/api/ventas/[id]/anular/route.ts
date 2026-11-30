import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2, round3 } from "@/lib/units";

export async function POST(
  req: Request,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const idVenta = Number(context.params.id);
  const body = await req.json().catch(() => ({}));
  const motivo = String(body.motivo || "Anulación de venta").trim();

  try {
    await prisma.$transaction(async (tx) => {
      const venta = await tx.venta.findUnique({
        where: { id_venta: idVenta },
        include: { detalles: true, pagos: true },
      });

      if (!venta) throw new Error("Venta no encontrada.");
      if (venta.estado === "ANULADA") {
        throw new Error("La venta ya se encuentra anulada.");
      }

      for (const det of venta.detalles) {
        const prod = await tx.producto.findUnique({
          where: { id_producto: det.id_producto },
        });
        if (!prod) continue;

        const stockAnterior = Number(prod.stock_actual);
        const nuevoSuelto = round3(Number(prod.stock_suelto) + Number(det.cantidad_base));
        const nuevoActual = round3(stockAnterior + Number(det.cantidad_base));

        await tx.producto.update({
          where: { id_producto: prod.id_producto },
          data: {
            stock_suelto: nuevoSuelto,
            stock_actual: nuevoActual,
          },
        });

        await tx.movimientoStock.create({
          data: {
            id_producto: prod.id_producto,
            id_usuario: auth.user.id_usuario,
            tipo: "ANULACION_VENTA",
            cantidad_delta: Number(det.cantidad_base),
            stock_anterior: stockAnterior,
            stock_nuevo: nuevoActual,
            motivo: `Anulación ${venta.numero_ticket}: ${motivo}`,
            referencia_tipo: "VENTA",
            referencia_id: venta.id_venta,
          },
        });
      }

      const montoFiado = round2(
        venta.pagos
          .filter((p) => p.metodo_pago === "CUENTA_CORRIENTE")
          .reduce((acc, p) => acc + Number(p.monto), 0)
      );
      if (montoFiado > 0 && venta.id_cliente) {
        const cliente = await tx.cliente.findUnique({
          where: { id_cliente: venta.id_cliente },
        });
        if (cliente) {
          await tx.cliente.update({
            where: { id_cliente: venta.id_cliente },
            data: {
              saldo_fiado: Math.max(0, round2(Number(cliente.saldo_fiado) - montoFiado)),
            },
          });
        }
      }

      await tx.venta.update({
        where: { id_venta: idVenta },
        data: { estado: "ANULADA" },
      });
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "VENTA",
      entidad_id: idVenta,
      accion: "ANULAR_VENTA",
      detalle: { motivo },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo anular la venta.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
