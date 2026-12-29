"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Edit2,
  FolderPlus,
  ListChecks,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { BLOCK_LABELS, RANKS } from "@/lib/formatters";

interface Section {
  id: string;
  code: string;
  name: string;
  color: string;
  description: string | null;
  maxOnDutyPerDay?: number | null;
  _count?: { militaries: number; dutyRoles: number };
}

interface DutyRole {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  sectionId: string | null;
  section: Section | null;
  block: string;
  weekendBlock: string | null;
  displayLayout: string;
  maxSlots: number;
  sortOrder: number;
  weekendSortOrder: number | null;
  weekdayOnly: boolean;
  defaultFixedText: string | null;
  allowedRanks?: string;
  isGuardMaintenanceEligible: boolean;
  active: boolean;
}

const LAYOUT_LABELS: Record<string, string> = {
  SINGLE: "Linha Única (1 vaga / texto)",
  THREE_COL: "3 Colunas (1º / 2º / 3º Horário)",
  INLINE_LIST: "Lista na Linha (separado por -)",
};

export default function FuncoesPage() {
  const [roles, setRoles] = useState<DutyRole[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);

  // Role modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<DutyRole | null>(null);
  const [rName, setRName] = useState("");
  const [rSectionId, setRSectionId] = useState("");
  const [rBlock, setRBlock] = useState("PARADA_DIARIA");
  const [rWeekendBlock, setRWeekendBlock] = useState("");
  const [rLayout, setRLayout] = useState("SINGLE");
  const [rMaxSlots, setRMaxSlots] = useState(1);
  const [rSortOrder, setRSortOrder] = useState(10);
  const [rWeekdayOnly, setRWeekdayOnly] = useState(false);
  const [rDefaultFixed, setRDefaultFixed] = useState("");
  const [rAllowedRanks, setRAllowedRanks] = useState<string[]>([]);
  const [rGuardMaint, setRGuardMaint] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [roleError, setRoleError] = useState("");

  // Section modal
  const [secModalOpen, setSecModalOpen] = useState(false);
  const [editingSec, setEditingSec] = useState<Section | null>(null);
  const [sName, setSName] = useState("");
  const [sColor, setSColor] = useState("#435629");
  const [sDesc, setSDesc] = useState("");
  const [sMaxPerDay, setSMaxPerDay] = useState("");
  const [savingSec, setSavingSec] = useState(false);
  const [secError, setSecError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    const [rRes, sRes] = await Promise.all([
      fetch("/api/roles"),
      fetch("/api/sections"),
    ]);
    if (rRes.ok) {
      const j = await rRes.json();
      setRoles(j.roles || []);
    }
    if (sRes.ok) {
      const j = await sRes.json();
      setSections(j.sections || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewRole() {
    setEditingRole(null);
    setRName("");
    setRSectionId("");
    setRBlock("PARADA_DIARIA");
    setRWeekendBlock("");
    setRLayout("SINGLE");
    setRMaxSlots(1);
    setRSortOrder(roles.length + 1);
    setRWeekdayOnly(false);
    setRDefaultFixed("");
    setRAllowedRanks([]);
    setRGuardMaint(false);
    setRoleError("");
    setRoleModalOpen(true);
  }

  function openEditRole(role: DutyRole) {
    setEditingRole(role);
    setRName(role.name);
    setRSectionId(role.sectionId || "");
    setRBlock(role.block);
    setRWeekendBlock(role.weekendBlock || "");
    setRLayout(role.displayLayout);
    setRMaxSlots(role.maxSlots);
    setRSortOrder(role.sortOrder);
    setRWeekdayOnly(role.weekdayOnly);
    setRDefaultFixed(role.defaultFixedText || "");
    try {
      const parsed = JSON.parse(role.allowedRanks || "[]");
      setRAllowedRanks(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      setRAllowedRanks([]);
    }
    setRGuardMaint(role.isGuardMaintenanceEligible);
    setRoleError("");
    setRoleModalOpen(true);
  }

  async function handleSaveRole(e: React.FormEvent) {
    e.preventDefault();
    setSavingRole(true);
    setRoleError("");
    try {
      const url = editingRole ? `/api/roles/${editingRole.id}` : "/api/roles";
      const method = editingRole ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: rName,
          sectionId: rSectionId || null,
          block: rBlock,
          weekendBlock: rWeekendBlock || null,
          displayLayout: rLayout,
          maxSlots: rMaxSlots,
          sortOrder: rSortOrder,
          weekdayOnly: rWeekdayOnly,
          defaultFixedText: rDefaultFixed || null,
          allowedRanks: rAllowedRanks,
          isGuardMaintenanceEligible: rGuardMaint,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setRoleError(j.error || "Erro ao salvar função.");
        return;
      }
      setRoleModalOpen(false);
      await loadData();
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(role: DutyRole) {
    if (!confirm(`Excluir a função "${role.name}"?`)) return;
    const res = await fetch(`/api/roles/${role.id}`, { method: "DELETE" });
    if (res.ok) {
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
    }
  }

  function openNewSection() {
    setEditingSec(null);
    setSName("");
    setSColor("#435629");
    setSDesc("");
    setSMaxPerDay("");
    setSecError("");
    setSecModalOpen(true);
  }

  function openEditSection(sec: Section) {
    setEditingSec(sec);
    setSName(sec.name);
    setSColor(sec.color);
    setSDesc(sec.description || "");
    setSMaxPerDay(
      sec.maxOnDutyPerDay !== null && sec.maxOnDutyPerDay !== undefined
        ? String(sec.maxOnDutyPerDay)
        : ""
    );
    setSecError("");
    setSecModalOpen(true);
  }

  async function handleSaveSection(e: React.FormEvent) {
    e.preventDefault();
    setSavingSec(true);
    setSecError("");
    try {
      const url = editingSec ? `/api/sections/${editingSec.id}` : "/api/sections";
      const method = editingSec ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sName,
          color: sColor,
          description: sDesc,
          maxOnDutyPerDay: sMaxPerDay === "" ? null : Number(sMaxPerDay),
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setSecError(j.error || "Erro ao salvar seção.");
        return;
      }
      setSecModalOpen(false);
      setSName("");
      setSDesc("");
      setSMaxPerDay("");
      await loadData();
    } finally {
      setSavingSec(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Funções, Postos e Seções
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Configure os postos de serviço exibidos no Aditamento (ADT) e as seções/setores do efetivo
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewSection}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3.5 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
            Nova Seção
          </button>
          <button
            type="button"
            onClick={openNewRole}
            className="inline-flex items-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2.5 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nova Função / Posto
          </button>
        </div>
      </div>

      {/* Sections Grid */}
      <div className="rounded-2xl fluent-card p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Seções / Escalas Cadastradas ({sections.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sections.map((s) => (
            <div
              key={s.id}
              onClick={() => openEditSection(s)}
              className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 hover:border-olive-500 p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {s.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {s._count?.militaries ?? 0} mil. • {s._count?.dutyRoles ?? 0} posto(s)
                    {s.maxOnDutyPerDay ? ` • Máx ${s.maxOnDutyPerDay}/dia` : ""}
                  </p>
                </div>
              </div>
              <Edit2 className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* Duty Roles Table */}
      <div className="rounded-2xl fluent-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-olive-700 dark:text-olive-400" />
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Postos de Serviço ({roles.length})
          </h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-6 w-6 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ordem</th>
                  <th className="px-4 py-3 font-semibold">Posto / Função</th>
                  <th className="px-4 py-3 font-semibold">Bloco ADT</th>
                  <th className="px-4 py-3 font-semibold">Seção</th>
                  <th className="px-4 py-3 font-semibold">Vagas / Layout</th>
                  <th className="px-4 py-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {roles.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-zinc-500">{r.sortOrder}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100 uppercase">
                        {r.name}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-0.5">
                        {r.isGuardMaintenanceEligible && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-olive-700/10 text-olive-800 dark:text-olive-300 font-semibold">
                            Manutenção 06h
                          </span>
                        )}
                        {r.weekdayOnly && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium">
                            Dias úteis
                          </span>
                        )}
                        {r.defaultFixedText && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-medium">
                            Padrão: {r.defaultFixedText}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-zinc-700 dark:text-zinc-300">
                      {BLOCK_LABELS[r.block] || r.block}
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      {r.section ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: r.section.color }}
                          />
                          {r.section.name}
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-zinc-600 dark:text-zinc-400">
                      {r.maxSlots} vaga(s) • {r.displayLayout}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditRole(r)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-olive-700 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(r)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ROLE MODAL */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {editingRole ? "Editar Função / Posto" : "Nova Função / Posto de Serviço"}
              </h3>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="p-5 space-y-4">
              {roleError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {roleError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nome do Posto / Função
                </label>
                <input
                  type="text"
                  required
                  value={rName}
                  onChange={(e) => setRName(e.target.value)}
                  placeholder="Ex: SENTINELA À GUARDA LESTE"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Bloco no ADT
                  </label>
                  <select
                    value={rBlock}
                    onChange={(e) => setRBlock(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    {Object.entries(BLOCK_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Seção Vinculada
                  </label>
                  <select
                    value={rSectionId}
                    onChange={(e) => setRSectionId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">Sem seção específica</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Layout
                  </label>
                  <select
                    value={rLayout}
                    onChange={(e) => setRLayout(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  >
                    {Object.entries(LAYOUT_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Qtd. Vagas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={rMaxSlots}
                    onChange={(e) => setRMaxSlots(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Ordem
                  </label>
                  <input
                    type="number"
                    value={rSortOrder}
                    onChange={(e) => setRSortOrder(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Texto Fixo Padrão (opcional)
                </label>
                <input
                  type="text"
                  value={rDefaultFixed}
                  onChange={(e) => setRDefaultFixed(e.target.value)}
                  placeholder="Ex: A CARGO DA 1ª SEÇÃO"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Postos / Graduações Permitidos neste Serviço (vazio = padrão automático)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {RANKS.map((rk) => {
                    const active = rAllowedRanks.includes(rk);
                    return (
                      <button
                        key={rk}
                        type="button"
                        onClick={() =>
                          setRAllowedRanks((prev) =>
                            prev.includes(rk) ? prev.filter((x) => x !== rk) : [...prev, rk]
                          )
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                          active
                            ? "bg-olive-700 text-white border-olive-700"
                            : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700"
                        }`}
                      >
                        {rk}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rGuardMaint}
                    onChange={(e) => setRGuardMaint(e.target.checked)}
                    className="accent-olive-700"
                  />
                  Puxar SD EV deste posto automaticamente para a Manutenção 06:00h (3ª Parte)
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rWeekdayOnly}
                    onChange={(e) => setRWeekdayOnly(e.target.checked)}
                    className="accent-olive-700"
                  />
                  Apenas dias úteis (ocultar em fins de semana/feriados se vazio)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savingRole ? "Salvando..." : "Salvar Função"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION MODAL */}
      {secModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {editingSec ? "Editar Seção / Regra de Efetivo" : "Nova Seção / Escala"}
              </h3>
              <button
                type="button"
                onClick={() => setSecModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="p-5 space-y-4">
              {secError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {secError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nome da Seção
                </label>
                <input
                  type="text"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  placeholder="Ex: FUSEX, Clínicas, Guarda, Motoristas..."
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Máx. de Serviço / Dia
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={sMaxPerDay}
                    onChange={(e) => setSMaxPerDay(e.target.value)}
                    placeholder="Sem limite (ex: 1 ou 2)"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Cor Identificadora
                  </label>
                  <input
                    type="color"
                    value={sColor}
                    onChange={(e) => setSColor(e.target.value)}
                    className="h-9 w-16 rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Descrição (opcional)
                </label>
                <input
                  type="text"
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  placeholder="Ex: Máximo 2 SD EV do FUSEX de serviço no mesmo dia"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSecModalOpen(false)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSec}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savingSec ? "Salvando..." : editingSec ? "Salvar Regra" : "Criar Seção"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
