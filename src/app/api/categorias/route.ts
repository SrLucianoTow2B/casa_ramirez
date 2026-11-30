import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const categorias = await prisma.categoria.findMany({
    orderBy: [{ rubro: "asc" }, { nombre: "asc" }],
  });
  return NextResponse.json({ categorias });
}

export async function POST(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const categoria = await prisma.categoria.create({
      data: {
        rubro: body.rubro,
        nombre: String(body.nombre || "").trim(),
      },
    });
    return NextResponse.json({ categoria }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "No se pudo crear la categoría (posible duplicado)." },
      { status: 400 }
    );
  }
}
