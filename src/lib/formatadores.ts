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
/** "R$ 1.234,56" -> 1234.56 | "1.500" -> 1500 | "89,9" -> 89.9 */
export function parseMoeda(texto: string): number | null {
  const limpio = texto.replace(/[^\d.,-]/g, "").trim();
  if (!limpio) return null;

  let normalizado = limpio;
  if (limpio.includes(",")) {
    normalizado = limpio.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
    normalizado = limpio.replace(/\./g, ""); // "1.500" = mil e quinhentos
  }

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}
