"use client";

import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";

interface UsuarioRow {
  id_usuario: number;
  nombre: string;
  username: string;
  rol: "ADMINISTRADOR" | "CAJERO" | "DUENO";
  activo: boolean;
  _count?: { ventas: number };
}

interface LogRow {
  id_log: number;
  fecha: string;
  entidad: string;
  entidad_id: number;
  accion: string;
  detalle_json: string | null;
  usuario: { nombre: string; username: string; rol: string };
}

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [nombre, setNombre] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<"CAJERO" | "ADMINISTRADOR">("CAJERO");
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/usuarios");
    if (res.ok) {
      const data = await res.json();
      setUsuarios(data.usuarios || []);
      setLogs(data.logs || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, username, password, rol }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo crear el usuario.");
      return;
    }
    setNombre("");
    setUsername("");
    setPassword("");
    load();
  }

  async function toggleActivo(u: UsuarioRow) {
    await fetch("/api/usuarios", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_usuario: u.id_usuario, activo: !u.activo }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Usuarios, Roles y Auditoría
        </h1>
        <p className="text-sm text-slate-500">
          Gestión de empleados y registro de trazabilidad de operaciones críticas.
        </p>
      </div>

      <form
        onSubmit={createUser}
        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <h2 className="font-bold text-slate-800 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-blue-600" />
          Nuevo Empleado
        </h2>
        {error && (
          <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            type="text"
            placeholder="Nombre completo *"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="text"
            placeholder="Usuario *"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="password"
            placeholder="Clave (mín 4) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={rol}
            onChange={(e) =>
              setRol(e.target.value as "CAJERO" | "ADMINISTRADOR")
            }
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="CAJERO">Cajero / Vendedor</option>
            <option value="ADMINISTRADOR">Administrador</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg"
          >
            Crear Usuario
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Ventas</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usuarios.map((u) => (
              <tr key={u.id_usuario}>
                <td className="px-4 py-3 font-semibold">{u.nombre}</td>
                <td className="px-4 py-3 font-mono text-xs">{u.username}</td>
                <td className="px-4 py-3 text-xs font-semibold">{u.rol}</td>
                <td className="px-4 py-3">{u._count?.ventas ?? 0}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      u.activo
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {u.activo ? "Activo" : "Inactivo"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActivo(u)}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {u.activo ? "Desactivar" : "Reactivar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-800">
          Registro de Auditoría
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Usuario</th>
                <th className="px-4 py-2.5">Acción</th>
                <th className="px-4 py-2.5">Entidad</th>
                <th className="px-4 py-2.5">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id_log}>
                  <td className="px-4 py-2 text-slate-500">
                    {new Date(l.fecha).toLocaleString("es-AR")}
                  </td>
                  <td className="px-4 py-2 font-medium">{l.usuario.nombre}</td>
                  <td className="px-4 py-2 font-mono">{l.accion}</td>
                  <td className="px-4 py-2">
                    {l.entidad} #{l.entidad_id}
                  </td>
                  <td className="px-4 py-2 font-mono text-slate-500">
                    {l.detalle_json || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
