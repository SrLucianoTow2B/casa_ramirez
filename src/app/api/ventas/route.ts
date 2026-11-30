import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import {
  computeUnitPriceForSaleUnit,
  convertToBaseQuantity,
  round2,
} from "@/lib/units";
import { deductStockWithAutoOpen } from "@/lib/stock-service";
import type { MetodoPagoType, UnidadVentaType } from "@/types";

interface VentaItemInput {
  id_producto: number;
  unidad_vendida: UnidadVentaType;
  cantidad: number;
}

interface PagoInput {
  metodo_pago: MetodoPagoType;
  monto: number;
  referencia?: string;
}

export async function GET(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const limit = Math.min(100, Number(searchParams.get("limit") || 30));

  const ventas = await prisma.venta.findMany({
    include: {
      usuario: { select: { nombre: true, username: true } },
      cliente: { select: { nombre: true } },
      pagos: true,
      comprobantes: true,
      detalles: {
        include: {
          producto: { select: { nombre: true, rubro: true, unidad_base: true } },
        },
      },
    },
    orderBy: { fecha: "desc" },
    take: limit,
  });

  return NextResponse.json({ ventas });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const items = (body.items || []) as VentaItemInput[];
    const pagos = (body.pagos || []) as PagoInput[];
    const descuento = Math.max(0, round2(Number(body.descuento || 0)));
    const idCliente = body.id_cliente ? Number(body.id_cliente) : null;
    const tipoComprobante = body.tipo_comprobante || "TICKET";

    if (items.length === 0) {
      return NextResponse.json(
        { error: "El carrito está vacío." },
        { status: 400 }
      );
    }

    if (pagos.length === 0) {
      return NextResponse.json(
        { error: "Debe indicar al menos un medio de pago." },
        { status: 400 }
      );
    }

    const tieneCuentaCorriente = pagos.some(
      (p) => p.metodo_pago === "CUENTA_CORRIENTE"
    );
    if (tieneCuentaCorriente && !idCliente) {
      return NextResponse.json(
        { error: "Para vender en Cuenta Corriente debe seleccionar un cliente." },
        { status: 400 }
      );
    }

    const ventaCompleta = await prisma.$transaction(async (tx) => {
      // Buscar turno de caja abierto en la sucursal del usuario
      const turnoAbierto = await tx.turnoCaja.findFirst({
        where: { id_sucursal: auth.user.id_sucursal, estado: "ABIERTA" },
        orderBy: { fecha_apertura: "desc" },
      });

      let subtotalVenta = 0;
      const detallesPreparados: Array<{
        id_producto: number;
        unidad_vendida: UnidadVentaType;
        cantidad_ingresada: number;
        cantidad_base: number;
        precio_unitario_venta: number;
        subtotal: number;
      }> = [];

      for (const item of items) {
        const prod = await tx.producto.findUnique({
          where: { id_producto: Number(item.id_producto) },
        });
        if (!prod || !prod.activo) {
          throw new Error(`Producto #${item.id_producto} no disponible.`);
        }

        const cantidadBase = convertToBaseQuantity({
          cantidad: Number(item.cantidad),
          unidadVendida: item.unidad_vendida,
          unidadBase: prod.unidad_base,
          unidadesPorBulto: Number(prod.unidades_por_bulto),
          permiteFraccion: prod.permite_fraccion,
        });

        const precioUnitario = computeUnitPriceForSaleUnit({
          precioVentaBase: Number(prod.precio_venta),
          precioBulto: prod.precio_bulto ? Number(prod.precio_bulto) : null,
          unidadVendida: item.unidad_vendida,
          unidadBase: prod.unidad_base,
          unidadesPorBulto: Number(prod.unidades_por_bulto),
        });

        const sub = round2(Number(item.cantidad) * precioUnitario);
        subtotalVenta = round2(subtotalVenta + sub);

        detallesPreparados.push({
          id_producto: prod.id_producto,
          unidad_vendida: item.unidad_vendida,
          cantidad_ingresada: Number(item.cantidad),
          cantidad_base: cantidadBase,
          precio_unitario_venta: precioUnitario,
          subtotal: sub,
        });
      }

      const totalVenta = round2(Math.max(0, subtotalVenta - descuento));
      const sumaPagos = round2(
        pagos.reduce((acc, p) => acc + Number(p.monto || 0), 0)
      );

      if (Math.abs(sumaPagos - totalVenta) > 0.05) {
        throw new Error(
          `La suma de los pagos ($${sumaPagos.toFixed(
            2
          )}) no coincide con el total de la venta ($${totalVenta.toFixed(2)}).`
        );
      }

      // Verificar límite de crédito si aplica Cuenta Corriente
      const montoFiado = round2(
        pagos
          .filter((p) => p.metodo_pago === "CUENTA_CORRIENTE")
          .reduce((acc, p) => acc + Number(p.monto), 0)
      );

      if (montoFiado > 0 && idCliente) {
        const cliente = await tx.cliente.findUnique({
          where: { id_cliente: idCliente },
        });
        if (!cliente) throw new Error("Cliente no encontrado.");
        const nuevoSaldo = round2(Number(cliente.saldo_fiado) + montoFiado);
        if (
          cliente.limite_credito !== null &&
          nuevoSaldo > Number(cliente.limite_credito)
        ) {
          throw new Error(
            `El saldo excede el límite de crédito de ${cliente.nombre} ($${Number(
              cliente.limite_credito
            ).toFixed(2)}).`
          );
        }
        await tx.cliente.update({
          where: { id_cliente: idCliente },
          data: { saldo_fiado: nuevoSaldo },
        });
      }

      const nowCode = `TK-${Date.now().toString().slice(-8)}-${Math.floor(
        100 + Math.random() * 900
      )}`;

      const venta = await tx.venta.create({
        data: {
          numero_ticket: nowCode,
          id_usuario: auth.user.id_usuario,
          id_cliente: idCliente,
          id_turno: turnoAbierto?.id_turno ?? null,
          subtotal: subtotalVenta,
          descuento,
          total: totalVenta,
          estado: "COMPLETADA",
        },
      });

      for (const det of detallesPreparados) {
        const { costoHistorico } = await deductStockWithAutoOpen(tx, {
          id_producto: det.id_producto,
          cantidadBase: det.cantidad_base,
          id_usuario: auth.user.id_usuario,
          referencia_tipo: "VENTA",
          referencia_id: venta.id_venta,
        });

        await tx.detalleVenta.create({
          data: {
            id_venta: venta.id_venta,
            id_producto: det.id_producto,
            unidad_vendida: det.unidad_vendida,
            cantidad_ingresada: det.cantidad_ingresada,
            cantidad_base: det.cantidad_base,
            precio_unitario_venta: det.precio_unitario_venta,
            costo_unitario_historico: costoHistorico,
            subtotal: det.subtotal,
          },
        });
      }

      await tx.pagoVenta.createMany({
        data: pagos.map((p) => ({
          id_venta: venta.id_venta,
          metodo_pago: p.metodo_pago,
          monto: round2(Number(p.monto)),
          referencia: p.referencia ? String(p.referencia).trim() : null,
        })),
      });

      const nroComprobante = `${
        tipoComprobante === "TICKET" ? "T" : tipoComprobante.replace("FACTURA_", "F")
      }-0001-${String(venta.id_venta).padStart(8, "0")}`;

      await tx.comprobante.create({
        data: {
          id_venta: venta.id_venta,
          tipo_comprobante: tipoComprobante,
          numero_comprobante: nroComprobante,
        },
      });

      return tx.venta.findUnique({
        where: { id_venta: venta.id_venta },
        include: {
          usuario: { select: { nombre: true, username: true } },
          cliente: { select: { nombre: true, cuit_cuil: true, condicion_iva: true } },
          pagos: true,
          comprobantes: true,
          detalles: {
            include: {
              producto: {
                select: {
                  nombre: true,
                  codigo_barra: true,
                  rubro: true,
                  unidad_base: true,
                },
              },
            },
          },
        },
      });
    });

    if (ventaCompleta) {
      await registrarAuditoria({
        id_usuario: auth.user.id_usuario,
        entidad: "VENTA",
        entidad_id: ventaCompleta.id_venta,
        accion: "CREAR_VENTA",
        detalle: {
          numero_ticket: ventaCompleta.numero_ticket,
          total: Number(ventaCompleta.total),
        },
      });
    }

    return NextResponse.json({ venta: ventaCompleta }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al procesar la venta.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
