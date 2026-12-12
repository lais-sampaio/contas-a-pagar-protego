import type { Boleto } from "@/types/boleto";

export interface ResumoDia {
  qtd: number;
  total: number;
  qtdPendentes: number;
  totalPendente: number;
  qtdPagos: number;
}

/** Agrupa por data_pagamento_prevista: { "2026-12-14": { qtd, total, ... } } */
export function agruparPorDia(boletos: Boleto[]): Record<string, ResumoDia> {
  const mapa: Record<string, ResumoDia> = {};

  for (const boleto of boletos) {
    const chave = boleto.data_pagamento_prevista;
    if (!mapa[chave]) {
      mapa[chave] = {
        qtd: 0,
        total: 0,
        qtdPendentes: 0,
        totalPendente: 0,
        qtdPagos: 0,
      };
    }
    const resumo = mapa[chave];
    resumo.qtd += 1;
    resumo.total += boleto.valor;

    if (boleto.status === "pendente") {
      resumo.qtdPendentes += 1;
      resumo.totalPendente += boleto.valor;
    } else {
      resumo.qtdPagos += 1;
    }
  }

  // evita resíduos de ponto flutuante (ex.: 0.1 + 0.2)
  for (const chave of Object.keys(mapa)) {
    mapa[chave].total = Math.round(mapa[chave].total * 100) / 100;
    mapa[chave].totalPendente =
      Math.round(mapa[chave].totalPendente * 100) / 100;
  }

  return mapa;
}
