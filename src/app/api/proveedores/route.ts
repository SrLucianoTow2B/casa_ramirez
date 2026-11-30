import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const proveedores = await prisma.proveedor.findMany({
    where: { activo: true },
    include: {
      _count: { select: { productos: true, compras: true } },
    },
    orderBy: { razon_social: "asc" },
  });

  return NextResponse.json({ proveedores });
}

export async function POST(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const razonSocial = String(body.razon_social || "").trim();
    if (!razonSocial) {
      return NextResponse.json(
        { error: "La razón social es obligatoria." },
        { status: 400 }
      );
    }

    const proveedor = await prisma.proveedor.create({
      data: {
        razon_social: razonSocial,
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
      entidad_id: proveedor.id_proveedor,
      accion: "CREAR",
      detalle: { razon_social: proveedor.razon_social },
    });

    return NextResponse.json({ proveedor }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo crear el proveedor (verifique CUIT único)." },
      { status: 400 }
    );
  }
}
