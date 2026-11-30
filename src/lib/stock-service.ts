import type { Prisma } from "@prisma/client";
import { round3 } from "./units";

type TxClient = Prisma.TransactionClient;

/**
 * Descuenta stock de un producto dentro de una transacción Prisma.
 * Si el stock suelto no alcanza pero hay bultos cerrados, abre automáticamente
 * la cantidad mínima necesaria de bultos y registra el movimiento APERTURA_BULTO.
 */
export async function deductStockWithAutoOpen(
  tx: TxClient,
  params: {
    id_producto: number;
    cantidadBase: number;
    id_usuario: number;
    referencia_tipo: string;
    referencia_id: number;
  }
) {
  const producto = await tx.producto.findUnique({
    where: { id_producto: params.id_producto },
  });

  if (!producto || !producto.activo) {
    throw new Error(`Producto #${params.id_producto} no encontrado o inactivo.`);
  }

  const stockActual = Number(producto.stock_actual);
  const unidadesPorBulto = Number(producto.unidades_por_bulto);
  let stockBultos = producto.stock_bultos_cerrados;
  let stockSuelto = Number(producto.stock_suelto);

  if (stockActual + 0.0001 < params.cantidadBase) {
    throw new Error(
      `Stock insuficiente para "${producto.nombre}". Disponible: ${stockActual} ${producto.unidad_base}, solicitado: ${params.cantidadBase} ${producto.unidad_base}.`
    );
  }

  // Apertura automática de bultos cerrados si hace falta stock suelto
  if (
    stockSuelto + 0.0001 < params.cantidadBase &&
    unidadesPorBulto > 1 &&
    stockBultos > 0
  ) {
    const faltanteSuelto = params.cantidadBase - stockSuelto;
    const bultosNecesarios = Math.min(
      stockBultos,
      Math.ceil(faltanteSuelto / unidadesPorBulto)
    );

    if (bultosNecesarios > 0) {
      stockBultos -= bultosNecesarios;
      stockSuelto = round3(stockSuelto + bultosNecesarios * unidadesPorBulto);

      await tx.movimientoStock.create({
        data: {
          id_producto: producto.id_producto,
          id_usuario: params.id_usuario,
          tipo: "APERTURA_BULTO",
          cantidad_delta: 0,
          stock_anterior: stockActual,
          stock_nuevo: stockActual,
          motivo: `Apertura automática de ${bultosNecesarios} ${producto.unidad_compra.toLowerCase()}(s) (+${round3(
            bultosNecesarios * unidadesPorBulto
          )} ${producto.unidad_base} a suelto)`,
          referencia_tipo: params.referencia_tipo,
          referencia_id: params.referencia_id,
        },
      });
    }
  }

  // Si aún falta en stock_suelto por desfase previo, ajustamos contra stock_actual
  let nuevoSuelto = round3(stockSuelto - params.cantidadBase);
  const nuevoTotal = round3(Math.max(0, stockActual - params.cantidadBase));
  if (nuevoSuelto < 0) {
    nuevoSuelto = round3(Math.max(0, nuevoTotal - stockBultos * unidadesPorBulto));
  }

  await tx.producto.update({
    where: { id_producto: producto.id_producto },
    data: {
      stock_bultos_cerrados: stockBultos,
      stock_suelto: nuevoSuelto,
      stock_actual: nuevoTotal,
    },
  });

  await tx.movimientoStock.create({
    data: {
      id_producto: producto.id_producto,
      id_usuario: params.id_usuario,
      tipo: "VENTA",
      cantidad_delta: round3(-params.cantidadBase),
      stock_anterior: stockActual,
      stock_nuevo: nuevoTotal,
      motivo: `Venta #${params.referencia_id}`,
      referencia_tipo: params.referencia_tipo,
      referencia_id: params.referencia_id,
    },
  });

  return {
    stockAnterior: stockActual,
    stockNuevo: nuevoTotal,
    costoHistorico: Number(producto.precio_costo),
  };
}
