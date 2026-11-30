import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";

export async function GET() {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  const [usuarios, logs] = await Promise.all([
    prisma.usuario.findMany({
      select: {
        id_usuario: true,
        nombre: true,
        username: true,
        rol: true,
        activo: true,
        creado_en: true,
        _count: { select: { ventas: true } },
      },
      orderBy: { id_usuario: "asc" },
    }),
    prisma.auditoriaLog.findMany({
      include: { usuario: { select: { nombre: true, username: true, rol: true } } },
      orderBy: { fecha: "desc" },
      take: 60,
    }),
  ]);

  return NextResponse.json({ usuarios, logs });
}

export async function POST(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const nombre = String(body.nombre || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const rol = body.rol || "CAJERO";

    if (!nombre || !username || password.length < 4) {
      return NextResponse.json(
        { error: "Complete nombre, usuario y clave (mínimo 4 caracteres)." },
        { status: 400 }
      );
    }

    const user = await prisma.usuario.create({
      data: {
        nombre,
        username,
        clave_hash: hashPassword(password),
        rol,
        id_sucursal: auth.user.id_sucursal,
      },
      select: {
        id_usuario: true,
        nombre: true,
        username: true,
        rol: true,
        activo: true,
      },
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "USUARIO",
      entidad_id: user.id_usuario,
      accion: "CREAR_USUARIO",
      detalle: { username: user.username, rol: user.rol },
    });

    return NextResponse.json({ usuario: user }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "El nombre de usuario ya existe." },
      { status: 400 }
    );
  }
}

export async function PUT(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const id = Number(body.id_usuario);
    if (!id) {
      return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    }

    const data: {
      nombre?: string;
      rol?: "ADMINISTRADOR" | "CAJERO" | "DUENO";
      activo?: boolean;
      clave_hash?: string;
    } = {};

    if (body.nombre) data.nombre = String(body.nombre).trim();
    if (body.rol) data.rol = body.rol;
    if (body.activo !== undefined) data.activo = Boolean(body.activo);
    if (body.password && String(body.password).length >= 4) {
      data.clave_hash = hashPassword(String(body.password));
    }

    const updated = await prisma.usuario.update({
      where: { id_usuario: id },
      data,
      select: {
        id_usuario: true,
        nombre: true,
        username: true,
        rol: true,
        activo: true,
      },
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "USUARIO",
      entidad_id: id,
      accion: "EDITAR_USUARIO",
      detalle: { rol: updated.rol, activo: updated.activo },
    });

    return NextResponse.json({ usuario: updated });
  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar el usuario." },
      { status: 400 }
    );
  }
}
