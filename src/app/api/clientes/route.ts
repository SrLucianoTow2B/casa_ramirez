import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { round2 } from "@/lib/units";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const clientes = await prisma.cliente.findMany({
    where: { activo: true },
    include: {
      cobros: {
        orderBy: { fecha: "desc" },
        take: 10,
      },
    },
    orderBy: { nombre: "asc" },
  });

  return NextResponse.json({ clientes });
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const nombre = String(body.nombre || "").trim();
    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio." },
        { status: 400 }
      );
    }

    const cliente = await prisma.cliente.create({
      data: {
        nombre,
        telefono: body.telefono ? String(body.telefono).trim() : null,
        cuit_cuil: body.cuit_cuil ? String(body.cuit_cuil).trim() : null,
        condicion_iva: body.condicion_iva || "CONSUMIDOR_FINAL",
        limite_credito:
          body.limite_credito !== undefined && body.limite_credito !== ""
            ? round2(Number(body.limite_credito))
            : null,
      },
    });

    return NextResponse.json({ cliente }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo crear el cliente." },
      { status: 400 }
    );
  }
}
