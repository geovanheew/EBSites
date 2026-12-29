"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Plus,
  Save,
  Shield,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { ROLE_LABELS, type SessionUser } from "@/lib/roles";

interface ConfigData {
  orgLine1: string;
  orgLine2: string;
  orgLine3: string;
  orgLine4: string;
  city: string;
  defaultPreamble: string;
  commanderName: string;
  commanderRank: string;
  commanderRole: string;
  biAnchorNumber: number;
  biAnchorDate: string;
  adtSuffix: string;
}

interface UserRow {
  id: string;
  username: string;
  name: string;
  role: "ADMIN" | "CONTINGENTE" | "PESSOAL";
  active: boolean;
}

export default function ConfiguracoesPage() {
  const [me, setMe] = useState<SessionUser | null>(null);
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState("");

  // New user modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [uUsername, setUUsername] = useState("");
  const [uName, setUName] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uRole, setURole] = useState<"ADMIN" | "CONTINGENTE" | "PESSOAL">("CONTINGENTE");
  const [savingUser, setSavingUser] = useState(false);
  const [userError, setUserError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [meRes, cfgRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/config"),
    ]);

    let currentUser: SessionUser | null = null;
    if (meRes.ok) {
      const j = await meRes.json();
      currentUser = j.user;
      setMe(j.user);
    }
    if (cfgRes.ok) {
      const j = await cfgRes.json();
      setConfig(j.config);
    }
    if (currentUser?.role === "ADMIN") {
      const uRes = await fetch("/api/users");
      if (uRes.ok) {
        const j = await uRes.json();
        setUsers(j.users || []);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    setConfigSavedMsg("");
    try {
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.ok) {
        setConfigSavedMsg("Cabeçalho e assinatura salvos com sucesso!");
        setTimeout(() => setConfigSavedMsg(""), 4000);
      }
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    setUserError("");
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: uUsername,
          name: uName,
          password: uPassword,
          role: uRole,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setUserError(j.error || "Erro ao criar conta.");
        return;
      }
      setUserModalOpen(false);
      setUUsername("");
      setUName("");
      setUPassword("");
      await loadAll();
    } finally {
      setSavingUser(false);
    }
  }

  async function toggleUserActive(u: UserRow) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, active: !u.active } : item))
      );
    }
  }

  async function handleDeleteUser(u: UserRow) {
    if (!confirm(`Excluir a conta "${u.username}" (${u.name})?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (res.ok) {
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
    }
  }

  if (loading || !config) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-7 w-7 border-2 border-olive-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          Contas e Cabeçalho Institucional
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Configure o cabeçalho/assinatura padrão dos Aditamentos (ADT) e gerencie operadores
        </p>
      </div>

      {/* Institutional Header & Signature Config */}
      <form
        onSubmit={handleSaveConfig}
        className="rounded-2xl fluent-card p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-olive-700 dark:text-olive-400" />
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Cabeçalho e Assinatura Padrão do Aditamento (ADT)
            </h2>
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {savingConfig ? "Salvando..." : "Salvar Padrão"}
          </button>
        </div>

        {configSavedMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            {configSavedMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Linha 1 (Força)
            </label>
            <input
              type="text"
              value={config.orgLine1}
              onChange={(e) => setConfig({ ...config, orgLine1: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Linha 2 (Comando / RM)
            </label>
            <input
              type="text"
              value={config.orgLine2}
              onChange={(e) => setConfig({ ...config, orgLine2: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Linha 3 (OM)
            </label>
            <input
              type="text"
              value={config.orgLine3}
              onChange={(e) => setConfig({ ...config, orgLine3: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Linha 4 (Subtítulo Histórico)
            </label>
            <input
              type="text"
              value={config.orgLine4}
              onChange={(e) => setConfig({ ...config, orgLine4: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Cidade (Local e Data)
            </label>
            <input
              type="text"
              value={config.city}
              onChange={(e) => setConfig({ ...config, city: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Preâmbulo Padrão
            </label>
            <input
              type="text"
              value={config.defaultPreamble}
              onChange={(e) => setConfig({ ...config, defaultPreamble: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Nome do Comandante (Assinatura)
            </label>
            <input
              type="text"
              value={config.commanderName}
              onChange={(e) => setConfig({ ...config, commanderName: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Posto / Arma
            </label>
            <input
              type="text"
              value={config.commanderRank}
              onChange={(e) => setConfig({ ...config, commanderRank: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Função na Assinatura
            </label>
            <input
              type="text"
              value={config.commanderRole}
              onChange={(e) => setConfig({ ...config, commanderRole: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Numeração Semiautomática do Boletim Interno (BI)
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Define o BI de referência para incrementar automaticamente +1 por dia útil ao criar novos Aditamentos (sempre editável manualmente).
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Número do BI Base
              </label>
              <input
                type="number"
                min={1}
                value={config.biAnchorNumber ?? 235}
                onChange={(e) =>
                  setConfig({ ...config, biAnchorNumber: Number(e.target.value) || 1 })
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Data do BI Base
              </label>
              <input
                type="date"
                value={config.biAnchorDate || "2026-12-28"}
                onChange={(e) => setConfig({ ...config, biAnchorDate: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Sufixo do Aditamento
              </label>
              <input
                type="text"
                value={config.adtSuffix || "CONTG"}
                onChange={(e) => setConfig({ ...config, adtSuffix: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Operator Accounts (ADMIN only) */}
      {me?.role === "ADMIN" && (
        <div className="rounded-2xl fluent-card overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-olive-700 dark:text-olive-400" />
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Contas de Operadores (RBAC)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setUserError("");
                setUserModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-olive-700 hover:bg-olive-800 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Novo Operador
            </button>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {users.map((u) => (
              <div
                key={u.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-olive-700/10 dark:bg-olive-500/15 text-olive-700 dark:text-olive-400 flex items-center justify-center shrink-0">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {u.name}{" "}
                      <span className="font-mono font-normal text-zinc-500">
                        (@{u.username})
                      </span>
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {ROLE_LABELS[u.role]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={u.id === me.id}
                    onClick={() => toggleUserActive(u)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                      u.active
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {u.active ? "Ativo" : "Inativo"}
                  </button>
                  {u.id !== me.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NEW USER MODAL */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl fluent-card overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Nova Conta de Operador
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-4">
              {userError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {userError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nome Completo / Posto
                </label>
                <input
                  type="text"
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Ex: 3º SGT Silva"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Login (Usuário)
                  </label>
                  <input
                    type="text"
                    required
                    value={uUsername}
                    onChange={(e) => setUUsername(e.target.value)}
                    placeholder="silva"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Senha Inicial
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nível de Permissão (RBAC)
                </label>
                <select
                  value={uRole}
                  onChange={(e) =>
                    setURole(e.target.value as "ADMIN" | "CONTINGENTE" | "PESSOAL")
                  }
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="CONTINGENTE">Operador do Contingente (Escalas e ADT)</option>
                  <option value="PESSOAL">Operador da Seção de Pessoal (BI e SISBOL)</option>
                  <option value="ADMIN">Operador Técnico (Acesso Total)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savingUser ? "Criando..." : "Criar Conta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
