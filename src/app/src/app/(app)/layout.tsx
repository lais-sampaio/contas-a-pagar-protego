import { LogOut, Wallet } from "lucide-react";
import { sair } from "@/app/login/actions";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-600 p-1.5 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-semibold text-slate-900">Contas a Pagar</span>
          </div>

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
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
