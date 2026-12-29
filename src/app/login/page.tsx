"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, KeyRound, Lock, Shield, User } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const DEMO_ACCOUNTS = [
  { label: "Operador Técnico (Admin)", user: "admin", pass: "admin123" },
  { label: "Operador do Contingente", user: "contingente", pass: "contg123" },
  { label: "Seção de Pessoal (SISBOL)", user: "pessoal", pass: "pessoal123" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Falha ao autenticar.");
        return;
      }
      router.push("/painel");
      router.refresh();
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-olive-700 dark:hover:text-olive-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Escala Pública
        </Link>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md mx-auto my-8">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-olive-700 text-white flex items-center justify-center mx-auto shadow-xs">
              <Shield className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              Acesso Operacional
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              SisEscala HMASP — Gestão de Escalas, Aditamentos e SISBOL
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Usuário
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite seu usuário"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/40"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Senha
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-olive-600/40"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-olive-700 hover:bg-olive-800 disabled:opacity-60 text-white py-2.5 text-sm font-semibold transition-colors shadow-xs cursor-pointer"
            >
              {loading ? "Entrando..." : "Entrar no Sistema"}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              <KeyRound className="h-3.5 w-3.5" />
              Contas de demonstração (clique para preencher):
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.user}
                  type="button"
                  onClick={() => {
                    setUsername(acc.user);
                    setPassword(acc.pass);
                    setError("");
                  }}
                  className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 hover:border-olive-400 dark:hover:border-olive-700 px-3 py-2 text-left transition-colors cursor-pointer"
                >
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {acc.label}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    {acc.user} / {acc.pass}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
        Hospital Militar de Área de São Paulo • Uso restrito a operadores autorizados
      </p>
    </div>
  );
}
