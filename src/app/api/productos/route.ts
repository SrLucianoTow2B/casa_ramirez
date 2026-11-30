import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, isAdminRole } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2, round3 } from "@/lib/units";
import type { Prisma, Rubro } from "@prisma/client";

function serializeProducto(
  p: Prisma.ProductoGetPayload<{ include: { categoria: true; proveedor: true } }>,
  showCost: boolean
) {
  return {
    id_producto: p.id_producto,
    codigo_barra: p.codigo_barra,
    sku: p.sku,
    nombre: p.nombre,
    rubro: p.rubro,
    id_categoria: p.id_categoria,
    categoria_nombre: p.categoria?.nombre ?? null,
    id_proveedor: p.id_proveedor,
    proveedor_nombre: p.proveedor?.razon_social ?? null,
    unidad_base: p.unidad_base,
    permite_fraccion: p.permite_fraccion,
    unidad_compra: p.unidad_compra,
    unidades_por_bulto: Number(p.unidades_por_bulto),
    stock_bultos_cerrados: p.stock_bultos_cerrados,
    stock_suelto: Number(p.stock_suelto),
    stock_actual: Number(p.stock_actual),
    stock_minimo: Number(p.stock_minimo),
    precio_costo: showCost ? Number(p.precio_costo) : 0,
    margen_ganancia: showCost && p.margen_ganancia ? Number(p.margen_ganancia) : null,
    precio_venta: Number(p.precio_venta),
    precio_bulto: p.precio_bulto ? Number(p.precio_bulto) : null,
    activo: p.activo,
  };
}

export async function GET(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const rubro = searchParams.get("rubro") as Rubro | null;
  const includeInactive = searchParams.get("includeInactive") === "true";
  const showCost = isAdminRole(auth.user.rol);

  const where: Prisma.ProductoWhereInput = {
    ...(includeInactive ? {} : { activo: true }),
    ...(rubro ? { rubro } : {}),
    ...(q
      ? {
          OR: [
            { codigo_barra: { equals: q } },
            { codigo_barra: { contains: q } },
            { sku: { contains: q } },
            { nombre: { contains: q } },
          ],
        }
      : {}),
  };

  const productos = await prisma.producto.findMany({
    where,
    include: { categoria: true, proveedor: true },
    orderBy: [{ nombre: "asc" }],
    take: q ? 50 : 300,
  });

  return NextResponse.json({
    productos: productos.map((p) => serializeProducto(p, showCost)),
  });
}

export async function POST(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const nombre = String(body.nombre || "").trim();
    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del producto es obligatorio." },
        { status: 400 }
      );
    }

    const unidadesPorBulto = Math.max(1, round3(Number(body.unidades_por_bulto || 1)));
    const stockBultos = Math.max(0, Math.floor(Number(body.stock_bultos_cerrados || 0)));
    const stockSuelto = Math.max(0, round3(Number(body.stock_suelto ?? body.stock_actual ?? 0)));
    const stockActual = round3(stockBultos * unidadesPorBulto + stockSuelto);

    const precioCosto = round2(Number(body.precio_costo || 0));
    const margen =
      body.margen_ganancia !== undefined && body.margen_ganancia !== ""
        ? round2(Number(body.margen_ganancia))
        : null;
    const precioVenta = round2(
      body.precio_venta !== undefined && body.precio_venta !== ""
        ? Number(body.precio_venta)
        : margen !== null
        ? precioCosto * (1 + margen / 100)
        : 0
    );

    const created = await prisma.$transaction(async (tx) => {
      const prod = await tx.producto.create({
        data: {
          codigo_barra: body.codigo_barra ? String(body.codigo_barra).trim() : null,
          sku: body.sku ? String(body.sku).trim() : null,
          nombre,
          rubro: body.rubro,
          id_categoria: body.id_categoria ? Number(body.id_categoria) : null,
          id_proveedor: body.id_proveedor ? Number(body.id_proveedor) : null,
          unidad_base: body.unidad_base || "UN",
          permite_fraccion: Boolean(body.permite_fraccion),
          unidad_compra: body.unidad_compra || "UN",
          unidades_por_bulto: unidadesPorBulto,
          stock_bultos_cerrados: stockBultos,
          stock_suelto: stockSuelto,
          stock_actual: stockActual,
          stock_minimo: round3(Number(body.stock_minimo ?? 5)),
          precio_costo: precioCosto,
          margen_ganancia: margen,
          precio_venta: precioVenta,
          precio_bulto:
            body.precio_bulto !== undefined && body.precio_bulto !== ""
              ? round2(Number(body.precio_bulto))
              : null,
          activo: true,
        },
        include: { categoria: true, proveedor: true },
      });

      if (stockActual > 0) {
        await tx.movimientoStock.create({
          data: {
            id_producto: prod.id_producto,
            id_usuario: auth.user.id_usuario,
            tipo: "INVENTARIO_INICIAL",
            cantidad_delta: stockActual,
            stock_anterior: 0,
            stock_nuevo: stockActual,
            motivo: "Alta de producto",
          },
        });
      }

      return prod;
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "PRODUCTO",
      entidad_id: created.id_producto,
      accion: "CREAR",
      detalle: { nombre: created.nombre, precio_venta: Number(created.precio_venta) },
    });

    return NextResponse.json(
      { producto: serializeProducto(created, true) },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message.includes("Unique")
        ? "Ya existe un producto con ese código de barras o SKU."
        : "No se pudo crear el producto.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
