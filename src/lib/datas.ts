import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { Boleto, SituacaoBoleto } from "@/types/boleto";

export const FUSO = "America/Sao_Paulo";

/** "Hoje" no fuso de São Paulo, no formato YYYY-MM-DD. */
export function hojeISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(
    new Date()
  );
}

export function paraISO(data: Date): string {
  return format(data, "yyyy-MM-dd");
}

export function deISO(iso: string): Date {
  return parseISO(iso);
}

/** Sábado (6) ou domingo (0). */
export function ehFimDeSemana(iso: string): boolean {
  const dia = getDay(parseISO(iso));
  return dia === 0 || dia === 6;
}

/** Próximo dia útil estritamente depois da data (sábado/domingo -> segunda). */
export function proximoDiaUtil(iso: string): string {
  let data = addDays(parseISO(iso), 1);
  while (getDay(data) === 0 || getDay(data) === 6) {
    data = addDays(data, 1);
  }
  return paraISO(data);
}

/** Situação para o visual: pago, atrasado, hoje ou futuro. */
export function situacaoBoleto(
  boleto: Pick<Boleto, "status" | "data_pagamento_prevista">,
  hoje: string = hojeISO()
): SituacaoBoleto {
  if (boleto.status === "pago") return "pago";
  if (boleto.data_pagamento_prevista < hoje) return "atrasado";
  if (boleto.data_pagamento_prevista === hoje) return "hoje";
  return "futuro";
}

export interface DiaGrade {
  iso: string;
  dia: number;
  doMesAtual: boolean;
  fimDeSemana: boolean;
}

/** Grade do mês (semanas completas, começando no domingo). mes: 0 a 11. */
export function gradeDoMes(ano: number, mes: number): DiaGrade[] {
  const base = new Date(ano, mes, 1);
  const inicio = startOfWeek(startOfMonth(base));
  const fim = endOfWeek(endOfMonth(base));

  return eachDayOfInterval({ start: inicio, end: fim }).map((d) => ({
    iso: paraISO(d),
    dia: d.getDate(),
    doMesAtual: d.getMonth() === mes,
    fimDeSemana: getDay(d) === 0 || getDay(d) === 6,
  }));
}

/** Primeiro e último dia do mês em ISO (para filtrar no banco). */
export function limitesDoMes(ano: number, mes: number) {
  const base = new Date(ano, mes, 1);
  return {
    inicio: paraISO(startOfMonth(base)),
    fim: paraISO(endOfMonth(base)),
  };
}
