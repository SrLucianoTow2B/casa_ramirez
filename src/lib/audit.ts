import { prisma } from "./prisma";

export async function registrarAuditoria(params: {
  id_usuario: number;
  entidad: string;
  entidad_id: number;
  accion: string;
  detalle?: Record<string, unknown>;
}) {
  await prisma.auditoriaLog.create({
    data: {
      id_usuario: params.id_usuario,
      entidad: params.entidad,
      entidad_id: params.entidad_id,
      accion: params.accion,
      detalle_json: params.detalle ? JSON.stringify(params.detalle) : null,
    },
  });
}

export function exportRowsToCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (str.includes(";") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  // BOM UTF-8 + separador ';' para compatibilidad directa con Excel en español
  const lines = [
    headers.map(escapeCell).join(";"),
    ...rows.map((r) => r.map(escapeCell).join(";")),
  ];
  return "\uFEFF" + lines.join("\r\n");
}
