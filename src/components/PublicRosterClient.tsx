"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  LogIn,
  Printer,
  Search,
  Shield,
  UserCheck,
  X,
  LayoutDashboard,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import {
  AditamentoDocument,
  AdtConfig,
  AdtMeta,
} from "./AditamentoDocument";
import type { ConsolidatedDay, ConsolidatedRole } from "@/lib/roster";
import { addDaysISO, formatBRDate, getTodayISO } from "@/lib/dates";

interface PublicRosterPayload {
  date: string;
  day: ConsolidatedDay | null;
  config: AdtConfig | null;
  aditamento: (AdtMeta & { id: string; startDate: string; endDate: string }) | null;
  availableDates: string[];
  searchMatches: {
    date: string;
    roleName: string;
    block: string;
    rank: string;
    warName: string;
    fullName: string;
  }[];
}

interface Props {
  initialDate: string;
  isLoggedIn: boolean;
  userName?: string;
}

function highlightText(text: string, query: string) {
  if (!query || query.trim().length < 2) return text;
  const q = query.trim().toUpperCase();
  const idx = text.toUpperCase().indexOf(q);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-300 dark:bg-amber-500/40 text-zinc-950 dark:text-amber-100 px-1 rounded font-semibold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function BlockCard({
  title,
  subtitle,
  roles,
  accentClass,
  query,
}: {
  title: string;
  subtitle: string;
  roles: ConsolidatedRole[];
  accentClass: string;
  query: string;
}) {
  if (roles.length === 0) return null;

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 shadow-xs overflow-hidden">
      <div className={`px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between ${accentClass}`}>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
            {title}
          </h3>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{subtitle}</p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
          {roles.length} {roles.length === 1 ? "posto" : "postos"}
        </span>
      </div>

      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
        {roles.map((role) => {
          const filled = role.slots.filter((s) => s.displayText);
          const hasMatch =
            query.trim().length >= 2 &&
            filled.some((s) =>
              s.displayText.toUpperCase().includes(query.trim().toUpperCase())
            );

          return (
            <div
              key={role.id}
              className={`px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                hasMatch
                  ? "bg-amber-50/80 dark:bg-amber-950/25"
                  : "hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
              }`}
            >
              <div className="min-w-[220px] sm:max-w-[38%]">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-tight">
                  {role.name}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 sm:justify-end flex-1">
                {filled.length === 0 ? (
                  role.defaultFixedText ? (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {role.defaultFixedText}
                    </span>
                  ) : (
                    <span className="text-xs italic text-zinc-400 dark:text-zinc-600">
                      — Sem militar escalado —
                    </span>
                  )
                ) : (
                  filled.map((slot) => (
                    <span
                      key={slot.slotIndex}
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        slot.customText
                          ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700"
                          : "bg-olive-50 dark:bg-olive-950/60 text-olive-900 dark:text-olive-200 border-olive-200 dark:border-olive-800/70"
                      }`}
                    >
                      {highlightText(slot.displayText, query)}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PublicRosterClient({ initialDate, isLoggedIn, userName }: Props) {
  const [date, setDate] = useState(initialDate);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "adt">("cards");
  const [data, setData] = useState<PublicRosterPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const fetchRoster = useCallback(async (targetDate: string, searchQ: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date: targetDate });
      if (searchQ.trim().length >= 2) params.set("q", searchQ.trim());
      const res = await fetch(`/api/public/roster?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoster(date, debouncedQuery);
  }, [date, debouncedQuery, fetchRoster]);

  const today = getTodayISO();
  const day = data?.day;
  const config = data?.config;
  const adt = data?.aditamento;

  const fallbackConfig: AdtConfig = config || {
    orgLine1: "EXÉRCITO BRASILEIRO",
    orgLine2: "CMSE - 2ª RM",
    orgLine3: "HOSPITAL MILITAR DE ÁREA DE SÃO PAULO",
    orgLine4: "(Hospital Militar de 3ª CL São Paulo / 1890)",
    city: "SÃO PAULO",
    defaultPreamble:
      "PARA CONHECIMENTO DESTE CONTINGENTE E DEVIDA EXECUÇÃO, PUBLICO O SEGUINTE:",
    commanderName: "RAFAEL FIORILLO",
    commanderRank: "Maj Inf",
    commanderRole: "Comandante do Contingente",
  };

  const adtMeta: AdtMeta = adt || {
    number: "PRÉVIA",
    biNumber: "---",
    publicationDate: date,
    part2Instruction: "S/A",
    part3General:
      day && day.maintenanceSdEvs.length > 0
        ? `A) OS MILITARES ABAIXO RELACIONADOS DEVERÃO SE APRESENTAR ÀS 06:00H PARA O PERMANÊNCIA AO ALOJ CB/SD PARA A MANUTENÇÃO NO DIA ${day.shortDate}:\nSD EV: ${day.maintenanceSdEvs
            .map((m) => m.warName)
            .join(" - ")}`
        : "S/A",
    part4Justice: "S/A",
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="no-print sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-olive-700 text-white flex items-center justify-center shadow-xs">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
                SisEscala <span className="text-olive-700 dark:text-olive-400">HMASP</span>
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block">
                Hospital Militar de Área de São Paulo • Consulta Pública de Escalas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isLoggedIn ? (
              <Link
                href="/painel"
                className="inline-flex items-center gap-2 rounded-lg bg-olive-700 hover:bg-olive-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors shadow-xs"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">{userName ? `Painel (${userName.split(" ")[0]})` : "Painel"}</span>
                <span className="sm:hidden">Painel</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Controls Panel */}
        <section className="no-print rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Date Navigator */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDate(addDaysISO(date, -1))}
                className="inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 p-2 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                title="Dia anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="relative">
                <Calendar className="h-4 w-4 text-olive-600 dark:text-olive-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/40"
                />
              </div>

              <button
                type="button"
                onClick={() => setDate(addDaysISO(date, 1))}
                className="inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 p-2 text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                title="Próximo dia"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {date !== today && (
                <button
                  type="button"
                  onClick={() => setDate(today)}
                  className="rounded-lg bg-olive-100 dark:bg-olive-900/50 text-olive-800 dark:text-olive-200 px-3 py-1.5 text-xs font-semibold hover:bg-olive-200 dark:hover:bg-olive-900 transition-colors cursor-pointer"
                >
                  Hoje
                </button>
              )}
            </div>

            {/* Search War Name */}
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar pelo nome de guerra (ex: LOPES, RAMON, ANELLI)..."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-10 pr-9 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-olive-600/40"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* View Toggle */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-700 p-1 bg-zinc-50 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-olive-700 text-white shadow-xs"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Escala
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("adt")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === "adt"
                      ? "bg-olive-700 text-white shadow-xs"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Aditamento
                </button>
              </div>

              {viewMode === "adt" && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Imprimir</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick pills for available dates */}
          {data && data.availableDates.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 border-t border-zinc-100 dark:border-zinc-800">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                Escalas publicadas:
              </span>
              {data.availableDates.slice(-10).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDate(d)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    d === date
                      ? "bg-olive-700 text-white"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-olive-100 dark:hover:bg-olive-900/40"
                  }`}
                >
                  {formatBRDate(d)}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Search Matches Banner */}
        {debouncedQuery.trim().length >= 2 && data && (
          <section className="no-print rounded-2xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  Serviços encontrados para &ldquo;{debouncedQuery.toUpperCase()}&rdquo; ({data.searchMatches.length})
                </h2>
              </div>
            </div>
            {data.searchMatches.length === 0 ? (
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Nenhum serviço publicado encontrado para este militar nos próximos 30 dias.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {data.searchMatches.map((m, idx) => (
                  <button
                    key={`${m.date}-${m.roleName}-${idx}`}
                    type="button"
                    onClick={() => setDate(m.date)}
                    className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      m.date === date
                        ? "border-olive-600 bg-white dark:bg-zinc-900 shadow-xs"
                        : "border-amber-200 dark:border-amber-800/60 bg-white/80 dark:bg-zinc-900/60 hover:bg-white dark:hover:bg-zinc-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-olive-700 dark:text-olive-400">
                        {formatBRDate(m.date)}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                        {m.rank} {m.warName}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                      {m.roleName}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Day Banner */}
        {day && (
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {day.formattedHeader}
                </h2>
                {day.isHoliday && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                    Feriado{day.holidayName ? `: ${day.holidayName}` : ""}
                  </span>
                )}
              </div>
              {adt ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Publicado no <strong>Aditamento Nr {adt.number} ao BI Nr {adt.biNumber}</strong>
                </p>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Escala sincronizada do banco central • {day.totalAssigned} militares alocados
                </p>
              )}
            </div>
          </div>
        )}

        {/* Loading / Content */}
        {loading ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-12 text-center">
            <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-zinc-500">Carregando escala de serviço...</p>
          </div>
        ) : !day || day.totalAssigned === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/50 p-12 text-center space-y-2">
            <Calendar className="h-10 w-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <h3 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
              Nenhuma escala publicada para {formatBRDate(date)}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Use as setas acima ou selecione uma das datas publicadas para consultar a escala de serviço.
            </p>
          </div>
        ) : viewMode === "adt" ? (
          <AditamentoDocument
            config={fallbackConfig}
            meta={adtMeta}
            days={[day]}
            highlightQuery={query}
          />
        ) : (
          <div className="space-y-5">
            <BlockCard
              title="Parada Diária (Presença Obrigatória)"
              subtitle="Militares que entram em forma na Parada Diária"
              roles={day.blocks.PARADA_DIARIA}
              accentClass="bg-olive-50/70 dark:bg-olive-950/40"
              query={query}
            />
            <BlockCard
              title="Guarda HMASP (Presença Obrigatória)"
              subtitle="Comandante, Cabo da Guarda, Bloqueio, Plantão e Sentinelas"
              roles={day.blocks.GUARDA_HMASP}
              accentClass="bg-emerald-50/60 dark:bg-emerald-950/30"
              query={query}
            />
            <BlockCard
              title="Não Entram em Forma na Parada Diária"
              subtitle="Serviços internos, sobreaviso, apoio e saúde"
              roles={day.blocks.NAO_ENTRAM_EM_FORMA}
              accentClass="bg-zinc-50 dark:bg-zinc-800/50"
              query={query}
            />
            {day.blocks.APOIO_EXTRA.length > 0 && (
              <BlockCard
                title="Apoio Complementar"
                subtitle="Apoio ao Estacionamento do Ambulatório e missões extras"
                roles={day.blocks.APOIO_EXTRA}
                accentClass="bg-amber-50/60 dark:bg-amber-950/30"
                query={query}
              />
            )}

            {/* 3ª Parte Manutenção Highlight */}
            {day.maintenanceSdEvs.length > 0 && (
              <div className="rounded-2xl border border-olive-200 dark:border-olive-800/70 bg-olive-50/50 dark:bg-olive-950/30 p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-olive-900 dark:text-olive-300">
                  Apresentação às 06:00h para Manutenção ({day.shortDate})
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  Os seguintes SD EV deverão se apresentar ao Permanência ao Aloj CB/SD:
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {day.maintenanceSdEvs.map((m) => (
                    <span
                      key={m.id}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-zinc-900 border border-olive-200 dark:border-olive-800 text-olive-900 dark:text-olive-200"
                    >
                      SD EV {highlightText(m.warName, query)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-zinc-200 dark:border-zinc-800 py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
        SisEscala HMASP • Exército Brasileiro — CMSE / 2ª RM • Hospital Militar de Área de São Paulo
      </footer>
    </div>
  );
}
