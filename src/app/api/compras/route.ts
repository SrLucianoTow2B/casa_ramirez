import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, isAdminRole } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2, round3 } from "@/lib/units";
import type { UnidadCompraType } from "@/types";

interface CompraItemInput {
  id_producto: number;
  unidad_ingresada: UnidadCompraType;
  cantidad: number;
  costo_unitario_ingresado: number;
  recalculo_precio_venta: boolean;
  nuevo_margen?: number | null;
}

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const compras = await prisma.compra.findMany({
    include: {
      proveedor: { select: { razon_social: true } },
      usuario: { select: { nombre: true } },
      detalles: {
        include: {
          producto: { select: { nombre: true, unidad_base: true } },
        },
      },
    },
    orderBy: { fecha: "desc" },
    take: 50,
  });

  return NextResponse.json({ compras });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const idProveedor = Number(body.id_proveedor);
    const items = (body.items || []) as CompraItemInput[];
    const canEditCost = isAdminRole(auth.user.rol);

    if (!idProveedor || items.length === 0) {
      return NextResponse.json(
        { error: "Seleccione un proveedor y al menos un producto." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      let totalCompra = 0;

      const compra = await tx.compra.create({
        data: {
          id_proveedor: idProveedor,
          id_usuario: auth.user.id_usuario,
          tipo_comprobante: body.tipo_comprobante || "FACTURA",
          numero_comprobante: body.numero_comprobante
            ? String(body.numero_comprobante).trim()
            : null,
          observaciones: body.observaciones
            ? String(body.observaciones).trim()
            : null,
          total: 0,
        },
      });

      for (const item of items) {
        const prod = await tx.producto.findUnique({
          where: { id_producto: Number(item.id_producto) },
        });
        if (!prod) {
          throw new Error(`Producto #${item.id_producto} no encontrado.`);
        }

        const cantidad = round3(Number(item.cantidad));
        if (cantidad <= 0) {
          throw new Error(`Cantidad inválida para ${prod.nombre}.`);
        }

        const esBulto =
          (item.unidad_ingresada === "PACK" || item.unidad_ingresada === "CAJA") &&
          Number(prod.unidades_por_bulto) > 1;
        const factor = esBulto ? Number(prod.unidades_por_bulto) : 1;
        const cantidadBase = round3(cantidad * factor);

        const costoIngresado = canEditCost
          ? round2(Number(item.costo_unitario_ingresado))
          : round2(Number(prod.precio_costo) * factor);

        const costoUnitarioBase = round2(costoIngresado / factor);
        const subtotal = round2(cantidad * costoIngresado);
        totalCompra = round2(totalCompra + subtotal);

        const stockAnterior = Number(prod.stock_actual);
        let nuevoBultos = prod.stock_bultos_cerrados;
        let nuevoSuelto = Number(prod.stock_suelto);

        if (esBulto && Number.isInteger(cantidad)) {
          nuevoBultos += cantidad;
        } else {
          nuevoSuelto = round3(nuevoSuelto + cantidadBase);
        }
        const nuevoTotal = round3(
          nuevoBultos * Number(prod.unidades_por_bulto) + nuevoSuelto
        );

        let nuevoPrecioVenta = Number(prod.precio_venta);
        const margenAplicar =
          item.nuevo_margen !== undefined && item.nuevo_margen !== null
            ? Number(item.nuevo_margen)
            : prod.margen_ganancia !== null
            ? Number(prod.margen_ganancia)
            : null;

        if (canEditCost && item.recalculo_precio_venta && margenAplicar !== null) {
          nuevoPrecioVenta = round2(costoUnitarioBase * (1 + margenAplicar / 100));
        }

        await tx.producto.update({
          where: { id_producto: prod.id_producto },
          data: {
            stock_bultos_cerrados: nuevoBultos,
            stock_suelto: nuevoSuelto,
            stock_actual: nuevoTotal,
            ...(canEditCost
              ? {
                  precio_costo: costoUnitarioBase,
                  margen_ganancia: margenAplicar,
                  precio_venta: nuevoPrecioVenta,
                }
              : {}),
          },
        });

        await tx.detalleCompra.create({
          data: {
            id_compra: compra.id_compra,
            id_producto: prod.id_producto,
            unidad_ingresada: item.unidad_ingresada,
            cantidad,
            factor_conversion: factor,
            costo_unitario_base: costoUnitarioBase,
            recalculo_precio_venta: Boolean(canEditCost && item.recalculo_precio_venta),
            subtotal,
          },
        });

        await tx.movimientoStock.create({
          data: {
            id_producto: prod.id_producto,
            id_usuario: auth.user.id_usuario,
            tipo: "COMPRA",
            cantidad_delta: cantidadBase,
            stock_anterior: stockAnterior,
            stock_nuevo: nuevoTotal,
            motivo: `Ingreso ${body.tipo_comprobante || "FACTURA"} ${
              body.numero_comprobante || "#" + compra.id_compra
            }`,
            referencia_tipo: "COMPRA",
            referencia_id: compra.id_compra,
          },
        });
      }

      return tx.compra.update({
        where: { id_compra: compra.id_compra },
        data: { total: totalCompra },
        include: {
          proveedor: true,
          detalles: { include: { producto: true } },
        },
      });
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "COMPRA",
      entidad_id: result.id_compra,
      accion: "REGISTRAR_COMPRA",
      detalle: { total: Number(result.total), id_proveedor: idProveedor },
    });

    return NextResponse.json({ compra: result }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al registrar compra.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
