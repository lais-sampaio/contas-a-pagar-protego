import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import FormBoleto from "@/components/boletos/FormBoleto";

export default function PaginaNovoBoleto() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao calendário
      </Link>
      <h1 className="text-xl font-semibold text-slate-900">Novo boleto</h1>
      <FormBoleto />
    </div>
  );
}
