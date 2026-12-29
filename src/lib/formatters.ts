export interface MilitaryDisplay {
  id?: string;
  rank: string;
  fullName: string;
  warName: string;
  boldIndices: string;
  status?: string;
}

export function parseBoldIndices(boldIndices: string | number[]): number[] {
  if (Array.isArray(boldIndices)) return boldIndices;
  try {
    const parsed = JSON.parse(boldIndices || "[]");
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

/**
 * Formats a military's short display name as shown in ADT tables:
 * e.g., "3º SGT ANELLI", "CB BISPO", "SD EV LOPES", "SD RAMON"
 */
export function formatAdtName(mil: Pick<MilitaryDisplay, "rank" | "warName">): string {
  const rankDisplay = mil.rank === "SD EP" ? "SD" : mil.rank;
  return `${rankDisplay} ${mil.warName}`.toUpperCase();
}

/**
 * Formats full name with HTML <b> tags on boldIndices for SISBOL Rich Text copy.
 * e.g., "SD EV JOÃO VICTOR <b>LOPES</b> DA SILVA"
 */
export function formatSisbolHtmlName(mil: MilitaryDisplay): string {
  const words = mil.fullName.trim().split(/\s+/);
  const indices = new Set(parseBoldIndices(mil.boldIndices));
  const formattedWords = words.map((word, idx) => {
    const escaped = escapeHtml(word.toUpperCase());
    return indices.has(idx) ? `<b>${escaped}</b>` : escaped;
  });
  return `${escapeHtml(mil.rank.toUpperCase())} ${formattedWords.join(" ")}`;
}

/**
 * Formats full name for plain text SISBOL copy (with *asterisks* or uppercase).
 */
export function formatSisbolPlainName(mil: MilitaryDisplay): string {
  return `${mil.rank.toUpperCase()} ${mil.fullName.trim().toUpperCase()}`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const STATUS_META: Record<
  string,
  { label: string; color: string; isUnavailable: boolean }
> = {
  ATIVO: {
    label: "Ativo / Pronto",
    color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    isUnavailable: false,
  },
  FERIAS: {
    label: "Férias",
    color: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    isUnavailable: true,
  },
  BAIXADO: {
    label: "Baixado",
    color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    isUnavailable: true,
  },
  IMPEDIDO: {
    label: "Impedido / Detido",
    color: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    isUnavailable: true,
  },
  DISPENSADO: {
    label: "Dispensado",
    color: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
    isUnavailable: true,
  },
  MISSAO: {
    label: "Em Missão",
    color: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    isUnavailable: true,
  },
};

export const RANKS = [
  "CEL",
  "TEN CEL",
  "MAJ",
  "CAP",
  "1º TEN",
  "2º TEN",
  "ASP OF",
  "ST",
  "1º SGT",
  "2º SGT",
  "3º SGT",
  "CB",
  "SD EP",
  "SD EV",
];

export const BLOCK_LABELS: Record<string, string> = {
  PARADA_DIARIA: "PARADA DIÁRIA (PRESENÇA OBRIGATÓRIA)",
  GUARDA_HMASP: "GUARDA HMASP (PRESENÇA OBRIGATÓRIA)",
  NAO_ENTRAM_EM_FORMA: "NÃO ENTRAM EM FORMA NA PARADA DIÁRIA",
  APOIO_EXTRA: "APOIO COMPLEMENTAR",
};

/**
 * Returns the allowed military ranks for a duty role.
 * Uses explicit allowedRanks JSON if configured; otherwise infers standard HMASP rank rules.
 */
export function getEffectiveAllowedRanks(
  roleName: string,
  allowedRanksJson?: string | null
): string[] {
  if (allowedRanksJson) {
    try {
      const parsed = JSON.parse(allowedRanksJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((r) => String(r).toUpperCase());
      }
    } catch {
      // fallback to inference
    }
  }

  const upper = roleName.toUpperCase();
  if (upper.includes("COMANDANTE DA GUARDA") || upper.includes("SARGENTO DE DIA") || upper.includes("SGT")) {
    return ["1º SGT", "2º SGT", "3º SGT"];
  }
  if (upper.includes("CABO DA GUARDA")) {
    return ["CB"];
  }
  if (
    upper.includes("BLOQUEIO") ||
    upper.includes("AMBULATÓRIO") ||
    upper.includes("AMBULATORIO") ||
    upper.includes("SENTINELA") ||
    upper.includes("P2") ||
    upper.includes("PADIOLEIRO") ||
    upper.includes("PÉRGOLA") ||
    upper.includes("PERGOLA") ||
    upper.includes("APROVISIONAMENTO")
  ) {
    return ["SD EV", "SD EP"];
  }
  return [];
}
