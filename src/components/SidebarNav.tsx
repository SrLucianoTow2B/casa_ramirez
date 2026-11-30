"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingCart,
  Package,
  Truck,
  ClipboardList,
  AlertTriangle,
  SlidersHorizontal,
  Users,
  Wallet,
  BarChart3,
  ShieldCheck,
  LogOut,
  Store,
} from "lucide-react";
import type { SessionUser } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/pos", label: "Punto de Venta", icon: ShoppingCart },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/inventario/compras", label: "Ingreso Mercadería", icon: ClipboardList },
  { href: "/inventario/reposicion", label: "Faltantes / Pedidos", icon: AlertTriangle },
  { href: "/inventario/ajustes", label: "Ajustes y Kardex", icon: SlidersHorizontal, adminOnly: true },
  { href: "/proveedores", label: "Proveedores", icon: Truck },
  { href: "/clientes", label: "Clientes / Fiado", icon: Users },
  { href: "/reportes/caja", label: "Caja Diaria", icon: Wallet },
  { href: "/reportes/rentabilidad", label: "Rentabilidad", icon: BarChart3, adminOnly: true },
  { href: "/usuarios", label: "Usuarios y Auditoría", icon: ShieldCheck, adminOnly: true },
];

export function SidebarNav({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = user.rol === "ADMINISTRADOR" || user.rol === "DUENO";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="no-print w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col min-h-screen border-r border-slate-800">
      <div className="p-4 border-b border-slate-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
          <Store className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-sm truncate">Casa Ramirez</p>
          <p className="text-xs text-slate-400 truncate">Polirrubro POS</p>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin).map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <div className="px-3 py-2 rounded-lg bg-slate-800/70">
          <p className="text-xs font-semibold text-white truncate">{user.nombre}</p>
          <p className="text-[11px] text-blue-300 uppercase tracking-wide">
            {user.rol === "CAJERO" ? "Cajero / Vendedor" : user.rol}
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-red-950/60 hover:text-red-200 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
