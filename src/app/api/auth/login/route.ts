import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session-token";
import { registrarAuditoria } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Debe ingresar usuario y contraseña." },
        { status: 400 }
      );
    }

    const user = await prisma.usuario.findUnique({
      where: { username },
    });

    if (!user || !user.activo || !verifyPassword(password, user.clave_hash)) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const sessionUser = {
      id_usuario: user.id_usuario,
      nombre: user.nombre,
      username: user.username,
      rol: user.rol,
      id_sucursal: user.id_sucursal,
    };

    const token = await signSessionToken(sessionUser);

    await registrarAuditoria({
      id_usuario: user.id_usuario,
      entidad: "SESION",
      entidad_id: user.id_usuario,
      accion: "LOGIN",
      detalle: { username: user.username, rol: user.rol },
    });

    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 14,
    });
    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Error interno al iniciar sesión." },
      { status: 500 }
    );
  }
}
