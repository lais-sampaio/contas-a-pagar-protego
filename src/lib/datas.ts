const TZ = "America/Sao_Paulo";

export interface CelulaGrade {
  iso: string;
  dia: number;
  mesAtual: boolean;
  fimDeSemana: boolean;
}

/** Data de hoje no fuso de São Paulo em formato YYYY-MM-DD */
export function hojeISO(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export type DiaGrade = CelulaGrade;

/** Converte YYYY-MM-DD em Date local (meio-dia para evitar deslocamento de fuso) */
export function deISO(iso: string): Date {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(ano, mes - 1, dia, 12, 0, 0);
}

/** Formata um objeto Date como YYYY-MM-DD */
export function paraISO(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Retorna true se YYYY-MM-DD cair em sábado (6) ou domingo (0) */
export function ehFimDeSemana(iso: string): boolean {
  const diaSemana = deISO(iso).getDay();
  return diaSemana === 0 || diaSemana === 6;
}

/** Retorna a próxima segunda-feira (ou próximo dia útil) a partir de YYYY-MM-DD */
export function proximoDiaUtil(iso: string): string {
  const data = deISO(iso);
  const diaSemana = data.getDay();

  if (diaSemana === 6) {
    data.setDate(data.getDate() + 2);
  } else if (diaSemana === 0) {
    data.setDate(data.getDate() + 1);
  }

  return paraISO(data);
}

/** (2026, 11) -> "2026-12" */
export function mesParam(ano: number, mes: number): string {
  return `${ano}-${String(mes + 1).padStart(2, "0")}`;
}

/** Lê "?mes=2026-12". Se vier vazio ou inválido, usa o mês de hoje. */
export function parseMesParam(
  valor: string | undefined,
  hoje: string = hojeISO()
): { ano: number; mes: number } {
  const partes = valor ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(valor) : null;
  if (partes) {
    const ano = Number(partes[1]);
    if (ano >= 2000 && ano <= 2100) {
      return { ano, mes: Number(partes[2]) - 1 };
    }
  }
  return { ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) - 1 };
}

/** Avança ou volta meses (delta pode ser negativo). */
export function deslocarMes(ano: number, mes: number, delta: number) {
  const data = new Date(ano, mes + delta, 1);
  return { ano: data.getFullYear(), mes: data.getMonth() };
}

/** Gera a grade completa de 35 ou 42 dias (Dom a Sáb) para o calendário mensal */
export function gradeDoMes(ano: number, mes: number): CelulaGrade[] {
  const primeiroDia = new Date(ano, mes, 1, 12, 0, 0);
  const inicioSemana = primeiroDia.getDay(); // 0 = Dom, 6 = Sáb

  const dataInicio = new Date(ano, mes, 1 - inicioSemana, 12, 0, 0);
  const ultimoDiaMes = new Date(ano, mes + 1, 0, 12, 0, 0).getDate();
  const totalCelulas = inicioSemana + ultimoDiaMes > 35 ? 42 : 35;

  const grade: CelulaGrade[] = [];
  for (let i = 0; i < totalCelulas; i++) {
    const d = new Date(dataInicio);
    d.setDate(dataInicio.getDate() + i);
    const iso = paraISO(d);
    grade.push({
      iso,
      dia: d.getDate(),
      mesAtual: d.getMonth() === mes,
      fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
    });
  }

  return grade;
}
export type SituacaoBoleto = "pago" | "atrasado" | "hoje" | "fim_de_semana" | "pendente";

/** Classifica a situação visual do boleto com base no status, data prevista e dia de hoje */
export function situacaoBoleto(
  boleto: {
    status: "pendente" | "pago" | string;
    data_pagamento_prevista: string;
  },
  hoje: string = hojeISO()
): SituacaoBoleto {
  if (boleto.status === "pago") return "pago";
  if (boleto.data_pagamento_prevista < hoje) return "atrasado";
  if (boleto.data_pagamento_prevista === hoje) return "hoje";
  if (ehFimDeSemana(boleto.data_pagamento_prevista)) return "fim_de_semana";
  return "pendente";
}

