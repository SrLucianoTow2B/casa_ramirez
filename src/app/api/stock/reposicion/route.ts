import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, isAdminRole } from "@/lib/auth";
import { exportRowsToCsv } from "@/lib/audit";

export async function GET(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format");
  const rubroFilter = searchParams.get("rubro");
  const showCost = isAdminRole(auth.user.rol);

  const productos = await prisma.producto.findMany({
    where: {
      activo: true,
      ...(rubroFilter ? { rubro: rubroFilter as "LIMPIEZA" | "FERRETERIA" | "LIBRERIA" } : {}),
    },
    include: { proveedor: true },
    orderBy: [{ rubro: "asc" }, { nombre: "asc" }],
  });

  const faltantes = productos.filter(
    (p) => Number(p.stock_actual) <= Number(p.stock_minimo)
  );

  // Agrupados por proveedor para facilitar armado de pedidos
  const gruposMap = new Map<
    string,
    {
      id_proveedor: number | null;
      razon_social: string;
      telefono: string | null;
      whatsapp: string | null;
      contacto: string | null;
      productos: Array<{
        id_producto: number;
        codigo_barra: string | null;
        nombre: string;
        rubro: string;
        unidad_base: string;
        unidad_compra: string;
        unidades_por_bulto: number;
        stock_actual: number;
        stock_minimo: number;
        faltante_sugerido: number;
        precio_costo: number;
      }>;
    }
  >();

  for (const p of faltantes) {
    const key = p.id_proveedor ? String(p.id_proveedor) : "SIN_PROVEEDOR";
    if (!gruposMap.has(key)) {
      gruposMap.set(key, {
        id_proveedor: p.id_proveedor,
        razon_social: p.proveedor?.razon_social ?? "Sin Proveedor Asignado",
        telefono: p.proveedor?.telefono ?? null,
        whatsapp: p.proveedor?.whatsapp ?? null,
        contacto: p.proveedor?.contacto ?? null,
        productos: [],
      });
    }
    const stockActual = Number(p.stock_actual);
    const stockMinimo = Number(p.stock_minimo);
    // Sugerencia práctica: llevar al doble del stock mínimo
    const sugerido = Math.max(1, Math.ceil(stockMinimo * 2 - stockActual));

    gruposMap.get(key)!.productos.push({
      id_producto: p.id_producto,
      codigo_barra: p.codigo_barra,
      nombre: p.nombre,
      rubro: p.rubro,
      unidad_base: p.unidad_base,
      unidad_compra: p.unidad_compra,
      unidades_por_bulto: Number(p.unidades_por_bulto),
      stock_actual: stockActual,
      stock_minimo: stockMinimo,
      faltante_sugerido: sugerido,
      precio_costo: showCost ? Number(p.precio_costo) : 0,
    });
  }

  const grupos = Array.from(gruposMap.values());

  if (format === "csv") {
    const rows: Array<Array<string | number | null>> = [];
    for (const g of grupos) {
      for (const item of g.productos) {
        rows.push([
          g.razon_social,
          g.whatsapp || g.telefono || "",
          item.rubro,
          item.codigo_barra || "",
          item.nombre,
          item.unidad_base,
          item.stock_actual,
          item.stock_minimo,
          item.faltante_sugerido,
          showCost ? item.precio_costo : "",
        ]);
      }
    }
    const csv = exportRowsToCsv(
      [
        "Proveedor",
        "Teléfono/WhatsApp",
        "Rubro",
        "Código",
        "Producto",
        "Unidad",
        "Stock Actual",
        "Stock Mínimo",
        "Pedido Sugerido",
        "Costo Unitario",
      ],
      rows
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="lista_reposicion_casa_ramirez.csv"',
      },
    });
  }

  return NextResponse.json({
    total_faltantes: faltantes.length,
    grupos,
  });
}
