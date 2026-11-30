import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const id = Number(context.params.id);
  const proveedor = await prisma.proveedor.findUnique({
    where: { id_proveedor: id },
    include: {
      compras: {
        orderBy: { fecha: "desc" },
        take: 25,
        include: {
          usuario: { select: { nombre: true } },
          detalles: { include: { producto: { select: { nombre: true, unidad_base: true } } } },
        },
      },
    },
  });

  if (!proveedor) {
    return NextResponse.json({ error: "Proveedor no encontrado" }, { status: 404 });
  }
  return NextResponse.json({ proveedor });
}

export async function PUT(
  req: Request,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const id = Number(context.params.id);
  const body = await req.json();

  try {
    const proveedor = await prisma.proveedor.update({
      where: { id_proveedor: id },
      data: {
        razon_social: String(body.razon_social || "").trim(),
        cuit: body.cuit ? String(body.cuit).trim() : null,
        telefono: body.telefono ? String(body.telefono).trim() : null,
        whatsapp: body.whatsapp ? String(body.whatsapp).trim() : null,
        contacto: body.contacto ? String(body.contacto).trim() : null,
        rubro_principal: body.rubro_principal || "MIXTO",
        notas: body.notas ? String(body.notas).trim() : null,
      },
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "PROVEEDOR",
      entidad_id: id,
      accion: "EDITAR",
      detalle: { razon_social: proveedor.razon_social },
    });

    return NextResponse.json({ proveedor });
  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar el proveedor." },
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
  await prisma.proveedor.update({
    where: { id_proveedor: id },
    data: { activo: false },
  });

  return NextResponse.json({ ok: true });
}
