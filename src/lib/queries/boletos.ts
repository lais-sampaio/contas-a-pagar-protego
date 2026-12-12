import { createClient } from "@/lib/supabase/server";
import type { Boleto } from "@/types/boleto";

/** Boletos cuja data de pagamento prevista está entre início e fim (inclusive). */
export async function buscarBoletosPeriodo(
  inicio: string,
  fim: string
): Promise<{ boletos: Boleto[]; erro: string | null }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boletos")
    .select("*")
    .gte("data_pagamento_prevista", inicio)
    .lte("data_pagamento_prevista", fim)
    .order("data_pagamento_prevista", { ascending: true })
    .order("descricao", { ascending: true });

  if (error) return { boletos: [], erro: error.message };
  return { boletos: (data ?? []) as Boleto[], erro: null };
}
