"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { ProductDTO, UnidadVentaType } from "@/types";
import {
  computeUnitPriceForSaleUnit,
  convertToBaseQuantity,
  formatMoney,
  formatQty,
  getAllowedSaleUnits,
  UNIDAD_LABELS,
} from "@/lib/units";

interface Props {
  product: ProductDTO;
  onClose: () => void;
  onConfirm: (unidad: UnidadVentaType, cantidad: number) => void;
}

export function FractionModal({ product, onClose, onConfirm }: Props) {
  const allowedUnits = getAllowedSaleUnits({
    unidadBase: product.unidad_base,
    permiteFraccion: product.permite_fraccion,
    unidadCompra: product.unidad_compra,
    unidadesPorBulto: product.unidades_por_bulto,
  });

  const [unidad, setUnidad] = useState<UnidadVentaType>(product.unidad_base);
  const [cantidadStr, setCantidadStr] = useState(
    product.permite_fraccion ? "0.5" : "1"
  );
  const [error, setError] = useState("");

  const cantidad = Number(cantidadStr.replace(",", "."));
  const precioUnit = computeUnitPriceForSaleUnit({
    precioVentaBase: product.precio_venta,
    precioBulto: product.precio_bulto,
    unidadVendida: unidad,
    unidadBase: product.unidad_base,
    unidadesPorBulto: product.unidades_por_bulto,
  });

  let cantidadBase = 0;
  let validCalc = false;
  try {
    if (Number.isFinite(cantidad) && cantidad > 0) {
      cantidadBase = convertToBaseQuantity({
        cantidad,
        unidadVendida: unidad,
        unidadBase: product.unidad_base,
        unidadesPorBulto: product.unidades_por_bulto,
        permiteFraccion: product.permite_fraccion,
      });
      validCalc = true;
    }
  } catch {
    validCalc = false;
  }

  const subtotal = validCalc ? cantidad * precioUnit : 0;

  const quickPresets =
    unidad === "GR" || unidad === "ML"
      ? [100, 250, 500, 750]
      : unidad === "CM"
      ? [25, 50, 100, 150]
      : product.permite_fraccion
      ? [0.25, 0.5, 1, 1.5, 2]
      : [1, 2, 5, 10];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const base = convertToBaseQuantity({
        cantidad,
        unidadVendida: unidad,
        unidadBase: product.unidad_base,
        unidadesPorBulto: product.unidades_por_bulto,
        permiteFraccion: product.permite_fraccion,
      });
      if (base > product.stock_actual + 0.0001) {
        setError(
          `Stock insuficiente. Disponible: ${formatQty(
            product.stock_actual,
            product.unidad_base
          )}`
        );
        return;
      }
      onConfirm(unidad, cantidad);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cantidad inválida");
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-slate-900">{product.nombre}</h3>
            <p className="text-xs text-slate-500">
              Disponible: {formatQty(product.stock_actual, product.unidad_base)}
            </p>
          </div>
          <button onClick={onClose}>
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Unidad de venta
            </label>
            <div className="grid grid-cols-2 gap-2">
              {allowedUnits.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnidad(u);
                    if (u === "GR" || u === "ML") setCantidadStr("250");
                    else if (u === "CM") setCantidadStr("50");
                    else if (u === "PACK" || u === "CAJA") setCantidadStr("1");
                    else setCantidadStr(product.permite_fraccion ? "0.5" : "1");
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                    unidad === u
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {UNIDAD_LABELS[u]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Cantidad ({unidad})
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={cantidadStr}
              onChange={(e) => setCantidadStr(e.target.value)}
              autoFocus
              className="w-full px-4 py-3 text-xl font-bold border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCantidadStr(String(preset))}
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md text-slate-700"
                >
                  {preset} {unidad}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between">
            <div className="text-xs text-blue-800">
              <p>Precio: {formatMoney(precioUnit)} / {unidad}</p>
              {validCalc && (
                <p className="text-blue-600 mt-0.5">
                  Descuenta: {formatQty(cantidadBase, product.unidad_base)}
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-blue-600 block">Subtotal</span>
              <span className="text-xl font-bold text-blue-900">
                {formatMoney(subtotal)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Agregar al Carrito
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
