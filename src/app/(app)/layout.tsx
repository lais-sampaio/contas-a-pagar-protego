import { Suspense } from "react";
import Link from "next/link";
import { LogOut, Plus, Wallet } from "lucide-react";
import { sair } from "@/app/login/actions";
import BannerResumoDiario from "@/components/resumo/BannerResumoDiario";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-600 p-1.5 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-semibold text-slate-900">PAGAMENTOS PROTEGO</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/boletos/novo"
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Novo boleto
            </Link>
            <form action={sair}>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <Suspense
          fallback={<div className="h-28 animate-pulse rounded-xl bg-slate-200" />}
        >
          <BannerResumoDiario />
        </Suspense>

        {children}
      </main>
    </div>
  );
}
