import { CheckCircle2, Clock, Receipt } from "lucide-react";
import { formatarMoeda, pluralBoletos } from "@/lib/formatadores";
import { mesParam } from "@/lib/datas";
import type { Boleto } from "@/types/boleto";

interface Props {
  boletos: Boleto[];
  ano: number;
  mes?: number; // sem mês = ano inteiro
}

export default function ResumoDoMes({ boletos, ano, mes }: Props) {
  const prefixo = mes === undefined ? String(ano) : mesParam(ano, mes);
  const periodo = mes === undefined ? "ano" : "mês";

  const doPeriodo = boletos.filter((b) =>
    b.data_pagamento_prevista.startsWith(prefixo)
  );

  const soma = (lista: Boleto[]) =>
    Math.round(lista.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

  const pendentes = doPeriodo.filter((b) => b.status === "pendente");
  const pagos = doPeriodo.filter((b) => b.status === "pago");

  const cartoes = [
    {
      titulo: `Total do ${periodo}`,
      valor: soma(doPeriodo),
      detalhe: pluralBoletos(doPeriodo.length),
      Icone: Receipt,
      cor: "text-slate-700 bg-slate-100",
    },
    {
      titulo: "A pagar",
      valor: soma(pendentes),
      detalhe: pluralBoletos(pendentes.length),
      Icone: Clock,
      cor: "text-amber-700 bg-amber-100",
    },
    {
      titulo: "Pago",
      valor: soma(pagos),
      detalhe: pluralBoletos(pagos.length),
      Icone: CheckCircle2,
      cor: "text-emerald-700 bg-emerald-100",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cartoes.map(({ titulo, valor, detalhe, Icone, cor }) => (
        <div
          key={titulo}
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className={`rounded-lg p-2 ${cor}`}>
            <Icone className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">{titulo}</p>
            <p className="text-lg font-semibold text-slate-900">
              {formatarMoeda(valor)}
            </p>
            <p className="text-xs text-slate-500">{detalhe}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
