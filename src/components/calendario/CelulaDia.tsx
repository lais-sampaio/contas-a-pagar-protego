import Link from "next/link";
import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatarMoeda, pluralBoletos } from "@/lib/formatadores";
import type { DiaGrade } from "@/lib/datas";
import type { ResumoDia } from "@/lib/calendario";

interface Props {
  dia: DiaGrade;
  resumo?: ResumoDia;
  hoje: string;
  selecionado: boolean;
}

export default function CelulaDia({ dia, resumo, hoje, selecionado }: Props) {
  const ehHoje = dia.iso === hoje;
  const temBoletos = !!resumo && resumo.qtd > 0;
  const pendentes = resumo?.qtdPendentes ?? 0;

  const atrasado = pendentes > 0 && dia.iso < hoje;
  const alertaNaoUtil = pendentes > 0 && dia.fimDeSemana;
  const tudoPago = temBoletos && pendentes === 0;

  const classeBadge = atrasado
    ? "bg-red-100 text-red-700"
    : alertaNaoUtil
      ? "bg-amber-100 text-amber-800"
      : tudoPago
        ? "bg-emerald-100 text-emerald-700"
        : "bg-slate-200 text-[#1B2B44]";

  const dicas: string[] = [];
  if (dia.feriado) dicas.push(`Feriado: ${dia.feriado}`);
  if (atrasado) dicas.push("Há boletos vencidos neste dia");
  if (alertaNaoUtil) {
    dicas.push(
      dia.feriado
        ? `Feriado (${dia.feriado}): transfira o pagamento para um dia útil`
        : "Fim de semana: transfira o pagamento para um dia útil"
    );
  }

  return (
    <Link
      href={`/?mes=${dia.iso.slice(0, 7)}&dia=${dia.iso}`}
      scroll={false}
      title={dicas.join(" • ") || undefined}
      className={cn(
        "relative flex min-h-[72px] flex-col gap-1 p-1.5 text-left transition hover:brightness-95 sm:min-h-[108px] sm:p-2",
        dia.doMesAtual
          ? dia.fimDeSemana
            ? "bg-slate-50"
            : "bg-white"
          : "bg-slate-50 opacity-60",
        alertaNaoUtil && "bg-amber-50",
        atrasado && "bg-red-50",
        ehHoje && "ring-2 ring-inset ring-[#1B2B44]",
        selecionado && "ring-2 ring-inset ring-sky-600"
      )}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:text-sm",
            ehHoje
              ? "bg-[#1B2B44] text-white"
              : dia.doMesAtual
                ? "text-slate-800"
                : "text-slate-400"
          )}
        >
          {dia.dia}
        </span>

        <div className="flex gap-0.5">
          {alertaNaoUtil && (
            <AlertTriangle
              className="h-4 w-4 text-amber-600"
              aria-label={
                dia.feriado ? `Feriado: ${dia.feriado}` : "Boleto em fim de semana"
              }
            />
          )}
          {atrasado && (
            <AlertCircle
              className="h-4 w-4 text-red-600"
              aria-label="Boleto vencido"
            />
          )}
        </div>
      </div>

      {dia.feriado && (
        <span className="line-clamp-1 rounded bg-amber-100/80 px-1 py-0.5 text-[9px] font-medium text-amber-900 sm:text-[10px]">
          {dia.feriado}
        </span>
      )}

      {temBoletos && resumo && (
        <div className="flex flex-col gap-0.5">
          <span
            className={cn(
              "inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:px-2 sm:text-xs",
              classeBadge
            )}
          >
            {tudoPago && <CheckCircle2 className="h-3 w-3" />}
            <span className="sm:hidden">{resumo.qtd}</span>
            <span className="hidden sm:inline">{pluralBoletos(resumo.qtd)}</span>
          </span>

          <span className="hidden text-xs font-semibold text-slate-800 sm:block">
            {formatarMoeda(resumo.total)}
          </span>

          {atrasado && (
            <span className="hidden text-[10px] font-bold uppercase text-red-600 sm:block">
              Vencido
            </span>
          )}
          {alertaNaoUtil && !atrasado && (
            <span className="hidden text-[10px] font-bold uppercase text-amber-700 sm:block">
              {dia.feriado ? "Feriado" : "Fim de semana"}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
