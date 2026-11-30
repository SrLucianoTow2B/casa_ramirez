import { cookies } from "next/headers";
import { scryptSync, randomBytes, timingSafeEqual } from "crypto";
import type { RolUsuarioType, SessionUser } from "@/types";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session-token";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isAdminRole(rol: RolUsuarioType): boolean {
  return rol === "ADMINISTRADOR" || rol === "DUENO";
}

export async function requireAuth(
  allowedRoles?: RolUsuarioType[]
): Promise<{ user: SessionUser } | { error: Response }> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: Response.json(
        { error: "Sesión no iniciada o expirada." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.rol)) {
    return {
      error: Response.json(
        { error: "No tiene permisos suficientes para esta operación." },
        { status: 403 }
      ),
    };
  }
  return { user };
}
