"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  ClipboardCopy,
  FileText,
  ListChecks,
  Users,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { formatBRDate } from "@/lib/dates";
import { STATUS_META } from "@/lib/formatters";

interface DashboardData {
  today: string;
  stats: {
    totalMilitaries: number;
    activeMilitaries: number;
    unavailableCount: number;
    totalRoles: number;
    todayAssignments: number;
    draftAssignments: number;
  };
  unavailableMilitaries: {
    id: string;
    rank: string;
    warName: string;
    status: string;
    statusNotes: string | null;
  }[];
  recentAditamentos: {
    id: string;
    number: string;
    biNumber: string;
    startDate: string;
    endDate: string;
    status: string;
  }[];
}

export default function PainelHomePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { stats } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Painel Operacional
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Resumo em tempo real do efetivo, escalas sincronizadas e documentos — {formatBRDate(data.today)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/painel/escala"
            className="inline-flex items-center gap-2 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-4 py-2.5 text-xs font-semibold transition-colors shadow-xs"
          >
            <CalendarDays className="h-4 w-4" />
            Abrir Escala Mensal
          </Link>
          <Link
            href="/painel/sisbol"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 px-4 py-2.5 text-xs font-semibold transition-colors"
          >
            <ClipboardCopy className="h-4 w-4" />
            Gerar Nota SISBOL
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Efetivo Pronto
            </span>
            <Users className="h-4 w-4 text-olive-600 dark:text-olive-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-2">
            {stats.activeMilitaries}{" "}
            <span className="text-sm font-normal text-zinc-400">/ {stats.totalMilitaries}</span>
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            {stats.unavailableCount} indisponível(is) no momento
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Escalados Hoje
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-2">
            {stats.todayAssignments}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            Alocações sincronizadas para {formatBRDate(data.today)}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Postos / Funções Ativas
            </span>
            <ListChecks className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-2">
            {stats.totalRoles}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            Parada Diária, Guarda HMASP e Apoio
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Itens em Pré-Escala
            </span>
            <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-2">
            {stats.draftAssignments}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            Aguardando efetivação definitiva
          </p>
        </div>
      </div>

      {/* Two columns: Unavailable Alerts + Recent Aditamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Unavailable Military Alerts */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Militares Indisponíveis / Restrições
              </h2>
            </div>
            <Link
              href="/painel/militares"
              className="text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline inline-flex items-center gap-1"
            >
              Ver efetivo <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {data.unavailableMilitaries.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">
              Todo o efetivo cadastrado está com status Ativo / Pronto.
            </p>
          ) : (
            <div className="space-y-2">
              {data.unavailableMilitaries.map((m) => {
                const meta = STATUS_META[m.status] || STATUS_META.ATIVO;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {m.rank} {m.warName}
                      </p>
                      {m.statusNotes && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {m.statusNotes}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.color}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Aditamentos */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-olive-600 dark:text-olive-400" />
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Aditamentos Recentes (ADT)
              </h2>
            </div>
            <Link
              href="/painel/aditamentos"
              className="text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline inline-flex items-center gap-1"
            >
              Gerenciar <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {data.recentAditamentos.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">Nenhum aditamento cadastrado.</p>
          ) : (
            <div className="space-y-2">
              {data.recentAditamentos.map((a) => (
                <Link
                  key={a.id}
                  href={`/painel/aditamentos/${a.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 hover:border-olive-400 dark:hover:border-olive-700 p-3 transition-colors"
                >
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      ADT Nr {a.number} ao BI Nr {a.biNumber}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Período: {formatBRDate(a.startDate)}
                      {a.endDate !== a.startDate ? ` a ${formatBRDate(a.endDate)}` : ""}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      a.status === "PUBLICADO"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {a.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
