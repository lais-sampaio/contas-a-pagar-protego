const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const DIAS_SEMANA = [
  "Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira",
  "Quinta-feira", "Sexta-feira", "Sábado",
];

export const nomeMes = (mes: number) => MESES[mes];

export const nomeDiaSemana = (dia: number) => DIAS_SEMANA[dia];

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);
}

/** "2026-12-12" -> "12/12/2026" (sem converter fuso). */
export function formatarDataBR(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function pluralBoletos(qtd: number): string {
  return `${qtd} ${qtd === 1 ? "boleto" : "boletos"}`;
}
