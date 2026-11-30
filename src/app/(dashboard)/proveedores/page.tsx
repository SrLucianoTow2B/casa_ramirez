"use client";

import { useEffect, useState } from "react";
import { Plus, Phone, History, Pencil, X } from "lucide-react";
import { RubroBadge } from "@/components/RubroBadge";
import { formatMoney } from "@/lib/units";

interface Proveedor {
  id_proveedor: number;
  razon_social: string;
  cuit: string | null;
  telefono: string | null;
  whatsapp: string | null;
  contacto: string | null;
  rubro_principal: string;
  notas: string | null;
  _count?: { productos: number; compras: number };
}

interface CompraHistorial {
  id_compra: number;
  fecha: string;
  tipo_comprobante: string;
  numero_comprobante: string | null;
  total: string;
  usuario: { nombre: string };
}

export default function ProveedoresPage() {
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editing, setEditing] = useState<Proveedor | null | undefined>(undefined);
  const [historialProv, setHistorialProv] = useState<{
    razon_social: string;
    compras: CompraHistorial[];
  } | null>(null);

  const [form, setForm] = useState({
    razon_social: "",
    cuit: "",
    telefono: "",
    whatsapp: "",
    contacto: "",
    rubro_principal: "MIXTO",
    notas: "",
  });

  async function load() {
    const [provRes, meRes] = await Promise.all([
      fetch("/api/proveedores"),
      fetch("/api/auth/me"),
    ]);
    const provData = await provRes.json();
    const meData = await meRes.json();
    setProveedores(provData.proveedores || []);
    setIsAdmin(
      meData.user?.rol === "ADMINISTRADOR" || meData.user?.rol === "DUENO"
    );
  }

  useEffect(() => {
    load();
  }, []);

  function openForm(prov: Proveedor | null) {
    setEditing(prov);
    setForm({
      razon_social: prov?.razon_social || "",
      cuit: prov?.cuit || "",
      telefono: prov?.telefono || "",
      whatsapp: prov?.whatsapp || "",
      contacto: prov?.contacto || "",
      rubro_principal: prov?.rubro_principal || "MIXTO",
      notas: prov?.notas || "",
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const url = editing
      ? `/api/proveedores/${editing.id_proveedor}`
      : "/api/proveedores";
    const res = await fetch(url, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setEditing(undefined);
      load();
    }
  }

  async function openHistorial(id: number) {
    const res = await fetch(`/api/proveedores/${id}`);
    const data = await res.json();
    if (data.proveedor) {
      setHistorialProv({
        razon_social: data.proveedor.razon_social,
        compras: data.proveedor.compras || [],
      });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Proveedores</h1>
          <p className="text-sm text-slate-500">
            Directorio de abastecedores por rubro y consulta de historial de compras.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => openForm(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl"
          >
            <Plus className="w-4 h-4" />
            Nuevo Proveedor
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {proveedores.map((p) => (
          <div
            key={p.id_proveedor}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-slate-900">{p.razon_social}</h3>
                <RubroBadge rubro={p.rubro_principal} />
              </div>
              <p className="text-xs text-slate-500 font-mono">
                CUIT: {p.cuit || "No informado"}
              </p>
              {p.contacto && (
                <p className="text-sm text-slate-700">Contacto: {p.contacto}</p>
              )}
              {(p.whatsapp || p.telefono) && (
                <p className="text-sm text-slate-600 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {p.whatsapp || p.telefono}
                </p>
              )}
              <div className="text-xs text-slate-500 pt-1">
                {p._count?.productos ?? 0} productos · {p._count?.compras ?? 0} compras
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => openHistorial(p.id_proveedor)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                <History className="w-3.5 h-3.5" />
                Historial
              </button>
              {isAdmin && (
                <button
                  onClick={() => openForm(p)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {editing !== undefined && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-bold text-slate-900">
                {editing ? "Editar Proveedor" : "Nuevo Proveedor"}
              </h2>
              <button onClick={() => setEditing(undefined)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={save} className="p-6 space-y-3">
              <input
                type="text"
                placeholder="Razón social *"
                value={form.razon_social}
                onChange={(e) => setForm({ ...form, razon_social: e.target.value })}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="CUIT (30-XXXXXXXX-X)"
                  value={form.cuit}
                  onChange={(e) => setForm({ ...form, cuit: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <select
                  value={form.rubro_principal}
                  onChange={(e) =>
                    setForm({ ...form, rubro_principal: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="MIXTO">Mixto</option>
                  <option value="LIMPIEZA">Limpieza</option>
                  <option value="FERRETERIA">Ferretería</option>
                  <option value="LIBRERIA">Librería</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Teléfono"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  placeholder="WhatsApp (ej. 54911...)"
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Persona de contacto"
                value={form.contacto}
                onChange={(e) => setForm({ ...form, contacto: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <textarea
                placeholder="Notas / días de entrega"
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(undefined)}
                  className="px-4 py-2 text-sm bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historialProv && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-bold text-slate-900">
                Historial de Compras · {historialProv.razon_social}
              </h2>
              <button onClick={() => setHistorialProv(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto">
              {historialProv.compras.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Sin compras registradas todavía.
                </p>
              ) : (
                <div className="space-y-2">
                  {historialProv.compras.map((c) => (
                    <div
                      key={c.id_compra}
                      className="p-3 rounded-lg border border-slate-200 flex justify-between items-center text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {c.tipo_comprobante} {c.numero_comprobante || `#${c.id_compra}`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {new Date(c.fecha).toLocaleString("es-AR")} · {c.usuario.nombre}
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatMoney(Number(c.total))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
