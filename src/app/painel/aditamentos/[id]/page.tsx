"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Printer,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  UserMinus,
  X,
} from "lucide-react";
import {
  AditamentoDocument,
  AdtConfig,
  AdtMeta,
} from "@/components/AditamentoDocument";
import type { ConsolidatedDay, ConsolidatedRole, ConsolidatedSlot } from "@/lib/roster";
import { addDaysISO, formatBRDate, isWeekendISO } from "@/lib/dates";
import { getEffectiveAllowedRanks, STATUS_META } from "@/lib/formatters";
import { exportConsolidatedDaysToExcel } from "@/lib/excel";

interface AditamentoDetail extends AdtMeta {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface MilitaryItem {
  id: string;
  rank: string;
  fullName: string;
  warName: string;
  status: string;
  statusNotes: string | null;
  workSector: string | null;
  weekendOnly: boolean;
  priorityRoleIds: string;
  restrictedRoleIds?: string;
  restrictedDutiesLeft?: number | null;
  sections: { section: { id: string; name: string; color: string } }[];
}

interface ReplacementSuggestion {
  id: string;
  rank: string;
  warName: string;
  fullName: string;
  workSector: string | null;
  isSobreaviso: boolean;
  isPriority: boolean;
  sameSection: boolean;
  recentDuties: number;
  reasons: string[];
}

const FIXED_TEXT_PRESETS = [
  "A CARGO DA 1ª SEÇÃO",
  "A CARGO DO 2º BSUP",
  "A CARGO DA BASE ADM",
  "A DESIGNAR",
];

function parseStringArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export default function AditamentoDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const [aditamento, setAditamento] = useState<AditamentoDetail | null>(null);
  const [days, setDays] = useState<ConsolidatedDay[]>([]);
  const [config, setConfig] = useState<AdtConfig | null>(null);
  const [suggestedMaintenance, setSuggestedMaintenance] = useState("S/A");
  const [militaries, setMilitaries] = useState<MilitaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "warn"; text: string } | null>(
    null
  );
  const [fullPdfView, setFullPdfView] = useState(false);

  // Editable Aditamento metadata
  const [number, setNumber] = useState("");
  const [biNumber, setBiNumber] = useState("");
  const [customHeaderLine, setCustomHeaderLine] = useState("");
  const [publicationDate, setPublicationDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [part2Instruction, setPart2Instruction] = useState("S/A");
  const [part3General, setPart3General] = useState("S/A");
  const [part4Justice, setPart4Justice] = useState("S/A");
  const [status, setStatus] = useState("RASCUNHO");

  // Interactive PDF Cell Picker Modal state
  const [activeCell, setActiveCell] = useState<{
    date: string;
    role: ConsolidatedRole;
    slot: ConsolidatedSlot;
  } | null>(null);
  const [neighborDays, setNeighborDays] = useState<ConsolidatedDay[]>([]);
  const [pickerTab, setPickerTab] = useState<"military" | "baixa" | "fixed">("military");
  const [pickerFilter, setPickerFilter] = useState<"all" | "priority" | "nearby">("all");
  const [pullOtherScale, setPullOtherScale] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [selectedMilId, setSelectedMilId] = useState("");
  const [customText, setCustomText] = useState("");
  const [savingCell, setSavingCell] = useState(false);

  // Baixa / Sobreaviso 3-option replacement state
  const [replacements, setReplacements] = useState<ReplacementSuggestion[]>([]);
  const [loadingReplacements, setLoadingReplacements] = useState(false);
  const [markAsBaixado, setMarkAsBaixado] = useState(true);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [adtRes, milRes] = await Promise.all([
      fetch(`/api/aditamentos/${id}`),
      fetch("/api/militaries"),
    ]);
    if (!adtRes.ok) {
      router.push("/painel/aditamentos");
      return;
    }
    const j = await adtRes.json();
    const a: AditamentoDetail = j.aditamento;
    setAditamento(a);
    setDays(j.days || []);
    setConfig(j.config);
    setSuggestedMaintenance(j.suggestedMaintenance || "S/A");

    setNumber(a.number);
    setBiNumber(a.biNumber);
    setCustomHeaderLine(a.customHeaderLine || "");
    setPublicationDate(a.publicationDate);
    setStartDate(a.startDate);
    setEndDate(a.endDate);
    setPart2Instruction(a.part2Instruction || "S/A");
    setPart3General(a.part3General || "S/A");
    setPart4Justice(a.part4Justice || "S/A");
    setStatus(a.status);

    if (milRes.ok) {
      const mj = await milRes.json();
      setMilitaries(mj.militaries || []);
    }
    setLoading(false);
  }, [id, router]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Open interactive cell picker when clicking directly on any post in the PDF model
  async function handleSlotClick(
    date: string,
    role: ConsolidatedRole,
    slot: ConsolidatedSlot
  ) {
    setActiveCell({ date, role, slot });
    setSelectedMilId(slot.military?.id || "");
    setCustomText(slot.customText || "");
    setPickerTab(slot.customText && !slot.military ? "fixed" : "military");
    setPickerFilter("all");
    setPullOtherScale(false);
    setPickerSearch("");
    setReplacements([]);
    setMarkAsBaixado(true);

    // Load ±2 days around the clicked date + top 3 validated replacements in parallel
    const prev2 = addDaysISO(date, -2);
    const next2 = addDaysISO(date, 2);
    setLoadingReplacements(true);
    const [nbRes, repRes] = await Promise.all([
      fetch(`/api/assignments?startDate=${prev2}&endDate=${next2}`),
      fetch(
        `/api/replacements?date=${date}&dutyRoleId=${role.id}&excludeMilitaryId=${
          slot.military?.id || ""
        }&limit=3`
      ),
    ]);
    if (nbRes.ok) {
      const j = await nbRes.json();
      setNeighborDays(j.days || []);
    }
    if (repRes.ok) {
      const rj = await repRes.json();
      setReplacements(rj.suggestions || []);
    }
    setLoadingReplacements(false);
  }

  async function handlePullReplacement(replacement: ReplacementSuggestion) {
    if (!activeCell) return;
    setSavingCell(true);
    try {
      // 1. Optionally mark the outgoing military as BAIXADO
      if (markAsBaixado && activeCell.slot.military?.id) {
        await fetch(`/api/militaries/${activeCell.slot.military.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "BAIXADO",
            statusNotes: `Baixa registrada na escala de ${formatBRDate(activeCell.date)}`,
          }),
        });
      }

      // 2. Assign the replacement directly into the slot
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: activeCell.date,
          dutyRoleId: activeCell.role.id,
          slotIndex: activeCell.slot.slotIndex,
          militaryId: replacement.id,
          customText: null,
          isDraft: status !== "PUBLICADO",
        }),
      });
      if (res.ok) {
        setFeedback({
          type: "success",
          text: `${replacement.rank} ${replacement.warName} puxado para ${activeCell.role.name}${
            markAsBaixado && activeCell.slot.military
              ? ` (${activeCell.slot.military.warName} marcado como BAIXADO)`
              : ""
          }.`,
        });
        setActiveCell(null);
        await loadDetail();
      }
    } finally {
      setSavingCell(false);
    }
  }

  // Map nearby schedules (±2 days) & same-day sector usage for the clicked date
  const { nearbyMap, sameDayRolesMap, sameDaySectorsMap } = useMemo(() => {
    const nMap = new Map<string, { date: string; roleName: string; deltaLabel: string }[]>();
    const sRoles = new Map<string, string>();
    const sSectors = new Map<string, { warName: string; roleName: string }>();

    if (!activeCell) return { nearbyMap: nMap, sameDayRolesMap: sRoles, sameDaySectorsMap: sSectors };

    const milById = new Map(militaries.map((m) => [m.id, m]));
    const blockKeys: (keyof ConsolidatedDay["blocks"])[] = [
      "PARADA_DIARIA",
      "GUARDA_HMASP",
      "NAO_ENTRAM_EM_FORMA",
      "APOIO_EXTRA",
    ];

    for (const d of neighborDays) {
      const diffMs =
        new Date(`${d.date}T12:00:00`).getTime() -
        new Date(`${activeCell.date}T12:00:00`).getTime();
      const diffDays = Math.round(diffMs / 86400000);
      const deltaLabel =
        diffDays === 0
          ? "Hoje"
          : diffDays === -1
          ? "Ontem (-1d)"
          : diffDays === -2
          ? "Há 2 dias (-2d)"
          : diffDays === 1
          ? "Amanhã (+1d)"
          : `Em +${diffDays}d`;

      for (const bk of blockKeys) {
        for (const r of d.blocks[bk]) {
          for (const sl of r.slots) {
            if (!sl.military) continue;
            if (diffDays === 0) {
              sRoles.set(sl.military.id, r.name);
              const fullMil = milById.get(sl.military.id);
              if (fullMil?.workSector) {
                sSectors.set(fullMil.workSector, {
                  warName: fullMil.warName,
                  roleName: r.name,
                });
              }
            } else {
              const arr = nMap.get(sl.military.id) || [];
              arr.push({ date: d.date, roleName: r.name, deltaLabel });
              nMap.set(sl.military.id, arr);
            }
          }
        }
      }
    }

    return { nearbyMap: nMap, sameDayRolesMap: sRoles, sameDaySectorsMap: sSectors };
  }, [activeCell, neighborDays, militaries]);

  // Sorted & filtered militaries for the interactive PDF picker
  const sortedPickerMilitaries = useMemo(() => {
    if (!activeCell) return [];
    const roleId = activeCell.role.id;
    const roleSectionId = activeCell.role.sectionId;
    const allowedRanks = getEffectiveAllowedRanks(
      activeCell.role.name,
      activeCell.role.allowedRanks
    );
    const q = pickerSearch.trim().toLowerCase();

    return militaries
      .filter((m) => {
        // Strict rank eligibility (e.g. Bloqueio -> SD EV/EP, Cabo da Guarda -> CB, Cmt Guarda -> SGT)
        if (!pullOtherScale && allowedRanks.length > 0 && !allowedRanks.includes(m.rank.toUpperCase())) {
          return false;
        }
        // Strict scale/section membership unless operator explicitly pulls from another scale
        if (!pullOtherScale && roleSectionId) {
          if (!m.sections.some((s) => s.section.id === roleSectionId)) return false;
        }
        // Strict behavior / exclusive post restriction (e.g. Domingues only Bloqueio, Arthur only P2)
        if (!pullOtherScale) {
          const restricted = parseStringArray(m.restrictedRoleIds);
          if (restricted.length > 0 && !restricted.includes(roleId)) return false;
        }
        if (q) {
          const hay = `${m.rank} ${m.warName} ${m.fullName} ${m.workSector || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (pickerFilter === "priority") {
          const prios = parseStringArray(m.priorityRoleIds);
          if (!prios.includes(roleId)) return false;
        }
        if (pickerFilter === "nearby") {
          if (!nearbyMap.has(m.id)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aPrio = parseStringArray(a.priorityRoleIds).includes(roleId) ? 1 : 0;
        const bPrio = parseStringArray(b.priorityRoleIds).includes(roleId) ? 1 : 0;
        if (aPrio !== bPrio) return bPrio - aPrio;

        const aActive = a.status === "ATIVO" ? 1 : 0;
        const bActive = b.status === "ATIVO" ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;

        const aSec = roleSectionId && a.sections.some((s) => s.section.id === roleSectionId) ? 1 : 0;
        const bSec = roleSectionId && b.sections.some((s) => s.section.id === roleSectionId) ? 1 : 0;
        if (aSec !== bSec) return bSec - aSec;

        return a.warName.localeCompare(b.warName);
      });
  }, [activeCell, militaries, pickerSearch, pickerFilter, pullOtherScale, nearbyMap]);

  async function handleSaveCell(clear = false) {
    if (!activeCell) return;
    setSavingCell(true);
    try {
      const payload = clear
        ? {
            date: activeCell.date,
            dutyRoleId: activeCell.role.id,
            slotIndex: activeCell.slot.slotIndex,
            militaryId: null,
            customText: null,
          }
        : {
            date: activeCell.date,
            dutyRoleId: activeCell.role.id,
            slotIndex: activeCell.slot.slotIndex,
            militaryId: pickerTab === "military" ? selectedMilId || null : null,
            customText: pickerTab === "fixed" ? customText.trim() || null : null,
            isDraft: status !== "PUBLICADO",
          };

      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (res.ok) {
        if (j.warnings && j.warnings.length > 0) {
          setFeedback({ type: "warn", text: j.warnings.join(" ") });
        } else {
          setFeedback({
            type: "success",
            text: clear ? "Posto limpo no Aditamento." : "Posto atualizado no Aditamento!",
          });
        }
        setActiveCell(null);
        await loadDetail();
      }
    } finally {
      setSavingCell(false);
    }
  }

  async function handleSave(nextStatus?: string) {
    if (!id) return;
    setSaving(true);
    setFeedback(null);
    try {
      const targetStatus = nextStatus ?? status;
      const res = await fetch(`/api/aditamentos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number,
          biNumber,
          customHeaderLine: customHeaderLine.trim() || null,
          publicationDate,
          startDate,
          endDate,
          part2Instruction,
          part3General,
          part4Justice,
          status: targetStatus,
        }),
      });
      if (res.ok) {
        setStatus(targetStatus);
        setFeedback({
          type: "success",
          text:
            nextStatus === "PUBLICADO"
              ? "Aditamento publicado e escala do período efetivada!"
              : "Alterações salvas! Visualização pronta para conferência e impressão.",
        });
        await loadDetail();
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !aditamento || !config) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const liveMeta: AdtMeta = {
    number,
    biNumber,
    customHeaderLine: customHeaderLine.trim() || null,
    publicationDate,
    part2Instruction,
    part3General,
    part4Justice,
  };

  const clickedDateIsWeekend = activeCell
    ? isWeekendISO(activeCell.date) ||
      Boolean(days.find((d) => d.date === activeCell.date)?.isHoliday)
    : false;

  return (
    <div className="space-y-5">
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/painel/aditamentos"
            className="p-2 rounded-xl fluent-card text-zinc-600 dark:text-zinc-300 hover:border-olive-500 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
                ADT Nr {number}
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                  status === "PUBLICADO"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                {status === "PUBLICADO" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {status}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Clique em qualquer posto da tabela abaixo para escalar ou trocar militares direto no modelo do PDF
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFullPdfView((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            {fullPdfView ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Mostrar Editor
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Tela Cheia PDF
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              exportConsolidatedDaysToExcel(
                days,
                `ADT-${number}.xls`,
                `ADITAMENTO NR ${number} AO BI NR ${biNumber}`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Exportar Excel
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Salvando..." : "Salvar"}
          </button>

          {status !== "PUBLICADO" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave("PUBLICADO")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Publicar ADT
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave("RASCUNHO")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              Rascunho
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`no-print flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === "warn"
              ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
              : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "warn" ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Split: Editor (left) + Interactive Official Document (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {!fullPdfView && (
          <div className="no-print xl:col-span-5 space-y-4">
            <div className="rounded-2xl fluent-card p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Metadados e Período da Escala
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Número do Boletim (BI)
                  </label>
                  <input
                    type="text"
                    value={biNumber}
                    onChange={(e) => setBiNumber(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase font-bold text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Número ADT
                  </label>
                  <input
                    type="text"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Linha do Cabeçalho (Personalizar Aditamento ao BI)
                </label>
                <input
                  type="text"
                  value={customHeaderLine}
                  onChange={(e) => setCustomHeaderLine(e.target.value)}
                  placeholder={`ADITAMENTO NR ${number} AO BI NR ${biNumber}`}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Data de Publicação
                </label>
                <input
                  type="date"
                  value={publicationDate}
                  onChange={(e) => setPublicationDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Escala: Início
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Escala: Fim
                  </label>
                  <input
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl fluent-card p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Textos das Partes (2ª, 3ª e 4ª)
              </h2>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  2ª PARTE - INSTRUÇÃO
                </label>
                <textarea
                  rows={2}
                  value={part2Instruction}
                  onChange={(e) => setPart2Instruction(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    3ª PARTE - ASSUNTOS GERAIS E ADMINISTRATIVOS
                  </label>
                  <button
                    type="button"
                    onClick={() => setPart3General(suggestedMaintenance)}
                    className="inline-flex items-center gap-1 rounded-lg bg-olive-700/10 dark:bg-olive-500/15 hover:bg-olive-700/20 text-olive-800 dark:text-olive-300 px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Gerar Manutenção 06:00h
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={part3General}
                  onChange={(e) => setPart3General(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  4ª PARTE - JUSTIÇA E DISCIPLINA
                </label>
                <textarea
                  rows={5}
                  value={part4Justice}
                  onChange={(e) => setPart4Justice(e.target.value)}
                  placeholder="S/A"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>
        )}

        {/* Interactive Official Document Model */}
        <div className={fullPdfView ? "xl:col-span-12" : "xl:col-span-7"}>
          <div className="no-print mb-2.5 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
              Modelo interativo fiel ao PDF — clique em qualquer célula para escolher o militar
            </span>
          </div>
          <AditamentoDocument
            config={config}
            meta={liveMeta}
            days={days}
            onSlotClick={handleSlotClick}
          />
        </div>
      </div>

      {/* INTERACTIVE CELL PICKER MODAL (with Priorities, ±2 Days & Sector Conflict Checks) */}
      {activeCell && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 uppercase">
                  {activeCell.role.name}
                  {activeCell.role.displayLayout === "THREE_COL"
                    ? ` — ${activeCell.slot.slotIndex + 1}º Horário`
                    : ""}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Dia {formatBRDate(activeCell.date)} • Prioridades, setores e efetivo de ±2 dias
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCell(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setPickerTab("military")}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    pickerTab === "military"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Escolher Militar
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab("baixa")}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    pickerTab === "baixa"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "text-rose-700 dark:text-rose-400 hover:bg-rose-500/10"
                  }`}
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  Baixa / Puxar (3)
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab("fixed")}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    pickerTab === "fixed"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Texto Fixo
                </button>
              </div>

              {pickerTab === "military" ? (
                <div className="space-y-3">
                  {/* Search + Quick Filters */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        placeholder="Buscar militar, posto ou setor..."
                        className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-8 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                    <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-700 p-0.5 bg-zinc-50 dark:bg-zinc-900 shrink-0">
                      {(
                        [
                          { id: "all", label: "Todos" },
                          { id: "priority", label: "Prioridade" },
                          { id: "nearby", label: "±2 Dias" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setPickerFilter(f.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            pickerFilter === f.id
                              ? "bg-olive-700 text-white"
                              : "text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {pullOtherScale
                        ? "Exibindo todo o efetivo (exceção / outra escala)"
                        : "Filtrado por graduação, escala e comportamento do posto"}
                    </span>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-olive-700 dark:text-olive-400 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={pullOtherScale}
                        onChange={(e) => setPullOtherScale(e.target.checked)}
                        className="accent-olive-700"
                      />
                      Puxar de outra escala
                    </label>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                    {sortedPickerMilitaries.map((m) => {
                      const isSelected = selectedMilId === m.id;
                      const isPriority = parseStringArray(m.priorityRoleIds).includes(
                        activeCell.role.id
                      );
                      const statusInfo = STATUS_META[m.status] || STATUS_META.ATIVO;
                      const sameDayRole = sameDayRolesMap.get(m.id);
                      const isSameSlot = activeCell.slot.military?.id === m.id;
                      const nearbyEntries = nearbyMap.get(m.id) || [];
                      const sectorConflict =
                        m.workSector &&
                        sameDaySectorsMap.get(m.workSector) &&
                        sameDaySectorsMap.get(m.workSector)?.warName !== m.warName
                          ? sameDaySectorsMap.get(m.workSector)
                          : null;
                      const wkndWarn = m.weekendOnly && !clickedDateIsWeekend;

                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMilId(m.id)}
                          className={`w-full flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? "border-olive-600 bg-olive-700/10 dark:bg-olive-500/15"
                              : "border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                {m.rank} {m.warName}
                              </span>
                              {isPriority && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-olive-700/15 text-olive-800 dark:text-olive-300 text-[10px] font-bold">
                                  <Star className="h-2.5 w-2.5 fill-current" />
                                  Prioridade
                                </span>
                              )}
                              {m.workSector && (
                                <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-medium">
                                  Setor: {m.workSector}
                                </span>
                              )}
                              {m.status !== "ATIVO" && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusInfo.color}`}
                                >
                                  {statusInfo.label}
                                </span>
                              )}
                            </div>

                            {sameDayRole && !isSameSlot && (
                              <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                                • Já escalado neste dia em: {sameDayRole}
                              </p>
                            )}
                            {sectorConflict && (
                              <p className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">
                                • Conflito de setor ({m.workSector}): {sectorConflict.warName} já está escalado hoje
                              </p>
                            )}
                            {wkndWarn && (
                              <p className="text-[10px] text-sky-700 dark:text-sky-300 font-medium">
                                • Exceção: configurado somente para fins de semana/feriados
                              </p>
                            )}
                          </div>

                          {isSelected && (
                            <Check className="h-4 w-4 text-olive-700 dark:text-olive-400 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : pickerTab === "baixa" ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3 space-y-2">
                    <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                      Substituição Rápida — Sobreaviso e Regras de Seção Verificadas
                    </p>
                    <p className="text-[11px] text-rose-700/90 dark:text-rose-300/90">
                      O sistema filtra automaticamente militares já escalados, limites diários por seção (ex: FUSEX, Clínicas), conflitos de setor e restrições de fim de semana, sugerindo os 3 melhores substitutos:
                    </p>
                    {activeCell.slot.military && (
                      <label className="flex items-center gap-2 text-xs font-semibold text-rose-900 dark:text-rose-200 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={markAsBaixado}
                          onChange={(e) => setMarkAsBaixado(e.target.checked)}
                          className="accent-rose-600"
                        />
                        Marcar {activeCell.slot.military.rank} {activeCell.slot.military.warName} como BAIXADO no Efetivo
                      </label>
                    )}
                  </div>

                  {loadingReplacements ? (
                    <div className="flex justify-center py-8">
                      <div className="h-6 w-6 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : replacements.length === 0 ? (
                    <p className="text-xs text-zinc-500 text-center py-6">
                      Nenhum substituto livre encontrado dentro de todas as regras de seção e setor para este dia.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {replacements.map((rep, idx) => (
                        <div
                          key={rep.id}
                          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="h-5 w-5 rounded-full bg-olive-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                {rep.rank} {rep.warName}
                              </span>
                              {rep.isSobreaviso && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                                  SOBREAVISO
                                </span>
                              )}
                              {rep.isPriority && (
                                <span className="px-1.5 py-0.5 rounded bg-olive-700/15 text-olive-800 dark:text-olive-300 text-[10px] font-bold">
                                  PRIORIDADE
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {rep.reasons.join(" • ")}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={savingCell}
                            onClick={() => handlePullReplacement(rep)}
                            className="shrink-0 rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-3 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Puxar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="Ex: A CARGO DO 2º BSUP"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {FIXED_TEXT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCustomText(preset)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-olive-500 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-zinc-50 dark:bg-zinc-900/60 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              {activeCell.slot.displayText ? (
                <button
                  type="button"
                  disabled={savingCell}
                  onClick={() => handleSaveCell(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Limpar
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveCell(null)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={
                    savingCell ||
                    (pickerTab === "military" ? !selectedMilId : !customText.trim())
                  }
                  onClick={() => handleSaveCell(false)}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savingCell ? "Salvando..." : "Aplicar no PDF"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
