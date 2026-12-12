import Link from "next/link";
import { cn } from "@/lib/utils";
import { agruparPorDia, type ResumoDia } from "@/lib/calendario";
import { gradeDoMes, mesParam, type DiaGrade } from "@/lib/datas";
import { formatarMoeda, nomeMes, pluralBoletos } from "@/lib/formatadores";
import type { Boleto } from "@/types/boleto";

const INICIAIS = ["D", "S", "T", "Q", "Q", "S", "S"];

interface Props {
  ano: number;
  boletos: Boleto[];
  hoje: string;
}

function classeDia(
  dia: DiaGrade,
  resumo: ResumoDia | undefined,
  hoje: string
): string {
  const base =
    "flex h-7 items-center justify-center rounded text-[11px] font-medium transition";
  const anel =
    dia.iso === hoje ? " ring-2 ring-emerald-600 ring-offset-1" : "";

  if (!resumo || resumo.qtd === 0) {
    return `${base} text-slate-600 hover:bg-slate-100${anel}`;
  }
  if (resumo.qtdPendentes > 0 && dia.iso < hoje) {
    return `${base} bg-red-500 text-white hover:bg-red-600${anel}`;
  }
  if (resumo.qtdPendentes > 0 && dia.fimDeSemana) {
    return `${base} bg-amber-400 text-white hover:bg-amber-500${anel}`;
  }
  if (resumo.qtdPendentes > 0) {
    return `${base} bg-sky-500 text-white hover:bg-sky-600${anel}`;
  }
  return `${base} bg-emerald-500 text-white hover:bg-emerald-600${anel}`;
}

export default function CalendarioAnual({ ano, boletos, hoje }: Props) {
  const porDia = agruparPorDia(boletos);

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 12 }, (_, mes) => {
          const grade = gradeDoMes(ano, mes);
          const prefixo = mesParam(ano, mes);
          const doMes = boletos.filter((b) =>
            b.data_pagamento_prevista.startsWith(prefixo)
          );
          const total =
            Math.round(doMes.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

          return (
            <section
              key={mes}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <Link
                href={`/?mes=${prefixo}`}
                className="mb-3 flex items-baseline justify-between gap-2 hover:text-emerald-700"
              >
                <h3 className="font-semibold text-slate-900">{nomeMes(mes)}</h3>
                <span className="text-xs text-slate-500">
                  {doMes.length > 0
                    ? `${pluralBoletos(doMes.length)} · ${formatarMoeda(total)}`
                    : "Sem boletos"}
                </span>
              </Link>

              <div className="grid grid-cols-7 gap-1">
                {INICIAIS.map((inicial, i) => (
                  <span
                    key={i}
                    className={cn(
                      "text-center text-[10px] font-semibold",
                      i === 0 || i === 6 ? "text-amber-700" : "text-slate-400"
                    )}
                  >
                    {inicial}
                  </span>
                ))}

                {grade.map((dia) => {
                  if (!dia.doMesAtual) return <span key={dia.iso} />;
                  const resumo = porDia[dia.iso];
                  return (
                    <Link
                      key={dia.iso}
                      href={`/?mes=${prefixo}&dia=${dia.iso}`}
                      className={classeDia(dia, resumo, hoje)}
                      title={
                        resumo
                          ? `${pluralBoletos(resumo.qtd)} · ${formatarMoeda(resumo.total)}`
                          : undefined
                      }
                    >
                      {dia.dia}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        <Legenda cor="bg-sky-500" texto="Pendente" />
        <Legenda cor="bg-amber-400" texto="Pendente em fim de semana" />
        <Legenda cor="bg-red-500" texto="Vencido" />
        <Legenda cor="bg-emerald-500" texto="Tudo pago" />
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded ring-2 ring-emerald-600" /> Hoje
        </span>
      </div>
    </div>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded ${cor}`} />
      {texto}
    </span>
  );
}
