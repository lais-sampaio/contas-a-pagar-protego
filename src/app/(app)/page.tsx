"use client";

import { useActionState } from "react";
import { Loader2, Lock, Mail } from "lucide-react";
import { entrar, type EstadoLogin } from "./actions";

export default function PaginaLogin() {
  const [estado, acao, pendente] = useActionState<EstadoLogin | undefined, FormData>(
    entrar,
    undefined
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
          <img
            src="/logo.jpeg"
            alt="Protego Blindagens"
            className="h-14 w-14 rounded-xl object-cover shadow-sm"
          />
          <h1 className="text-xl font-semibold text-slate-900">PAGAMENTOS PROTEGO</h1>
          <p className="text-sm text-slate-500">Entre para gerenciar seus boletos</p>
        </div>

        <form action={acao} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">E-mail</span>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1B2B44] focus:ring-2 focus:ring-slate-200"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Senha</span>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1B2B44] focus:ring-2 focus:ring-slate-200"
              />
            </div>
          </label>

          {estado?.erro && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {estado.erro}
            </p>
          )}

          <button
            type="submit"
            disabled={pendente}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B2B44] py-2.5 text-sm font-medium text-white transition hover:bg-[#131F33] disabled:opacity-60"
          >
            {pendente && <Loader2 className="h-4 w-4 animate-spin" />}
            Entrar
          </button>
        </form>
      </div>
    </main>
  );
}
