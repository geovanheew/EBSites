"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ClipboardCopy,
  Copy,
  FileCode2,
  FileText,
  RefreshCw,
} from "lucide-react";
import { getTodayISO } from "@/lib/dates";
import { BLOCK_LABELS } from "@/lib/formatters";

const ALL_BLOCKS = [
  "PARADA_DIARIA",
  "GUARDA_HMASP",
  "NAO_ENTRAM_EM_FORMA",
  "APOIO_EXTRA",
];

function SisbolContent() {
  const searchParams = useSearchParams();
  const today = getTodayISO();

  const [startDate, setStartDate] = useState(searchParams.get("startDate") || today);
  const [endDate, setEndDate] = useState(
    searchParams.get("endDate") || searchParams.get("startDate") || today
  );
  const [title, setTitle] = useState("ESCALA DE SERVIÇO");
  const [selectedBlocks, setSelectedBlocks] = useState<string[]>(ALL_BLOCKS);
  const [includeMaintenance, setIncludeMaintenance] = useState(true);
  const [onlyAssigned, setOnlyAssigned] = useState(true);
  const [includeDrafts, setIncludeDrafts] = useState(true);

  const [html, setHtml] = useState("");
  const [plain, setPlain] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"rich" | "plain">("rich");
  const [copiedMode, setCopiedMode] = useState<"rich" | "plain" | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const generateNote = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      startDate,
      endDate: endDate || startDate,
      title,
      includeMaintenance: String(includeMaintenance),
      onlyAssigned: String(onlyAssigned),
      includeDrafts: String(includeDrafts),
      blocks: selectedBlocks.join(","),
    });

    const res = await fetch(`/api/sisbol?${params.toString()}`);
    if (res.ok) {
      const j = await res.json();
      setHtml(j.html || "");
      setPlain(j.plain || "");
    }
    setLoading(false);
  }, [
    startDate,
    endDate,
    title,
    includeMaintenance,
    onlyAssigned,
    includeDrafts,
    selectedBlocks,
  ]);

  useEffect(() => {
    generateNote();
  }, [generateNote]);

  function toggleBlock(blockKey: string) {
    setSelectedBlocks((prev) =>
      prev.includes(blockKey)
        ? prev.filter((b) => b !== blockKey)
        : [...prev, blockKey]
    );
  }

  async function copyRichText() {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const htmlBlob = new Blob([html], { type: "text/html" });
        const textBlob = new Blob([plain], { type: "text/plain" });
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": htmlBlob,
            "text/plain": textBlob,
          }),
        ]);
      } else if (previewRef.current) {
        const range = document.createRange();
        range.selectNodeContents(previewRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand("copy");
        sel?.removeAllRanges();
      }
      setCopiedMode("rich");
      setTimeout(() => setCopiedMode(null), 3000);
    } catch {
      await navigator.clipboard.writeText(plain);
      setCopiedMode("rich");
      setTimeout(() => setCopiedMode(null), 3000);
    }
  }

  async function copyPlainText() {
    await navigator.clipboard.writeText(plain);
    setCopiedMode("plain");
    setTimeout(() => setCopiedMode(null), 3000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Gerador de Nota para SISBOL
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Selecione a data ou intervalo e copie a nota formatada com nomes de guerra em <strong>negrito</strong> para colar direto no SISBOL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyPlainText}
            disabled={!plain}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3.5 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            {copiedMode === "plain" ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copiedMode === "plain" ? "Texto Puro Copiado!" : "Copiar Texto Puro"}
          </button>

          <button
            type="button"
            onClick={copyRichText}
            disabled={!html}
            className="inline-flex items-center gap-2 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2.5 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            {copiedMode === "rich" ? (
              <Check className="h-4 w-4" />
            ) : (
              <ClipboardCopy className="h-4 w-4" />
            )}
            {copiedMode === "rich"
              ? "Copiado com Negrito!"
              : "Copiar para SISBOL (Ctrl+C)"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-4 rounded-2xl fluent-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Parâmetros da Nota
            </h2>
            <button
              type="button"
              onClick={generateNote}
              className="inline-flex items-center gap-1 text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Atualizar
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Data Inicial
              </label>
              <input
                type="date"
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
                Data Final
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

          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Título da Nota (opcional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: ESCALA DE SERVIÇO"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Blocos incluídos
            </p>
            <div className="space-y-1.5">
              {ALL_BLOCKS.map((bk) => (
                <label
                  key={bk}
                  className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedBlocks.includes(bk)}
                    onChange={() => toggleBlock(bk)}
                    className="accent-olive-700"
                  />
                  <span className="truncate">{BLOCK_LABELS[bk]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMaintenance}
                onChange={(e) => setIncludeMaintenance(e.target.checked)}
                className="accent-olive-700"
              />
              Incluir relação de manutenção (06:00h)
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAssigned}
                onChange={(e) => setOnlyAssigned(e.target.checked)}
                className="accent-olive-700"
              />
              Ocultar postos sem militar escalado
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDrafts}
                onChange={(e) => setIncludeDrafts(e.target.checked)}
                className="accent-olive-700"
              />
              Incluir itens em Pré-Escala
            </label>
          </div>
        </div>

        {/* Preview Column */}
        <div className="lg:col-span-8 rounded-2xl fluent-card overflow-hidden">
          <div className="px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-900/50">
            <div className="inline-flex items-center rounded-lg bg-zinc-200/70 dark:bg-zinc-800 p-0.5">
              <button
                type="button"
                onClick={() => setTab("rich")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  tab === "rich"
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Rich Text (SISBOL)
              </button>
              <button
                type="button"
                onClick={() => setTab("plain")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  tab === "plain"
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Texto Puro
              </button>
            </div>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Pronto para colar no editor do SISBOL
            </span>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="flex justify-center py-16">
                <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : tab === "rich" ? (
              <div
                ref={previewRef}
                className="bg-white text-zinc-900 rounded-xl border border-zinc-200 p-6 text-xs leading-relaxed space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_p]:mb-1.5"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <pre className="bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 rounded-xl border border-zinc-200 dark:border-zinc-800 p-5 text-xs font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed">
                {plain}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SisbolPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SisbolContent />
    </Suspense>
  );
}
