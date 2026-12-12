"use server";

import { revalidatePath } from "next/cache";
import { isValid, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/constantes";
import { proximoDiaUtil } from "@/lib/datas";

export type ResultadoAcao =
  | { ok: true; id?: string; data?: string }
  | { ok: false; erro: string };

export interface ArquivoRef {
  path: string;
  nome: string;
}

export interface DadosNovoBoleto {
  descricao: string;
  fornecedor?: string;
  valor: number;
  codigo_barras?: string;
  observacoes?: string;
  data_vencimento: string; // YYYY-MM-DD
  data_pagamento_prevista?: string; // opcional: já agenda em outra data
  boleto?: ArquivoRef | null;
}

const SESSAO_EXPIRADA: ResultadoAcao = {
  ok: false,
  erro: "Sessão expirada. Entre novamente.",
};

const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;

function dataValida(valor: string): boolean {
  return REGEX_DATA.test(valor) && isValid(parseISO(valor));
}

function caminhoValido(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..");
}

function atualizarTela() {
  revalidatePath("/", "layout");
}

async function usuarioAtual() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function removerDoStorage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  paths: (string | null | undefined)[]
) {
  const lista = paths.filter((p): p is string => Boolean(p));
  if (lista.length > 0) {
    await supabase.storage.from(BUCKET).remove(lista);
  }
}

/** Atualiza campos de um boleto do usuário logado (RLS garante o dono). */
async function atualizar(
  id: string,
  campos: Record<string, unknown>
): Promise<ResultadoAcao> {
  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const { data, error } = await supabase
    .from("boletos")
    .update(campos)
    .eq("id", id)
    .select("id");

  if (error) return { ok: false, erro: error.message };
  if (!data || data.length === 0) {
    return { ok: false, erro: "Boleto não encontrado." };
  }

  atualizarTela();
  return { ok: true, id };
}

// ---------------------------------------------------------------------
// CRIAR
// ---------------------------------------------------------------------
export async function criarBoleto(
  dados: DadosNovoBoleto
): Promise<ResultadoAcao> {
  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const descricao = dados.descricao?.trim();
  if (!descricao) {
    return { ok: false, erro: "Informe a descrição do boleto." };
  }
  if (!Number.isFinite(dados.valor) || dados.valor < 0) {
    return { ok: false, erro: "Informe um valor válido." };
  }
  if (!dataValida(dados.data_vencimento)) {
    return { ok: false, erro: "Informe uma data de vencimento válida." };
  }
  if (
    dados.data_pagamento_prevista &&
    !dataValida(dados.data_pagamento_prevista)
  ) {
    return { ok: false, erro: "Data de pagamento prevista inválida." };
  }
  if (dados.boleto && !caminhoValido(dados.boleto.path, user.id)) {
    return { ok: false, erro: "Arquivo inválido." };
  }

  const { data, error } = await supabase
    .from("boletos")
    .insert({
      user_id: user.id,
      descricao,
      fornecedor: dados.fornecedor?.trim() || null,
      valor: Math.round(dados.valor * 100) / 100,
      codigo_barras: dados.codigo_barras?.trim() || null,
      observacoes: dados.observacoes?.trim() || null,
      data_vencimento: dados.data_vencimento,
      // null => o trigger do banco usa a própria data de vencimento
      data_pagamento_prevista: dados.data_pagamento_prevista || null,
      boleto_path: dados.boleto?.path ?? null,
      boleto_nome: dados.boleto?.nome ?? null,
    })
    .select("id")
    .single();

  if (error) return { ok: false, erro: error.message };

  atualizarTela();
  return { ok: true, id: data.id as string };
}

// ---------------------------------------------------------------------
// PAGAR / DESFAZER PAGAMENTO
// ---------------------------------------------------------------------
export async function marcarComoPago(
  id: string,
  dataPagamentoReal: string,
  comprovante?: ArquivoRef | null
): Promise<ResultadoAcao> {
  if (!dataValida(dataPagamentoReal)) {
    return { ok: false, erro: "Informe a data real do pagamento." };
  }

  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const campos: Record<string, unknown> = {
    status: "pago",
    data_pagamento_real: dataPagamentoReal,
  };

  let comprovanteAntigo: string | null = null;

  if (comprovante) {
    if (!caminhoValido(comprovante.path, user.id)) {
      return { ok: false, erro: "Arquivo inválido." };
    }
    const { data: atual } = await supabase
      .from("boletos")
      .select("comprovante_path")
      .eq("id", id)
      .maybeSingle();
    comprovanteAntigo = atual?.comprovante_path ?? null;

    campos.comprovante_path = comprovante.path;
    campos.comprovante_nome = comprovante.nome;
  }

  const resultado = await atualizar(id, campos);

  if (resultado.ok && comprovanteAntigo) {
    await removerDoStorage(supabase, [comprovanteAntigo]);
  }
  return resultado;
}

export async function desfazerPagamento(id: string): Promise<ResultadoAcao> {
  return atualizar(id, { status: "pendente", data_pagamento_real: null });
}

// ---------------------------------------------------------------------
// TRANSFERIR DATA (nunca altera data_vencimento)
// ---------------------------------------------------------------------
export async function transferirData(
  id: string,
  novaData: string
): Promise<ResultadoAcao> {
  if (!dataValida(novaData)) {
    return { ok: false, erro: "Escolha uma data válida." };
  }
  const resultado = await atualizar(id, {
    data_pagamento_prevista: novaData,
  });
  return resultado.ok ? { ok: true, id, data: novaData } : resultado;
}

/** 1 clique: joga para o próximo dia útil (sábado/domingo -> segunda). */
export async function transferirParaDiaUtil(
  id: string
): Promise<ResultadoAcao> {
  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const { data: boleto, error } = await supabase
    .from("boletos")
    .select("data_pagamento_prevista")
    .eq("id", id)
    .maybeSingle();

  if (error) return { ok: false, erro: error.message };
  if (!boleto) return { ok: false, erro: "Boleto não encontrado." };

  const novaData = proximoDiaUtil(boleto.data_pagamento_prevista as string);
  return transferirData(id, novaData);
}

// ---------------------------------------------------------------------
// ANEXAR / SUBSTITUIR ARQUIVO
// ---------------------------------------------------------------------
export async function anexarArquivo(
  id: string,
  tipo: "boleto" | "comprovante",
  arquivo: ArquivoRef
): Promise<ResultadoAcao> {
  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;
  if (!caminhoValido(arquivo.path, user.id)) {
    return { ok: false, erro: "Arquivo inválido." };
  }

  const colunaPath = tipo === "boleto" ? "boleto_path" : "comprovante_path";
  const colunaNome = tipo === "boleto" ? "boleto_nome" : "comprovante_nome";

  const { data: atual } = await supabase
    .from("boletos")
    .select(colunaPath)
    .eq("id", id)
    .maybeSingle();
  const caminhoAntigo =
    (atual as Record<string, string | null> | null)?.[colunaPath] ?? null;

  const resultado = await atualizar(id, {
    [colunaPath]: arquivo.path,
    [colunaNome]: arquivo.nome,
  });

  if (resultado.ok && caminhoAntigo) {
    await removerDoStorage(supabase, [caminhoAntigo]);
  }
  return resultado;
}

// ---------------------------------------------------------------------
// EXCLUIR (apaga também os arquivos do Storage)
// ---------------------------------------------------------------------
export async function excluirBoleto(id: string): Promise<ResultadoAcao> {
  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const { data: boleto } = await supabase
    .from("boletos")
    .select("boleto_path, comprovante_path")
    .eq("id", id)
    .maybeSingle();

  if (!boleto) return { ok: false, erro: "Boleto não encontrado." };

  const { error } = await supabase.from("boletos").delete().eq("id", id);
  if (error) return { ok: false, erro: error.message };

  await removerDoStorage(supabase, [
    boleto.boleto_path as string | null,
    boleto.comprovante_path as string | null,
  ]);

  atualizarTela();
  return { ok: true, id };
}
// ---------------------------------------------------------------------
// TRANSFERIR O DIA INTEIRO (todos os pendentes de uma data)
// ---------------------------------------------------------------------
export async function transferirDiaParaDiaUtil(
  dataOrigem: string
): Promise<ResultadoAcao> {
  if (!dataValida(dataOrigem)) {
    return { ok: false, erro: "Data inválida." };
  }

  const { supabase, user } = await usuarioAtual();
  if (!user) return SESSAO_EXPIRADA;

  const novaData = proximoDiaUtil(dataOrigem);

  const { data, error } = await supabase
    .from("boletos")
    .update({ data_pagamento_prevista: novaData })
    .eq("data_pagamento_prevista", dataOrigem)
    .eq("status", "pendente")
    .select("id");

  if (error) return { ok: false, erro: error.message };
  if (!data || data.length === 0) {
    return { ok: false, erro: "Nenhum boleto pendente neste dia." };
  }

  atualizarTela();
  return { ok: true, data: novaData };
}
