import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round2, round3 } from "@/lib/units";

export async function PUT(
  req: Request,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const id = Number(context.params.id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const existing = await prisma.producto.findUnique({
      where: { id_producto: id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
    }

    const body = await req.json();
    const unidadesPorBulto = Math.max(
      1,
      round3(Number(body.unidades_por_bulto ?? existing.unidades_por_bulto))
    );

    const updated = await prisma.producto.update({
      where: { id_producto: id },
      data: {
        codigo_barra:
          body.codigo_barra !== undefined
            ? body.codigo_barra
              ? String(body.codigo_barra).trim()
              : null
            : existing.codigo_barra,
        sku:
          body.sku !== undefined
            ? body.sku
              ? String(body.sku).trim()
              : null
            : existing.sku,
        nombre: body.nombre ? String(body.nombre).trim() : existing.nombre,
        rubro: body.rubro ?? existing.rubro,
        id_categoria:
          body.id_categoria !== undefined
            ? body.id_categoria
              ? Number(body.id_categoria)
              : null
            : existing.id_categoria,
        id_proveedor:
          body.id_proveedor !== undefined
            ? body.id_proveedor
              ? Number(body.id_proveedor)
              : null
            : existing.id_proveedor,
        unidad_base: body.unidad_base ?? existing.unidad_base,
        permite_fraccion:
          body.permite_fraccion !== undefined
            ? Boolean(body.permite_fraccion)
            : existing.permite_fraccion,
        unidad_compra: body.unidad_compra ?? existing.unidad_compra,
        unidades_por_bulto: unidadesPorBulto,
        stock_minimo:
          body.stock_minimo !== undefined
            ? round3(Number(body.stock_minimo))
            : existing.stock_minimo,
        precio_costo:
          body.precio_costo !== undefined
            ? round2(Number(body.precio_costo))
            : existing.precio_costo,
        margen_ganancia:
          body.margen_ganancia !== undefined
            ? body.margen_ganancia === "" || body.margen_ganancia === null
              ? null
              : round2(Number(body.margen_ganancia))
            : existing.margen_ganancia,
        precio_venta:
          body.precio_venta !== undefined
            ? round2(Number(body.precio_venta))
            : existing.precio_venta,
        precio_bulto:
          body.precio_bulto !== undefined
            ? body.precio_bulto === "" || body.precio_bulto === null
              ? null
              : round2(Number(body.precio_bulto))
            : existing.precio_bulto,
        activo:
          body.activo !== undefined ? Boolean(body.activo) : existing.activo,
      },
      include: { categoria: true, proveedor: true },
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "PRODUCTO",
      entidad_id: id,
      accion: "EDITAR",
      detalle: {
        precio_costo_antes: Number(existing.precio_costo),
        precio_costo_despues: Number(updated.precio_costo),
        precio_venta_antes: Number(existing.precio_venta),
        precio_venta_despues: Number(updated.precio_venta),
      },
    });

    return NextResponse.json({ producto: updated });
  } catch (error) {
    console.error("Error actualizando producto:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el producto (verifique código único)." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const id = Number(context.params.id);
  const updated = await prisma.producto.update({
    where: { id_producto: id },
    data: { activo: false },
  });

  await registrarAuditoria({
    id_usuario: auth.user.id_usuario,
    entidad: "PRODUCTO",
    entidad_id: id,
    accion: "DESACTIVAR",
    detalle: { nombre: updated.nombre },
  });

  return NextResponse.json({ ok: true });
}
