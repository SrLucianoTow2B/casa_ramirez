import type {
  UnidadBaseType,
  UnidadCompraType,
  UnidadVentaType,
} from "@/types";

export const RUBRO_LABELS: Record<string, string> = {
  LIMPIEZA: "Limpieza",
  FERRETERIA: "Ferretería",
  LIBRERIA: "Librería",
  MIXTO: "Mixto",
};

export const UNIDAD_LABELS: Record<UnidadVentaType, string> = {
  UN: "Unidad (UN)",
  KG: "Kilogramo (KG)",
  GR: "Gramo (GR)",
  LT: "Litro (LT)",
  ML: "Mililitro (ML)",
  MT: "Metro (MT)",
  CM: "Centímetro (CM)",
  PACK: "Pack cerrado",
  CAJA: "Caja cerrada",
};

export function round3(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatQty(qty: number, unit?: string): string {
  const formatted = Number.isInteger(qty)
    ? qty.toString()
    : qty.toFixed(3).replace(/\.?0+$/, "");
  return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Devuelve las unidades de venta habilitadas para un producto en el POS.
 */
export function getAllowedSaleUnits(params: {
  unidadBase: UnidadBaseType;
  permiteFraccion: boolean;
  unidadCompra: UnidadCompraType;
  unidadesPorBulto: number;
}): UnidadVentaType[] {
  const { unidadBase, permiteFraccion, unidadCompra, unidadesPorBulto } = params;
  const units: UnidadVentaType[] = [unidadBase];

  if (permiteFraccion) {
    if (unidadBase === "KG") units.push("GR");
    if (unidadBase === "LT") units.push("ML");
    if (unidadBase === "MT") units.push("CM");
  }

  if (
    (unidadCompra === "PACK" || unidadCompra === "CAJA") &&
    unidadesPorBulto > 1
  ) {
    units.push(unidadCompra);
  }

  return units;
}

/**
 * Convierte la cantidad ingresada en la unidad elegida a la unidad_base del producto.
 */
export function convertToBaseQuantity(params: {
  cantidad: number;
  unidadVendida: UnidadVentaType;
  unidadBase: UnidadBaseType;
  unidadesPorBulto: number;
  permiteFraccion: boolean;
}): number {
  const {
    cantidad,
    unidadVendida,
    unidadBase,
    unidadesPorBulto,
    permiteFraccion,
  } = params;

  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    throw new Error("La cantidad debe ser mayor a cero.");
  }

  if (unidadVendida === unidadBase) {
    if (!permiteFraccion && !Number.isInteger(cantidad)) {
      throw new Error(
        `Este producto no admite fracciones en ${unidadBase}; ingrese un número entero.`
      );
    }
    return round3(cantidad);
  }

  if (unidadVendida === "GR" && unidadBase === "KG") {
    if (!permiteFraccion) throw new Error("Este producto no permite fraccionamiento.");
    return round3(cantidad / 1000);
  }
  if (unidadVendida === "ML" && unidadBase === "LT") {
    if (!permiteFraccion) throw new Error("Este producto no permite fraccionamiento.");
    return round3(cantidad / 1000);
  }
  if (unidadVendida === "CM" && unidadBase === "MT") {
    if (!permiteFraccion) throw new Error("Este producto no permite fraccionamiento.");
    return round3(cantidad / 100);
  }

  if (unidadVendida === "PACK" || unidadVendida === "CAJA") {
    if (!Number.isInteger(cantidad)) {
      throw new Error("Los bultos cerrados se venden en cantidades enteras.");
    }
    if (unidadesPorBulto <= 1) {
      throw new Error("El producto no tiene configuradas unidades por bulto.");
    }
    return round3(cantidad * unidadesPorBulto);
  }

  throw new Error(
    `Unidad de venta ${unidadVendida} incompatible con unidad base ${unidadBase}.`
  );
}

/**
 * Calcula el precio unitario correspondiente a la unidad seleccionada en el POS.
 */
export function computeUnitPriceForSaleUnit(params: {
  precioVentaBase: number;
  precioBulto: number | null;
  unidadVendida: UnidadVentaType;
  unidadBase: UnidadBaseType;
  unidadesPorBulto: number;
}): number {
  const {
    precioVentaBase,
    precioBulto,
    unidadVendida,
    unidadBase,
    unidadesPorBulto,
  } = params;

  if (unidadVendida === unidadBase) return round2(precioVentaBase);
  if (unidadVendida === "GR" || unidadVendida === "ML") {
    return round2(precioVentaBase / 1000);
  }
  if (unidadVendida === "CM") {
    return round2(precioVentaBase / 100);
  }
  if (unidadVendida === "PACK" || unidadVendida === "CAJA") {
    if (precioBulto !== null && precioBulto > 0) {
      return round2(precioBulto);
    }
    return round2(precioVentaBase * unidadesPorBulto);
  }

  return round2(precioVentaBase);
}
