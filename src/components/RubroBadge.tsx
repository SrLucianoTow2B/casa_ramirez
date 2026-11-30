import type { RubroType } from "@/types";

const STYLES: Record<string, string> = {
  LIMPIEZA: "bg-cyan-100 text-cyan-800 border-cyan-200",
  FERRETERIA: "bg-amber-100 text-amber-800 border-amber-200",
  LIBRERIA: "bg-violet-100 text-violet-800 border-violet-200",
  MIXTO: "bg-slate-100 text-slate-700 border-slate-200",
};

const LABELS: Record<string, string> = {
  LIMPIEZA: "Limpieza",
  FERRETERIA: "Ferretería",
  LIBRERIA: "Librería",
  MIXTO: "Mixto",
};

export function RubroBadge({ rubro }: { rubro: RubroType | string }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
        STYLES[rubro] || STYLES.MIXTO
      }`}
    >
      {LABELS[rubro] || rubro}
    </span>
  );
}
