import { Suspense } from "react";
import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { sair } from "@/app/login/actions";
import BannerResumoDiario from "@/components/resumo/BannerResumoDiario";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.jpeg"
              alt="Protego Blindagens"
              className="h-9 w-9 rounded-lg object-cover"
            />
            <span className="font-semibold text-slate-900">PAGAMENTOS PROTEGO</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/boletos/novo"
              className="flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#131F33]"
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
