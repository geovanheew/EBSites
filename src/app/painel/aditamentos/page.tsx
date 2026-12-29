"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { computeSuggestedBI, formatBRDate, getTodayISO } from "@/lib/dates";

interface AditamentoRow {
  id: string;
  number: string;
  biNumber: string;
  publicationDate: string;
  startDate: string;
  endDate: string;
  status: string;
  createdBy: { id: string; name: string; username: string } | null;
}

function AditamentosContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<AditamentoRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [biAnchor, setBiAnchor] = useState({ number: 235, date: "2026-12-28", suffix: "CONTG" });
  const [number, setNumber] = useState("");
  const [biNumber, setBiNumber] = useState("");
  const [customHeaderLine, setCustomHeaderLine] = useState("");
  const [publicationDate, setPublicationDate] = useState(getTodayISO());
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState(getTodayISO());
  const [autoMaintenance, setAutoMaintenance] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadList = useCallback(async () => {
    setLoading(true);
    const [adtRes, cfgRes] = await Promise.all([
      fetch("/api/aditamentos"),
      fetch("/api/config"),
    ]);
    if (adtRes.ok) {
      const j = await adtRes.json();
      setItems(j.aditamentos || []);
    }
    if (cfgRes.ok) {
      const cj = await cfgRes.json();
      if (cj.config) {
        setBiAnchor({
          number: cj.config.biAnchorNumber || 235,
          date: cj.config.biAnchorDate || "2026-12-28",
          suffix: cj.config.adtSuffix || "CONTG",
        });
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    const qStart = searchParams.get("startDate");
    const qEnd = searchParams.get("endDate");
    if (qStart) {
      setStartDate(qStart);
      setEndDate(qEnd || qStart);
      setModalOpen(true);
    }
  }, [searchParams]);

  function applySuggestedBI(pubDate: string) {
    const suggested = computeSuggestedBI(pubDate, biAnchor.date, biAnchor.number);
    const yearShort = pubDate.slice(2, 4);
    setBiNumber(String(suggested));
    setNumber(`${suggested}-${yearShort}-${biAnchor.suffix}`);
  }

  function openNewModal() {
    const today = getTodayISO();
    setPublicationDate(today);
    setStartDate(today);
    setEndDate(today);
    applySuggestedBI(today);
    setCustomHeaderLine("");
    setAutoMaintenance(true);
    setError("");
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/aditamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number,
          biNumber,
          customHeaderLine: customHeaderLine.trim() || null,
          publicationDate,
          startDate,
          endDate: endDate || startDate,
          autoMaintenance,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Erro ao criar Aditamento.");
        return;
      }
      setModalOpen(false);
      router.push(`/painel/aditamentos/${j.aditamento.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, num: string) {
    if (!confirm(`Excluir o Aditamento Nr ${num}? Esta ação não pode ser desfeita.`)) {
      return;
    }
    const res = await fetch(`/api/aditamentos/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Aditamentos ao Boletim Interno (ADT)
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Monte, edite, publique e exporte Aditamentos em PDF no padrão oficial do HMASP
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2.5 text-xs font-semibold transition-colors shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Novo Aditamento
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl fluent-card p-10 text-center space-y-3">
          <FileText className="h-10 w-10 text-zinc-400 mx-auto" />
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            Nenhum Aditamento cadastrado
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Crie seu primeiro Aditamento selecionando uma data ou intervalo de dias da escala.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl fluent-card p-5 flex flex-col justify-between gap-4 hover:border-olive-500/60 transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-olive-700/10 dark:bg-olive-500/15 text-olive-700 dark:text-olive-400 flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        ADT Nr {item.number}
                      </h2>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Ao BI Nr {item.biNumber}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      item.status === "PUBLICADO"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {item.status === "PUBLICADO" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {item.status}
                  </span>
                </div>

                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 p-3 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-medium">
                    <Calendar className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                    <span>
                      Escala: {formatBRDate(item.startDate)}
                      {item.endDate !== item.startDate ? ` a ${formatBRDate(item.endDate)}` : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Publicação: {formatBRDate(item.publicationDate)}
                    {item.createdBy ? ` • Por ${item.createdBy.name}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <Link
                  href={`/painel/aditamentos/${item.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white py-2 text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir / Imprimir PDF
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id, item.number)}
                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-800 transition-colors cursor-pointer"
                  aria-label="Excluir aditamento"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Novo Aditamento ao BI (ADT)
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Data de Publicação (calcula BI automaticamente por dia útil)
                </label>
                <input
                  type="date"
                  required
                  value={publicationDate}
                  onChange={(e) => {
                    setPublicationDate(e.target.value);
                    applySuggestedBI(e.target.value);
                  }}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Número do Boletim (BI)
                  </label>
                  <input
                    type="text"
                    required
                    value={biNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBiNumber(val);
                      const yr = publicationDate.slice(2, 4) || "26";
                      setNumber(`${val.trim()}-${yr}-${biAnchor.suffix}`);
                    }}
                    placeholder="Ex: 100"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase font-bold text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Número do ADT (vinculado)
                  </label>
                  <input
                    type="text"
                    required
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="100-26-CONTG"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Linha Personalizada do Cabeçalho (opcional)
                </label>
                <input
                  type="text"
                  value={customHeaderLine}
                  onChange={(e) => setCustomHeaderLine(e.target.value)}
                  placeholder={`ADITAMENTO NR ${number || "..."} AO BI NR ${biNumber || "..."}`}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Escala: Data Inicial
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate < e.target.value) setEndDate(e.target.value);
                    }}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Escala: Data Final
                  </label>
                  <input
                    type="date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoMaintenance}
                  onChange={(e) => setAutoMaintenance(e.target.checked)}
                  className="accent-olive-700"
                />
                Gerar automaticamente a 3ª Parte (Manutenção 06:00h dos SD EV)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {saving ? "Criando..." : "Criar e Abrir Editor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AditamentosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AditamentosContent />
    </Suspense>
  );
}
