"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Edit2,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
  Check,
  AlertCircle,
} from "lucide-react";
import { parseBoldIndices, RANKS, STATUS_META } from "@/lib/formatters";

interface Section {
  id: string;
  code: string;
  name: string;
  color: string;
}

interface DutyRoleOption {
  id: string;
  name: string;
}

interface Military {
  id: string;
  rank: string;
  fullName: string;
  warName: string;
  boldIndices: string;
  status: string;
  statusNotes: string | null;
  workSector?: string | null;
  weekendOnly?: boolean;
  priorityRoleIds?: string;
  restrictedRoleIds?: string;
  restrictedDutiesLeft?: number | null;
  sections: { section: Section }[];
}

export default function MilitaresPage() {
  const [militaries, setMilitaries] = useState<Military[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [dutyRoles, setDutyRoles] = useState<DutyRoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [rankFilter, setRankFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Military | null>(null);
  const [rank, setRank] = useState("SD EV");
  const [fullName, setFullName] = useState("");
  const [warName, setWarName] = useState("");
  const [boldIndices, setBoldIndices] = useState<number[]>([]);
  const [status, setStatus] = useState("ATIVO");
  const [statusNotes, setStatusNotes] = useState("");
  const [workSector, setWorkSector] = useState("");
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [priorityRoleIds, setPriorityRoleIds] = useState<string[]>([]);
  const [restrictedRoleIds, setRestrictedRoleIds] = useState<string[]>([]);
  const [restrictedDutiesLeft, setRestrictedDutiesLeft] = useState("");
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (rankFilter) params.set("rank", rankFilter);
    if (statusFilter) params.set("status", statusFilter);
    if (sectionFilter) params.set("sectionId", sectionFilter);

    const [milRes, secRes, roleRes] = await Promise.all([
      fetch(`/api/militaries?${params.toString()}`),
      fetch("/api/sections"),
      fetch("/api/roles"),
    ]);

    if (milRes.ok) {
      const json = await milRes.json();
      setMilitaries(json.militaries || []);
    }
    if (secRes.ok) {
      const json = await secRes.json();
      setSections(json.sections || []);
    }
    if (roleRes.ok) {
      const json = await roleRes.json();
      setDutyRoles(json.roles || []);
    }
    setLoading(false);
  }, [search, rankFilter, statusFilter, sectionFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  function openNewModal() {
    setEditing(null);
    setRank("SD EV");
    setFullName("");
    setWarName("");
    setBoldIndices([]);
    setStatus("ATIVO");
    setStatusNotes("");
    setWorkSector("");
    setWeekendOnly(false);
    setPriorityRoleIds([]);
    setRestrictedRoleIds([]);
    setRestrictedDutiesLeft("");
    setSelectedSectionIds([]);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(m: Military) {
    setEditing(m);
    setRank(m.rank);
    setFullName(m.fullName);
    setWarName(m.warName);
    setBoldIndices(parseBoldIndices(m.boldIndices));
    setStatus(m.status);
    setStatusNotes(m.statusNotes || "");
    setWorkSector(m.workSector || "");
    setWeekendOnly(Boolean(m.weekendOnly));
    try {
      const parsed = JSON.parse(m.priorityRoleIds || "[]");
      setPriorityRoleIds(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      setPriorityRoleIds([]);
    }
    try {
      const parsedR = JSON.parse(m.restrictedRoleIds || "[]");
      setRestrictedRoleIds(Array.isArray(parsedR) ? parsedR.map(String) : []);
    } catch {
      setRestrictedRoleIds([]);
    }
    setRestrictedDutiesLeft(
      m.restrictedDutiesLeft !== null && m.restrictedDutiesLeft !== undefined
        ? String(m.restrictedDutiesLeft)
        : ""
    );
    setSelectedSectionIds(m.sections.map((s) => s.section.id));
    setError("");
    setModalOpen(true);
  }

  function toggleBoldWord(idx: number) {
    setBoldIndices((prev) => {
      const next = prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].sort((a, b) => a - b);
      // Auto-suggest warName from clicked bold words if user hasn't typed a custom one or matches previous
      const words = fullName.trim().split(/\s+/).filter(Boolean);
      const suggested = next.map((i) => words[i]).filter(Boolean).join(" ");
      if (suggested) setWarName(suggested.toUpperCase());
      return next;
    });
  }

  function toggleSection(id: string) {
    setSelectedSectionIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function togglePriorityRole(roleId: string) {
    setPriorityRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]
    );
  }

  function toggleRestrictedRole(roleId: string) {
    setRestrictedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        rank,
        fullName,
        warName,
        boldIndices,
        status,
        statusNotes,
        workSector: workSector.trim() || null,
        weekendOnly,
        priorityRoleIds,
        restrictedRoleIds,
        restrictedDutiesLeft:
          restrictedDutiesLeft === "" ? null : Number(restrictedDutiesLeft),
        sectionIds: selectedSectionIds,
      };
      const res = await fetch(
        editing ? `/api/militaries/${editing.id}` : "/api/militaries",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Erro ao salvar.");
        return;
      }
      setModalOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(m: Military) {
    if (!confirm(`Excluir ${m.rank} ${m.warName} do efetivo?`)) return;
    const res = await fetch(`/api/militaries/${m.id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      alert(j.error || "Não foi possível excluir.");
      return;
    }
    loadData();
  }

  const nameWords = fullName.trim().split(/\s+/).filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Gestão de Efetivo
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Cadastre militares, marque o nome de guerra em negrito para o SISBOL, vincule seções e acompanhe o status.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2.5 text-xs font-semibold transition-colors shadow-xs cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          Novo Militar
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome completo, nome de guerra ou posto..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/40"
          />
        </div>

        <select
          value={rankFilter}
          onChange={(e) => setRankFilter(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
        >
          <option value="">Todos os Postos/Grad.</option>
          {RANKS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
        >
          <option value="">Todas as Seções / Escalas</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
        >
          <option value="">Todos os Status</option>
          {Object.entries(STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="px-4 py-3">Posto/Grad</th>
                <th className="px-4 py-3">Nome Completo (Negrito SISBOL)</th>
                <th className="px-4 py-3">Nome de Guerra</th>
                <th className="px-4 py-3">Seções / Escalas</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    Carregando efetivo...
                  </td>
                </tr>
              ) : militaries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                    Nenhum militar encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                militaries.map((m) => {
                  const indices = new Set(parseBoldIndices(m.boldIndices));
                  const words = m.fullName.split(/\s+/);
                  const st = STATUS_META[m.status] || STATUS_META.ATIVO;

                  return (
                    <tr
                      key={m.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors"
                    >
                      <td className="px-4 py-3 font-bold text-olive-800 dark:text-olive-300 whitespace-nowrap">
                        {m.rank}
                      </td>
                      <td className="px-4 py-3 text-zinc-800 dark:text-zinc-200">
                        {words.map((w, i) => (
                          <span
                            key={i}
                            className={
                              indices.has(i)
                                ? "font-extrabold text-zinc-950 dark:text-white underline decoration-olive-500/60 underline-offset-2"
                                : ""
                            }
                          >
                            {w}{" "}
                          </span>
                        ))}
                      </td>
                      <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {m.warName}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {m.sections.map(({ section }) => (
                            <span
                              key={section.id}
                              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                            >
                              {section.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.color}`}
                          title={m.statusNotes || undefined}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-olive-700 cursor-pointer"
                            title="Editar"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {editing ? "Editar Militar" : "Cadastrar Novo Militar"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Posto / Graduação *
                  </label>
                  <select
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {RANKS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Nome de Guerra (para tabelas do ADT) *
                  </label>
                  <input
                    type="text"
                    required
                    value={warName}
                    onChange={(e) => setWarName(e.target.value.toUpperCase())}
                    placeholder="Ex: LOPES ou J. PEDRO"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm uppercase text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value.toUpperCase())}
                  placeholder="Ex: JOÃO VICTOR LOPES DA SILVA"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm uppercase text-zinc-900 dark:text-zinc-100"
                />
              </div>

              {/* Interactive Bold Selector for SISBOL */}
              {nameWords.length > 0 && (
                <div className="rounded-xl border border-olive-200 dark:border-olive-800/70 bg-olive-50/50 dark:bg-olive-950/30 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-olive-900 dark:text-olive-200">
                    Clique nas palavras do Nome de Guerra para destacar em{" "}
                    <span className="font-extrabold underline">negrito</span> no SISBOL:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {nameWords.map((word, idx) => {
                      const active = boldIndices.includes(idx);
                      return (
                        <button
                          key={`${word}-${idx}`}
                          type="button"
                          onClick={() => toggleBoldWord(idx)}
                          className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer border ${
                            active
                              ? "bg-olive-700 text-white font-extrabold border-olive-700 shadow-xs"
                              : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-olive-400"
                          }`}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 pt-1">
                    Prévia SISBOL:{" "}
                    <span className="text-zinc-900 dark:text-zinc-100">
                      {rank}{" "}
                      {nameWords.map((w, i) =>
                        boldIndices.includes(i) ? (
                          <strong key={i}>{w} </strong>
                        ) : (
                          <span key={i}>{w} </span>
                        )
                      )}
                    </span>
                  </p>
                </div>
              )}

              {/* Multi-select Sections */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Seções / Escalas pertencentes (pode selecionar várias)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {sections.map((s) => {
                    const checked = selectedSectionIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSection(s.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? "border-olive-600 bg-olive-50 dark:bg-olive-950/50 text-olive-900 dark:text-olive-200"
                            : "border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            checked
                              ? "bg-olive-700 border-olive-700 text-white"
                              : "border-zinc-300 dark:border-zinc-600"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Situação / Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {Object.entries(STATUS_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Observação de Status (opcional)
                  </label>
                  <input
                    type="text"
                    value={statusNotes}
                    onChange={(e) => setStatusNotes(e.target.value)}
                    placeholder="Ex: Férias até 15/01"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Regras de Escala: Setor, Exceção Fim de Semana & Prioridade */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Regras de Escala, Setor e Prioridades
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Setor de Trabalho (máx. 1 por dia)
                    </label>
                    <input
                      type="text"
                      value={workSector}
                      onChange={(e) => setWorkSector(e.target.value)}
                      placeholder="Ex: ALMOXARIFADO, FARMÁCIA, TI"
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={weekendOnly}
                      onChange={(e) => setWeekendOnly(e.target.checked)}
                      className="accent-olive-700"
                    />
                    Somente Finais de Semana / Feriados
                  </label>
                </div>

                {dutyRoles.length > 0 && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Postos de Prioridade (aparece no topo ao escalar)
                      </label>
                      <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5 p-1">
                        {dutyRoles.map((dr) => {
                          const active = priorityRoleIds.includes(dr.id);
                          return (
                            <button
                              key={dr.id}
                              type="button"
                              onClick={() => togglePriorityRole(dr.id)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? "bg-olive-700 text-white border-olive-700"
                                  : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-olive-500"
                              }`}
                            >
                              {dr.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-zinc-200/70 dark:border-zinc-800">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                          Inspetor de Comportamento — Posto Exclusivo (só concorre aos selecionados)
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-zinc-500">Próx. serviços:</span>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={restrictedDutiesLeft}
                            onChange={(e) => setRestrictedDutiesLeft(e.target.value)}
                            placeholder="Fixo"
                            className="w-16 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      </div>
                      <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5 p-1">
                        {dutyRoles.map((dr) => {
                          const active = restrictedRoleIds.includes(dr.id);
                          return (
                            <button
                              key={dr.id}
                              type="button"
                              onClick={() => toggleRestrictedRole(dr.id)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? "bg-amber-600 text-white border-amber-600"
                                  : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-amber-500"
                              }`}
                            >
                              {dr.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-60 text-white px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {saving ? "Salvando..." : editing ? "Salvar Alterações" : "Cadastrar Militar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
