"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  FileSpreadsheet,
  FileText,
  Grid3X3,
  List,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { ConsolidatedDay, ConsolidatedRole, ConsolidatedSlot } from "@/lib/roster";
import {
  formatBRDate,
  getMonthDaysISO,
  getTodayISO,
  getWeekdayShort,
  isWeekendISO,
} from "@/lib/dates";
import { BLOCK_LABELS, getEffectiveAllowedRanks, STATUS_META } from "@/lib/formatters";
import { exportConsolidatedDaysToExcel, exportMonthlyMatrixToExcel } from "@/lib/excel";

interface Section {
  id: string;
  code: string;
  name: string;
  color: string;
}

interface Military {
  id: string;
  rank: string;
  fullName: string;
  warName: string;
  status: string;
  statusNotes: string | null;
  restrictedRoleIds?: string;
  sections: { section: Section }[];
}

interface MonthAssignment {
  id: string;
  date: string;
  dutyRoleId: string;
  slotIndex: number;
  militaryId: string | null;
  customText: string | null;
  isDraft: boolean;
  military: { id: string; rank: string; warName: string; status: string } | null;
  dutyRole: { id: string; name: string; block: string; sortOrder: number };
}

interface DayMetaItem {
  date: string;
  isHoliday: boolean;
  holidayName: string | null;
}

const FIXED_TEXT_PRESETS = [
  "A CARGO DA 1ª SEÇÃO",
  "A CARGO DO 2º BSUP",
  "A CARGO DA BASE ADM",
  "A DESIGNAR",
];

const BLOCK_ORDER: (keyof ConsolidatedDay["blocks"])[] = [
  "PARADA_DIARIA",
  "GUARDA_HMASP",
  "NAO_ENTRAM_EM_FORMA",
  "APOIO_EXTRA",
];

function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  const months = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  return `${months[(m || 1) - 1]} de ${y}`;
}

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export default function EscalaPage() {
  const today = getTodayISO();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<"daily" | "matrix">("daily");

  // Data state
  const [monthAssignments, setMonthAssignments] = useState<MonthAssignment[]>([]);
  const [dayMetas, setDayMetas] = useState<DayMetaItem[]>([]);
  const [consolidatedDay, setConsolidatedDay] = useState<ConsolidatedDay | null>(null);
  const [militaries, setMilitaries] = useState<Military[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [loadingDay, setLoadingDay] = useState(true);

  // Filters
  const [sectionFilter, setSectionFilter] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const [defaultDraftMode, setDefaultDraftMode] = useState(false);

  // Feedback banner
  const [toast, setToast] = useState<{ type: "success" | "warn" | "error"; text: string } | null>(
    null
  );

  // Slot editor modal
  const [editingSlot, setEditingSlot] = useState<{
    role: ConsolidatedRole;
    slot: ConsolidatedSlot;
  } | null>(null);
  const [slotTab, setSlotTab] = useState<"military" | "fixed">("military");
  const [milSearch, setMilSearch] = useState("");
  const [onlyRoleSection, setOnlyRoleSection] = useState(false);
  const [selectedMilId, setSelectedMilId] = useState<string>("");
  const [customText, setCustomText] = useState("");
  const [slotIsDraft, setSlotIsDraft] = useState(false);
  const [savingSlot, setSavingSlot] = useState(false);

  // Holiday modal / inline
  const [holidayName, setHolidayName] = useState("");
  const [savingHoliday, setSavingHoliday] = useState(false);

  const monthDays = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return getMonthDaysISO(y, m);
  }, [month]);

  const showToast = useCallback((type: "success" | "warn" | "error", text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadStaticData = useCallback(async () => {
    const [milRes, secRes] = await Promise.all([
      fetch("/api/militaries"),
      fetch("/api/sections"),
    ]);
    if (milRes.ok) {
      const j = await milRes.json();
      setMilitaries(j.militaries || []);
    }
    if (secRes.ok) {
      const j = await secRes.json();
      setSections(j.sections || []);
    }
  }, []);

  const loadMonthData = useCallback(async (targetMonth: string) => {
    setLoadingMonth(true);
    const res = await fetch(`/api/assignments?month=${targetMonth}`);
    if (res.ok) {
      const j = await res.json();
      setMonthAssignments(j.assignments || []);
      setDayMetas(j.dayMetas || []);
    }
    setLoadingMonth(false);
  }, []);

  const loadDayData = useCallback(async (date: string) => {
    setLoadingDay(true);
    const res = await fetch(`/api/assignments?startDate=${date}&endDate=${date}`);
    if (res.ok) {
      const j = await res.json();
      const day: ConsolidatedDay | null = j.days?.[0] ?? null;
      setConsolidatedDay(day);
      setHolidayName(day?.holidayName || "");
    }
    setLoadingDay(false);
  }, []);

  useEffect(() => {
    loadStaticData();
  }, [loadStaticData]);

  useEffect(() => {
    loadMonthData(month);
    if (!selectedDate.startsWith(month)) {
      setSelectedDate(`${month}-01`);
    }
  }, [month, loadMonthData, selectedDate]);

  useEffect(() => {
    loadDayData(selectedDate);
  }, [selectedDate, loadDayData]);

  // Stats per day for the calendar strip
  const dayStatsMap = useMemo(() => {
    const map = new Map<string, { total: number; drafts: number }>();
    for (const a of monthAssignments) {
      const cur = map.get(a.date) || { total: 0, drafts: 0 };
      cur.total++;
      if (a.isDraft) cur.drafts++;
      map.set(a.date, cur);
    }
    return map;
  }, [monthAssignments]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, DayMetaItem>();
    for (const m of dayMetas) {
      if (m.isHoliday) map.set(m.date, m);
    }
    return map;
  }, [dayMetas]);

  // Matrix rows (distinct roles from current day or month assignments)
  const matrixRoles = useMemo(() => {
    const map = new Map<string, { id: string; name: string; block: string; sortOrder: number }>();
    if (consolidatedDay) {
      for (const bk of BLOCK_ORDER) {
        for (const r of consolidatedDay.blocks[bk]) {
          map.set(r.id, { id: r.id, name: r.name, block: bk, sortOrder: r.sortOrder });
        }
      }
    }
    for (const a of monthAssignments) {
      if (!map.has(a.dutyRole.id)) {
        map.set(a.dutyRole.id, a.dutyRole);
      }
    }
    const blockRank = { PARADA_DIARIA: 0, GUARDA_HMASP: 1, NAO_ENTRAM_EM_FORMA: 2, APOIO_EXTRA: 3 };
    return Array.from(map.values()).sort((a, b) => {
      const ba = blockRank[a.block as keyof typeof blockRank] ?? 9;
      const bb = blockRank[b.block as keyof typeof blockRank] ?? 9;
      if (ba !== bb) return ba - bb;
      return a.sortOrder - b.sortOrder;
    });
  }, [consolidatedDay, monthAssignments]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, MonthAssignment[]>();
    for (const a of monthAssignments) {
      const key = `${a.dutyRoleId}::${a.date}`;
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [monthAssignments]);

  function openSlotEditor(role: ConsolidatedRole, slot: ConsolidatedSlot) {
    setEditingSlot({ role, slot });
    setSelectedMilId(slot.military?.id || "");
    setCustomText(slot.customText || "");
    setSlotTab(slot.customText && !slot.military ? "fixed" : "military");
    setSlotIsDraft(slot.military || slot.customText ? slot.isDraft : defaultDraftMode);
    setMilSearch("");
    setOnlyRoleSection(Boolean(role.sectionId));
  }

  async function saveSlot(clear = false) {
    if (!editingSlot) return;
    setSavingSlot(true);
    try {
      const payload = clear
        ? {
            date: selectedDate,
            dutyRoleId: editingSlot.role.id,
            slotIndex: editingSlot.slot.slotIndex,
            militaryId: null,
            customText: null,
          }
        : {
            date: selectedDate,
            dutyRoleId: editingSlot.role.id,
            slotIndex: editingSlot.slot.slotIndex,
            militaryId: slotTab === "military" ? selectedMilId || null : null,
            customText: slotTab === "fixed" ? customText.trim() || null : null,
            isDraft: slotIsDraft,
          };

      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json.error || "Erro ao salvar alocação.");
        return;
      }

      if (json.warnings && json.warnings.length > 0) {
        showToast("warn", json.warnings.join(" "));
      } else {
        showToast(
          "success",
          clear ? "Alocação removida." : "Escala atualizada e sincronizada."
        );
      }

      setEditingSlot(null);
      await Promise.all([loadDayData(selectedDate), loadMonthData(month)]);
    } finally {
      setSavingSlot(false);
    }
  }

  async function handlePublishRange(startDate: string, endDate: string, isDraft: boolean) {
    const res = await fetch("/api/assignments/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startDate, endDate, isDraft }),
    });
    if (res.ok) {
      const j = await res.json();
      showToast(
        "success",
        isDraft
          ? `${j.updatedCount} alocação(ões) convertida(s) em Pré-Escala.`
          : `${j.updatedCount} alocação(ões) efetivada(s) na Escala Definitiva.`
      );
      await Promise.all([loadDayData(selectedDate), loadMonthData(month)]);
    }
  }

  async function toggleHoliday(isHoliday: boolean) {
    setSavingHoliday(true);
    try {
      const res = await fetch("/api/day-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          isHoliday,
          holidayName: isHoliday ? holidayName.trim() || "Feriado / Ponto Facultativo" : null,
        }),
      });
      if (res.ok) {
        showToast(
          "success",
          isHoliday ? "Dia marcado como Feriado (regras de fim de semana aplicadas)." : "Marcação de feriado removida."
        );
        await Promise.all([loadDayData(selectedDate), loadMonthData(month)]);
      }
    } finally {
      setSavingHoliday(false);
    }
  }

  // Filtered militaries for slot modal (respects rank, section & behavior unless pulling from another scale)
  const filteredMilitaries = useMemo(() => {
    const q = milSearch.trim().toLowerCase();
    const roleSectionId = editingSlot?.role.sectionId;
    const roleId = editingSlot?.role.id;
    const allowedRanks = editingSlot
      ? getEffectiveAllowedRanks(editingSlot.role.name, editingSlot.role.allowedRanks)
      : [];

    return militaries
      .filter((m) => {
        if (onlyRoleSection) {
          if (allowedRanks.length > 0 && !allowedRanks.includes(m.rank.toUpperCase())) {
            return false;
          }
          if (roleSectionId && !m.sections.some((s) => s.section.id === roleSectionId)) {
            return false;
          }
          if (roleId && m.restrictedRoleIds) {
            try {
              const parsed = JSON.parse(m.restrictedRoleIds);
              if (Array.isArray(parsed) && parsed.length > 0 && !parsed.includes(roleId)) {
                return false;
              }
            } catch {
              // ignore
            }
          }
        }
        if (q) {
          const hay = `${m.rank} ${m.warName} ${m.fullName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Active first, then warName
        if (a.status === "ATIVO" && b.status !== "ATIVO") return -1;
        if (a.status !== "ATIVO" && b.status === "ATIVO") return 1;
        return a.warName.localeCompare(b.warName);
      });
  }, [militaries, milSearch, onlyRoleSection, editingSlot]);

  // Scheduled military IDs on selectedDate (for duplicate indicator in modal)
  const scheduledTodayMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!consolidatedDay) return map;
    for (const bk of BLOCK_ORDER) {
      for (const r of consolidatedDay.blocks[bk]) {
        for (const s of r.slots) {
          if (s.military) {
            map.set(s.military.id, r.name);
          }
        }
      }
    }
    return map;
  }, [consolidatedDay]);

  const monthDraftCount = useMemo(
    () => monthAssignments.filter((a) => a.isDraft).length,
    [monthAssignments]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Escala Mensal &amp; Pré-Escala
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Alocação centralizada por data — sincronizada automaticamente com Aditamentos (ADT) e SISBOL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month navigation */}
          <div className="inline-flex items-center rounded-xl fluent-card p-1">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 min-w-[130px] text-center">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* View toggle */}
          <div className="inline-flex items-center rounded-xl fluent-card p-1">
            <button
              type="button"
              onClick={() => setViewMode("daily")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "daily"
                  ? "bg-olive-700 text-white"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Por Dia
            </button>
            <button
              type="button"
              onClick={() => setViewMode("matrix")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "matrix"
                  ? "bg-olive-700 text-white"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Grade Mensal
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (viewMode === "matrix") {
                exportMonthlyMatrixToExcel(
                  formatMonthLabel(month),
                  monthDays,
                  matrixRoles,
                  matrixLookup,
                  `Escala-Mensal-${month}.xls`
                );
              } else if (consolidatedDay) {
                exportConsolidatedDaysToExcel(
                  [consolidatedDay],
                  `Escala-${selectedDate}.xls`,
                  consolidatedDay.formattedHeader
                );
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Exportar Excel
          </button>

          {monthDraftCount > 0 && (
            <button
              type="button"
              onClick={() =>
                handlePublishRange(monthDays[0], monthDays[monthDays.length - 1], false)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Efetivar Mês ({monthDraftCount} pré)
            </button>
          )}
        </div>
      </div>

      {/* Toast / Alert */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-medium border ${
            toast.type === "warn"
              ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
              : toast.type === "error"
              ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
              : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === "warn" ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="p-1 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Calendar Strip */}
      <div className="rounded-2xl fluent-card p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {monthDays.map((d) => {
            const stat = dayStatsMap.get(d);
            const isSelected = d === selectedDate;
            const isWknd = isWeekendISO(d);
            const hol = holidayMap.get(d);
            const dayNum = d.slice(8, 10);

            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setSelectedDate(d);
                  if (viewMode === "matrix") setViewMode("daily");
                }}
                title={hol?.holidayName || formatBRDate(d)}
                className={`shrink-0 w-12 rounded-xl py-2 px-1 flex flex-col items-center gap-0.5 border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-olive-700 text-white border-olive-700 shadow-xs"
                    : hol || isWknd
                    ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/70 dark:border-amber-900/50 text-zinc-800 dark:text-zinc-200 hover:border-olive-400"
                    : "bg-zinc-50/70 dark:bg-zinc-900/50 border-zinc-200/70 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-olive-400"
                }`}
              >
                <span
                  className={`text-[10px] font-medium ${
                    isSelected ? "text-olive-100" : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {getWeekdayShort(d)}
                </span>
                <span className="text-sm font-bold leading-none">{dayNum}</span>
                <div className="flex items-center gap-1 mt-0.5 h-3">
                  {stat && stat.total > 0 ? (
                    <span
                      className={`text-[9px] font-bold px-1 rounded ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : stat.drafts > 0
                          ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                          : "bg-olive-600/15 text-olive-800 dark:text-olive-300"
                      }`}
                    >
                      {stat.total}
                    </span>
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: DAILY ROSTER EDITOR */}
      {viewMode === "daily" ? (
        <div className="space-y-4">
          {/* Day Toolbar */}
          <div className="rounded-2xl fluent-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="h-4 w-4 text-olive-700 dark:text-olive-400" />
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {consolidatedDay?.formattedHeader || formatBRDate(selectedDate)}
                </h2>
                {consolidatedDay?.isWeekendOrHoliday && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                    {consolidatedDay.isHoliday
                      ? consolidatedDay.holidayName || "Feriado"
                      : "Fim de Semana"}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {consolidatedDay
                  ? `${consolidatedDay.totalAssigned} posto(s) preenchido(s) • ${consolidatedDay.draftCount} em pré-escala • ${consolidatedDay.maintenanceSdEvs.length} SD EV para manutenção 06h`
                  : "Carregando dia..."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* New allocations mode */}
              <label className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultDraftMode}
                  onChange={(e) => setDefaultDraftMode(e.target.checked)}
                  className="rounded accent-olive-700"
                />
                Modo Pré-Escala
              </label>

              {/* Holiday toggle */}
              <button
                type="button"
                disabled={savingHoliday}
                onClick={() => toggleHoliday(!consolidatedDay?.isHoliday)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  consolidatedDay?.isHoliday
                    ? "bg-amber-500/15 border-amber-400/50 text-amber-800 dark:text-amber-200"
                    : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {consolidatedDay?.isHoliday ? "Remover Feriado" : "Marcar Feriado"}
              </button>

              {consolidatedDay && consolidatedDay.draftCount > 0 && (
                <button
                  type="button"
                  onClick={() => handlePublishRange(selectedDate, selectedDate, false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Efetivar Dia
                </button>
              )}

              <Link
                href={`/painel/aditamentos?startDate=${selectedDate}&endDate=${selectedDate}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                <FileText className="h-3.5 w-3.5" />
                ADT
              </Link>

              <Link
                href={`/painel/sisbol?startDate=${selectedDate}&endDate=${selectedDate}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                SISBOL
              </Link>
            </div>
          </div>

          {/* Search & Section filter */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                placeholder="Filtrar posto ou militar escalado..."
                className="w-full rounded-xl fluent-card pl-9 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/30"
              />
            </div>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="rounded-xl fluent-card px-3 py-2 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-olive-600/30"
            >
              <option value="">Todas as Seções</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Blocks */}
          {loadingDay || !consolidatedDay ? (
            <div className="flex justify-center py-16">
              <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {BLOCK_ORDER.map((blockKey) => {
                const roles = consolidatedDay.blocks[blockKey].filter((r) => {
                  if (sectionFilter && r.sectionId !== sectionFilter) return false;
                  if (roleSearch.trim()) {
                    const q = roleSearch.trim().toLowerCase();
                    const inName = r.name.toLowerCase().includes(q);
                    const inSlot = r.slots.some((s) =>
                      s.displayText.toLowerCase().includes(q)
                    );
                    if (!inName && !inSlot) return false;
                  }
                  return true;
                });

                if (roles.length === 0) return null;

                return (
                  <div
                    key={blockKey}
                    className="rounded-2xl fluent-card overflow-hidden"
                  >
                    <div className="px-5 py-3 bg-zinc-100/80 dark:bg-zinc-800/60 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                        {BLOCK_LABELS[blockKey]}
                      </h3>
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        {roles.length} {roles.length === 1 ? "função" : "funções"}
                      </span>
                    </div>

                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                      {roles.map((role) => (
                        <div
                          key={role.id}
                          className="px-5 py-3 flex flex-col lg:flex-row lg:items-center gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors"
                        >
                          <div className="lg:w-[30%] min-w-[200px]">
                            <p className="text-xs font-bold text-zinc-800 dark:text-zinc-100 uppercase">
                              {role.name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {role.sectionName && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: role.sectionColor || "#4A5D23" }}
                                  />
                                  {role.sectionName}
                                </span>
                              )}
                              {role.isGuardMaintenanceEligible && (
                                <span className="text-[10px] font-medium text-olive-700 dark:text-olive-400">
                                  • Manut. 06h
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {role.slots.map((slot) => {
                              const isUnavailable =
                                slot.military && slot.military.status !== "ATIVO";
                              return (
                                <button
                                  key={slot.slotIndex}
                                  type="button"
                                  onClick={() => openSlotEditor(role, slot)}
                                  className={`group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                                    isUnavailable
                                      ? "border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/30"
                                      : slot.isDraft
                                      ? "border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/20"
                                      : slot.displayText
                                      ? "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-olive-500"
                                      : "border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-950/40 hover:border-olive-500"
                                  }`}
                                >
                                  <div className="min-w-0">
                                    {slot.displayText ? (
                                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                        {slot.displayText}
                                      </p>
                                    ) : (
                                      <p className="text-xs text-zinc-400 dark:text-zinc-500 truncate">
                                        {role.maxSlots > 1
                                          ? `Vaga ${slot.slotIndex + 1} — Escalar...`
                                          : role.defaultFixedText || "Clique para escalar..."}
                                      </p>
                                    )}
                                    {(slot.isDraft || isUnavailable) && (
                                      <p className="text-[10px] font-semibold mt-0.5 text-amber-700 dark:text-amber-300">
                                        {isUnavailable
                                          ? `Indisponível (${slot.military?.status})`
                                          : "Pré-escala"}
                                      </p>
                                    )}
                                  </div>
                                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-olive-700 dark:group-hover:text-olive-400" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* VIEW 2: MONTHLY MATRIX */
        <div className="rounded-2xl fluent-card overflow-hidden">
          {loadingMonth ? (
            <div className="flex justify-center py-16">
              <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-zinc-100 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-700">
                    <th className="sticky left-0 z-10 bg-zinc-100 dark:bg-zinc-800 px-3 py-2.5 text-left font-bold text-zinc-700 dark:text-zinc-200 min-w-[200px] border-r border-zinc-200 dark:border-zinc-700">
                      Posto / Função
                    </th>
                    {monthDays.map((d) => {
                      const wknd = isWeekendISO(d) || holidayMap.has(d);
                      return (
                        <th
                          key={d}
                          onClick={() => {
                            setSelectedDate(d);
                            setViewMode("daily");
                          }}
                          className={`px-2 py-2 text-center font-semibold cursor-pointer hover:bg-olive-700/10 min-w-[78px] border-r border-zinc-200/60 dark:border-zinc-800 ${
                            wknd ? "bg-amber-50/70 dark:bg-amber-950/20" : ""
                          }`}
                        >
                          <div className="text-[10px] text-zinc-500">{getWeekdayShort(d)}</div>
                          <div className="font-bold text-zinc-800 dark:text-zinc-100">
                            {d.slice(8, 10)}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {matrixRoles.map((role) => (
                    <tr
                      key={role.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="sticky left-0 z-10 bg-white dark:bg-zinc-900 px-3 py-2 font-semibold text-zinc-800 dark:text-zinc-200 border-r border-zinc-200 dark:border-zinc-800 uppercase">
                        {role.name}
                      </td>
                      {monthDays.map((d) => {
                        const list = matrixLookup.get(`${role.id}::${d}`) || [];
                        const wknd = isWeekendISO(d) || holidayMap.has(d);
                        return (
                          <td
                            key={d}
                            onClick={() => {
                              setSelectedDate(d);
                              setViewMode("daily");
                            }}
                            className={`px-1.5 py-1.5 text-center border-r border-zinc-100 dark:border-zinc-800/70 cursor-pointer hover:bg-olive-700/10 align-top ${
                              wknd ? "bg-amber-50/40 dark:bg-amber-950/10" : ""
                            }`}
                          >
                            {list.length === 0 ? (
                              <span className="text-zinc-300 dark:text-zinc-700">—</span>
                            ) : (
                              <div className="space-y-0.5">
                                {list.map((a) => (
                                  <div
                                    key={a.id}
                                    className={`truncate max-w-[92px] mx-auto px-1 py-0.5 rounded text-[10px] font-medium ${
                                      a.isDraft
                                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                        : "bg-olive-600/10 text-olive-900 dark:text-olive-200"
                                    }`}
                                    title={
                                      a.customText ||
                                      (a.military ? `${a.military.rank} ${a.military.warName}` : "")
                                    }
                                  >
                                    {a.customText || a.military?.warName}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SLOT EDITOR MODAL */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 uppercase">
                  {editingSlot.role.name}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatBRDate(selectedDate)}
                  {editingSlot.role.maxSlots > 1
                    ? ` • Vaga ${editingSlot.slot.slotIndex + 1} de ${editingSlot.role.maxSlots}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Tabs: Militar vs Texto Fixo */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setSlotTab("military")}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    slotTab === "military"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Selecionar Militar
                </button>
                <button
                  type="button"
                  onClick={() => setSlotTab("fixed")}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    slotTab === "fixed"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  Texto Fixo (OM / Seção)
                </button>
              </div>

              {slotTab === "military" ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={milSearch}
                        onChange={(e) => setMilSearch(e.target.value)}
                        placeholder="Buscar por nome de guerra, nome ou posto..."
                        className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-8 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/30"
                      />
                    </div>
                    {editingSlot.role.sectionId && (
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={onlyRoleSection}
                          onChange={(e) => setOnlyRoleSection(e.target.checked)}
                          className="accent-olive-700"
                        />
                        Só {editingSlot.role.sectionName}
                      </label>
                    )}
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {filteredMilitaries.length === 0 ? (
                      <p className="text-xs text-zinc-500 text-center py-6">
                        Nenhum militar encontrado. Desmarque o filtro de seção se necessário.
                      </p>
                    ) : (
                      filteredMilitaries.map((m) => {
                        const selected = selectedMilId === m.id;
                        const statusInfo = STATUS_META[m.status] || STATUS_META.ATIVO;
                        const otherRole = scheduledTodayMap.get(m.id);
                        const isSameSlot = editingSlot.slot.military?.id === m.id;

                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMilId(m.id)}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                              selected
                                ? "border-olive-600 bg-olive-700/10 dark:bg-olive-500/15"
                                : "border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                  {m.rank} {m.warName}
                                </span>
                                {m.status !== "ATIVO" && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusInfo.color}`}
                                  >
                                    {statusInfo.label}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {m.fullName}
                              </p>
                              {otherRole && !isSameSlot && (
                                <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                                  Já escalado hoje em: {otherRole}
                                </p>
                              )}
                            </div>
                            {selected && (
                              <Check className="h-4 w-4 text-olive-700 dark:text-olive-400 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="Ex: A CARGO DO 2º BSUP"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-xs uppercase text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/30"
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

              {/* Draft checkbox */}
              <label className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={slotIsDraft}
                  onChange={(e) => setSlotIsDraft(e.target.checked)}
                  className="accent-olive-700"
                />
                Salvar como Pré-Escala (rascunho não exibido na página pública até efetivação)
              </label>
            </div>

            <div className="px-5 py-3.5 bg-zinc-50 dark:bg-zinc-900/60 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              {editingSlot.slot.displayText ? (
                <button
                  type="button"
                  disabled={savingSlot}
                  onClick={() => saveSlot(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={
                    savingSlot ||
                    (slotTab === "military" ? !selectedMilId : !customText.trim())
                  }
                  onClick={() => saveSlot(false)}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {savingSlot ? "Salvando..." : "Confirmar Escala"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
