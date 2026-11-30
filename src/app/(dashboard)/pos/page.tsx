"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  Barcode,
  Search,
  ShoppingCart,
  Trash2,
  CreditCard,
  Receipt,
  AlertCircle,
} from "lucide-react";
import type { MetodoPagoType, ProductDTO, UnidadVentaType } from "@/types";
import {
  computeUnitPriceForSaleUnit,
  convertToBaseQuantity,
  formatMoney,
  formatQty,
  round2,
} from "@/lib/units";
import { RubroBadge } from "@/components/RubroBadge";
import { FractionModal } from "@/components/pos/FractionModal";
import { CheckoutModal } from "@/components/pos/CheckoutModal";
import { TicketModal, type VentaTicketData } from "@/components/pos/TicketModal";

interface CartItem {
  key: string;
  product: ProductDTO;
  unidad_vendida: UnidadVentaType;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export default function PosPage() {
  const [productos, setProductos] = useState<ProductDTO[]>([]);
  const [clientes, setClientes] = useState<
    Array<{ id_cliente: number; nombre: string; saldo_fiado: string }>
  >([]);
  const [query, setQuery] = useState("");
  const [rubroFilter, setRubroFilter] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [descuento, setDescuento] = useState("0");
  const [selectedClienteId, setSelectedClienteId] = useState("");
  const [fractionProduct, setFractionProduct] = useState<ProductDTO | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [ticketVenta, setTicketVenta] = useState<VentaTicketData | null>(null);
  const [error, setError] = useState("");
  const [turnoAbierto, setTurnoAbierto] = useState<boolean | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadPosData = useCallback(async () => {
    const [prodRes, cliRes, cajaRes] = await Promise.all([
      fetch("/api/productos"),
      fetch("/api/clientes"),
      fetch("/api/caja"),
    ]);
    const prodData = await prodRes.json();
    const cliData = await cliRes.json();
    const cajaData = await cajaRes.json();
    setProductos(prodData.productos || []);
    setClientes(cliData.clientes || []);
    setTurnoAbierto(Boolean(cajaData.turnoAbierto));
  }, []);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  function addItemToCart(
    product: ProductDTO,
    unidad: UnidadVentaType,
    cantidad: number
  ) {
    setError("");
    try {
      const cantidadBaseSolicitada = convertToBaseQuantity({
        cantidad,
        unidadVendida: unidad,
        unidadBase: product.unidad_base,
        unidadesPorBulto: product.unidades_por_bulto,
        permiteFraccion: product.permite_fraccion,
      });

      const key = `${product.id_producto}:${unidad}`;
      const existing = cart.find((c) => c.key === key);
      const nuevaCantidad = existing ? existing.cantidad + cantidad : cantidad;

      // Verificar stock total acumulado del producto en el carrito
      const otrosBase = cart
        .filter((c) => c.product.id_producto === product.id_producto && c.key !== key)
        .reduce(
          (acc, c) =>
            acc +
            convertToBaseQuantity({
              cantidad: c.cantidad,
              unidadVendida: c.unidad_vendida,
              unidadBase: product.unidad_base,
              unidadesPorBulto: product.unidades_por_bulto,
              permiteFraccion: product.permite_fraccion,
            }),
          0
        );

      const baseActualizado = convertToBaseQuantity({
        cantidad: nuevaCantidad,
        unidadVendida: unidad,
        unidadBase: product.unidad_base,
        unidadesPorBulto: product.unidades_por_bulto,
        permiteFraccion: product.permite_fraccion,
      });

      if (otrosBase + baseActualizado > product.stock_actual + 0.0001) {
        setError(
          `Stock insuficiente de "${product.nombre}". Disponible: ${formatQty(
            product.stock_actual,
            product.unidad_base
          )}.`
        );
        return;
      }

      const precioUnit = computeUnitPriceForSaleUnit({
        precioVentaBase: product.precio_venta,
        precioBulto: product.precio_bulto,
        unidadVendida: unidad,
        unidadBase: product.unidad_base,
        unidadesPorBulto: product.unidades_por_bulto,
      });

      if (existing) {
        setCart(
          cart.map((c) =>
            c.key === key
              ? {
                  ...c,
                  cantidad: nuevaCantidad,
                  subtotal: round2(nuevaCantidad * precioUnit),
                }
              : c
          )
        );
      } else {
        setCart([
          ...cart,
          {
            key,
            product,
            unidad_vendida: unidad,
            cantidad,
            precio_unitario: precioUnit,
            subtotal: round2(cantidad * precioUnit),
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al agregar artículo");
    }
  }

  function handleProductClick(p: ProductDTO) {
    if (
      p.permite_fraccion ||
      ((p.unidad_compra === "PACK" || p.unidad_compra === "CAJA") &&
        p.unidades_por_bulto > 1)
    ) {
      setFractionProduct(p);
    } else {
      addItemToCart(p, p.unidad_base, 1);
    }
  }

  function handleBarcodeEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const term = query.trim().toLowerCase();
    if (!term) return;

    const exact = productos.find(
      (p) =>
        p.codigo_barra?.toLowerCase() === term ||
        p.sku?.toLowerCase() === term
    );
    if (exact) {
      handleProductClick(exact);
      setQuery("");
    } else if (filteredProducts.length === 1) {
      handleProductClick(filteredProducts[0]);
      setQuery("");
    }
  }

  const filteredProducts = productos.filter((p) => {
    if (rubroFilter && p.rubro !== rubroFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      p.nombre.toLowerCase().includes(q) ||
      (p.codigo_barra || "").toLowerCase().includes(q) ||
      (p.sku || "").toLowerCase().includes(q)
    );
  });

  const subtotalCart = round2(cart.reduce((acc, c) => acc + c.subtotal, 0));
  const descuentoNum = Math.max(0, round2(Number(descuento || 0)));
  const totalCart = round2(Math.max(0, subtotalCart - descuentoNum));

  async function finalizeSale(payload: {
    pagos: Array<{ metodo_pago: MetodoPagoType; monto: number; referencia?: string }>;
    tipo_comprobante: string;
  }) {
    const res = await fetch("/api/ventas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.map((c) => ({
          id_producto: c.product.id_producto,
          unidad_vendida: c.unidad_vendida,
          cantidad: c.cantidad,
        })),
        pagos: payload.pagos,
        descuento: descuentoNum,
        id_cliente: selectedClienteId ? Number(selectedClienteId) : null,
        tipo_comprobante: payload.tipo_comprobante,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudo confirmar la venta.");
    }

    setShowCheckout(false);
    setCart([]);
    setDescuento("0");
    setTicketVenta(data.venta);
    await loadPosData();
    searchInputRef.current?.focus();
  }

  return (
    <div className="space-y-4">
      {turnoAbierto === false && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between">
          <span>
            No hay un turno de caja abierto actualmente. Podés vender igual o abrir caja en{" "}
            <strong>Caja Diaria</strong> para asociar los cobros al arqueo.
          </span>
          <a
            href="/reportes/caja"
            className="px-3 py-1 bg-amber-600 text-white text-xs font-semibold rounded-lg"
          >
            Ir a Caja
          </a>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Panel Izquierdo: Búsqueda y Productos */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[240px]">
                <Barcode className="w-4 h-4 text-blue-600 absolute left-3 top-3" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Escanear código de barras o buscar artículo (Enter para agregar)..."
                  autoFocus
                  className="w-full pl-9 pr-9 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
              <select
                value={rubroFilter}
                onChange={(e) => setRubroFilter(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="">Todos los rubros</option>
                <option value="LIMPIEZA">Limpieza</option>
                <option value="FERRETERIA">Ferretería</option>
                <option value="LIBRERIA">Librería</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[66vh] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const sinStock = p.stock_actual <= 0;
                return (
                  <button
                    key={p.id_producto}
                    type="button"
                    disabled={sinStock}
                    onClick={() => handleProductClick(p)}
                    className={`text-left p-3.5 rounded-xl border transition flex flex-col justify-between gap-2 ${
                      sinStock
                        ? "bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed"
                        : "bg-white border-slate-200 hover:border-blue-400 hover:shadow-sm cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 leading-snug">
                        {p.nombre}
                      </span>
                      <RubroBadge rubro={p.rubro} />
                    </div>
                    <div className="flex items-end justify-between text-xs">
                      <div className="text-slate-500">
                        <span>Stock: {formatQty(p.stock_actual, p.unidad_base)}</span>
                        {p.permite_fraccion && (
                          <span className="ml-1.5 text-emerald-700 font-medium">
                            · Fracción
                          </span>
                        )}
                      </div>
                      <span className="text-base font-bold text-blue-700">
                        {formatMoney(p.precio_venta)}
                        <span className="text-[11px] font-normal text-slate-400">
                          /{p.unidad_base}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Panel Derecho: Ticket / Carrito */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-400" />
              <h2 className="font-bold">Ticket en Mostrador</h2>
            </div>
            <span className="text-xs bg-slate-800 px-2.5 py-1 rounded-full">
              {cart.length} ítems
            </span>
          </div>

          <div className="p-4 space-y-2.5 max-h-[45vh] overflow-y-auto divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Escaneá un código de barras o seleccioná un artículo para empezar.
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.key}
                  className="pt-2.5 first:pt-0 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {item.product.nombre}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatQty(item.cantidad, item.unidad_vendida)} x{" "}
                      {formatMoney(item.precio_unitario)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {formatMoney(item.subtotal)}
                    </span>
                    <button
                      onClick={() =>
                        setCart(cart.filter((c) => c.key !== item.key))
                      }
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold">{formatMoney(subtotalCart)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Descuento ($)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={descuento}
                onChange={(e) => setDescuento(e.target.value)}
                className="w-28 px-2.5 py-1 text-right border border-slate-300 rounded-lg bg-white text-sm"
              />
            </div>
            <div className="flex items-center justify-between text-xl font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Total</span>
              <span>{formatMoney(totalCart)}</span>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setCart([])}
                className="px-4 py-3 text-sm font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 disabled:opacity-40 rounded-xl"
              >
                Vaciar
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setShowCheckout(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-xl shadow-sm"
              >
                <CreditCard className="w-4 h-4" />
                Cobrar ({formatMoney(totalCart)})
              </button>
            </div>
          </div>
        </div>
      </div>

      {fractionProduct && (
        <FractionModal
          product={fractionProduct}
          onClose={() => setFractionProduct(null)}
          onConfirm={(unidad, cantidad) => {
            addItemToCart(fractionProduct, unidad, cantidad);
            setFractionProduct(null);
            searchInputRef.current?.focus();
          }}
        />
      )}

      {showCheckout && (
        <CheckoutModal
          total={totalCart}
          clientes={clientes}
          selectedClienteId={selectedClienteId}
          onSelectCliente={setSelectedClienteId}
          onClose={() => setShowCheckout(false)}
          onConfirm={finalizeSale}
        />
      )}

      {ticketVenta && (
        <TicketModal
          venta={ticketVenta}
          onClose={() => setTicketVenta(null)}
        />
      )}

      {/* Acceso rápido para reimprimir último ticket si está abierto */}
      {ticketVenta === null && (
        <div className="text-right">
          <a
            href="/reportes/caja"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600"
          >
            <Receipt className="w-3.5 h-3.5" />
            Ver ventas y arqueo del turno en Caja Diaria
          </a>
        </div>
      )}
    </div>
  );
}
