import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import FormBoleto from "@/components/boletos/FormBoleto";

interface Props {
  searchParams: Promise<{ vencimento?: string }>;
}

export default async function PaginaNovoBoleto({ searchParams }: Props) {
  const { vencimento } = await searchParams;
  const vencimentoInicial =
    vencimento && /^\d{4}-\d{2}-\d{2}$/.test(vencimento) ? vencimento : "";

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
      <FormBoleto vencimentoInicial={vencimentoInicial} />
    </div>
  );
}
