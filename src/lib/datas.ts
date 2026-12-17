const TZ = "America/Sao_Paulo";

export interface DiaGrade {
  iso: string;
  dia: number;
  doMesAtual: boolean;
  fimDeSemana: boolean;
  feriado?: string;
}

export type CelulaGrade = DiaGrade;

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

/** Calcula a data da Páscoa pelo algoritmo gregoriano para obter feriados móveis */
function pascoaDoAno(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia, 12, 0, 0);
}

function somarDias(base: Date, dias: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + dias);
  return paraISO(d);
}

const cacheFeriados = new Map<number, Record<string, string>>();

/** Mapa de feriados (YYYY-MM-DD -> nome) nacionais + RJ / Duque de Caxias */
export function feriadosDoAno(ano: number): Record<string, string> {
  const existente = cacheFeriados.get(ano);
  if (existente) return existente;

  const pascoa = pascoaDoAno(ano);
  const mapa: Record<string, string> = {
    // Feriados nacionais fixos
    [`${ano}-01-01`]: "Confraternização Universal",
    [`${ano}-04-21`]: "Tiradentes",
    [`${ano}-05-01`]: "Dia do Trabalho",
    [`${ano}-09-07`]: "Independência do Brasil",
    [`${ano}-10-12`]: "Nossa Senhora Aparecida",
    [`${ano}-11-02`]: "Finados",
    [`${ano}-11-15`]: "Proclamação da República",
    [`${ano}-11-20`]: "Consciência Negra",
    [`${ano}-12-25`]: "Natal",

    // Feriados estaduais/municipais (RJ e Duque de Caxias)
    [`${ano}-04-23`]: "Dia de São Jorge (RJ)",
    [`${ano}-06-13`]: "Santo Antônio (Duque de Caxias)",

    // Feriados bancários móveis (baseados na Páscoa)
    [somarDias(pascoa, -48)]: "Segunda-feira de Carnaval",
    [somarDias(pascoa, -47)]: "Terça-feira de Carnaval",
    [somarDias(pascoa, -2)]: "Sexta-Feira Santa",
    [somarDias(pascoa, 60)]: "Corpus Christi",
  };

  cacheFeriados.set(ano, mapa);
  return mapa;
}

/** Retorna o nome do feriado se YYYY-MM-DD for feriado, ou null */
export function nomeFeriado(iso: string): string | null {
  const ano = Number(iso.slice(0, 4));
  if (!Number.isFinite(ano)) return null;
  return feriadosDoAno(ano)[iso] ?? null;
}

export function ehFeriado(iso: string): boolean {
  return nomeFeriado(iso) !== null;
}

/** Retorna true se YYYY-MM-DD não for dia útil bancário (sábado, domingo ou feriado) */
export function ehFimDeSemana(iso: string): boolean {
  const diaSemana = deISO(iso).getDay();
  if (diaSemana === 0 || diaSemana === 6) return true;
  return ehFeriado(iso);
}

/** Avança dia a dia até encontrar o próximo dia útil bancário (pula Sáb, Dom e feriados) */
export function proximoDiaUtil(iso: string): string {
  const data = deISO(iso);
  do {
    data.setDate(data.getDate() + 1);
  } while (ehFimDeSemana(paraISO(data)));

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
export function gradeDoMes(ano: number, mes: number): DiaGrade[] {
  const primeiroDia = new Date(ano, mes, 1, 12, 0, 0);
  const inicioSemana = primeiroDia.getDay();

  const dataInicio = new Date(ano, mes, 1 - inicioSemana, 12, 0, 0);
  const ultimoDiaMes = new Date(ano, mes + 1, 0, 12, 0, 0).getDate();
  const totalCelulas = inicioSemana + ultimoDiaMes > 35 ? 42 : 35;

  const grade: DiaGrade[] = [];
  for (let i = 0; i < totalCelulas; i++) {
    const d = new Date(dataInicio);
    d.setDate(dataInicio.getDate() + i);
    const iso = paraISO(d);
    const feriado = nomeFeriado(iso) ?? undefined;
    grade.push({
      iso,
      dia: d.getDate(),
      doMesAtual: d.getMonth() === mes,
      fimDeSemana: d.getDay() === 0 || d.getDay() === 6 || Boolean(feriado),
      feriado,
    });
  }

  return grade;
}

export type SituacaoBoleto =
  | "pago"
  | "atrasado"
  | "hoje"
  | "fim_de_semana"
  | "pendente";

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
