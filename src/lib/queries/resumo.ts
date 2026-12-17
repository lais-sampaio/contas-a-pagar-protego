import { createClient } from "@/lib/supabase/server";
import { ehFimDeSemana } from "@/lib/datas";
import type { ResumoDiario } from "@/types/boleto";

export interface DadosBanner {
  resumo: ResumoDiario;
  primeiroAtrasado: string | null; // dia mais antigo em atraso
  primeiroFimDeSemana: string | null; // próximo fim de semana ou feriado pendente
  erro: string | null;
}

const RESUMO_VAZIO: ResumoDiario = {
  total_a_pagar_hoje: 0,
  qtd_hoje: 0,
  qtd_fim_de_semana: 0,
  qtd_atrasados: 0,
  total_atrasado: 0,
};

export async function buscarResumoDiario(hoje: string): Promise<DadosBanner> {
  const supabase = await createClient();

  const [resumoRes, pendentesRes] = await Promise.all([
    supabase.from("v_resumo_diario").select("*").maybeSingle(),
    supabase
      .from("boletos")
      .select("data_pagamento_prevista")
      .eq("status", "pendente")
      .order("data_pagamento_prevista", { ascending: true })
      .limit(1000),
  ]);

  if (resumoRes.error) {
    return {
      resumo: RESUMO_VAZIO,
      primeiroAtrasado: null,
      primeiroFimDeSemana: null,
      erro: resumoRes.error.message,
    };
  }

  const datas = (pendentesRes.data ?? []).map(
    (linhaBoleto) => linhaBoleto.data_pagamento_prevista as string
  );

  const datasNaoUteisFuturas = datas.filter(
    (d) => d >= hoje && ehFimDeSemana(d)
  );

  const linha = (resumoRes.data ?? {}) as Record<string, unknown>;
  const resumo: ResumoDiario = {
    total_a_pagar_hoje: Number(linha.total_a_pagar_hoje ?? 0),
    qtd_hoje: Number(linha.qtd_hoje ?? 0),
    qtd_fim_de_semana: datasNaoUteisFuturas.length,
    qtd_atrasados: Number(linha.qtd_atrasados ?? 0),
    total_atrasado: Number(linha.total_atrasado ?? 0),
  };

  return {
    resumo,
    primeiroAtrasado: datas.find((d) => d < hoje) ?? null,
    primeiroFimDeSemana: datasNaoUteisFuturas[0] ?? null,
    erro: null,
  };
}
