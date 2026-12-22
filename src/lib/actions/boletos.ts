'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { Boleto, BoletoFormData } from '@/types/boleto';
import { BUCKET } from '@/lib/constantes';

function limparTexto(valor?: string | null) {
  if (!valor) return null;
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

function avancarMesesISO(dataISO: string, mesesParaAdicionar: number): string {
  const [ano, mes, dia] = dataISO.split('-').map(Number);
  const data = new Date(ano, mes - 1 + mesesParaAdicionar, 1);
  const ultimoDia = new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate();
  const diaAjustado = Math.min(dia, ultimoDia);
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  const dd = String(diaAjustado).padStart(2, '0');
  return `${data.getFullYear()}-${mm}-${dd}`;
}

export async function criarBoleto(
  dados: BoletoFormData
): Promise<{ ok: boolean; sucesso: boolean; erro?: string; id?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('boletos')
    .insert({
      user_id: user?.id,
      fornecedor: dados.fornecedor.trim(),
      veiculo_placa: limparTexto(dados.veiculo_placa),
      descricao: limparTexto(dados.descricao),
      valor: dados.valor,
      data_vencimento: dados.data_vencimento,
      data_pagamento_prevista: dados.data_pagamento_prevista || dados.data_vencimento,
      codigo_barras: limparTexto(dados.codigo_barras),
      categoria: limparTexto(dados.categoria),
      observacoes: limparTexto(dados.observacoes),
      status: dados.status || 'pendente',
      data_pagamento: dados.data_pagamento || null,
      boleto_path: dados.boleto_path || null,
      boleto_nome: dados.boleto_nome || null,
      comprovante_path: dados.comprovante_path || null,
      comprovante_nome: dados.comprovante_nome || null,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Erro ao criar boleto:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível salvar a conta. Tente novamente.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true, id: data.id };
}

export async function criarBoletosRecorrentes(
  dados: BoletoFormData,
  quantidadeMeses: number
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const totalMeses = Math.max(1, Math.min(60, quantidadeMeses));

  const registros = [];
  for (let i = 0; i < totalMeses; i++) {
    const ehPrimeiro = i === 0;
    const vencimentoMes = avancarMesesISO(dados.data_vencimento, i);
    const previstaBase = dados.data_pagamento_prevista || dados.data_vencimento;
    const previstaMes = avancarMesesISO(previstaBase, i);

    registros.push({
      user_id: user?.id,
      fornecedor: dados.fornecedor.trim(),
      veiculo_placa: limparTexto(dados.veiculo_placa),
      descricao: limparTexto(dados.descricao),
      valor: dados.valor,
      data_vencimento: vencimentoMes,
      data_pagamento_prevista: previstaMes,
      codigo_barras: ehPrimeiro ? limparTexto(dados.codigo_barras) : null,
      categoria: limparTexto(dados.categoria),
      observacoes: limparTexto(dados.observacoes),
      status: ehPrimeiro && dados.status === 'pago' ? 'pago' : 'pendente',
      data_pagamento: ehPrimeiro && dados.status === 'pago' ? dados.data_pagamento || null : null,
      boleto_path: ehPrimeiro ? dados.boleto_path || null : null,
      boleto_nome: ehPrimeiro ? dados.boleto_nome || null : null,
      comprovante_path: ehPrimeiro ? dados.comprovante_path || null : null,
      comprovante_nome: ehPrimeiro ? dados.comprovante_nome || null : null,
    });
  }

  const { error } = await supabase.from('boletos').insert(registros);

  if (error) {
    console.error('Erro ao criar boletos recorrentes:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível gerar as contas recorrentes. Tente novamente.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}
export async function atualizarBoleto(
  id: string,
  dados: Partial<BoletoFormData>
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (dados.fornecedor !== undefined) payload.fornecedor = dados.fornecedor.trim();
  if (dados.veiculo_placa !== undefined) payload.veiculo_placa = limparTexto(dados.veiculo_placa);
  if (dados.descricao !== undefined) payload.descricao = limparTexto(dados.descricao);
  if (dados.valor !== undefined) payload.valor = dados.valor;
  if (dados.data_vencimento !== undefined) payload.data_vencimento = dados.data_vencimento;
  if (dados.data_pagamento_prevista !== undefined) {
    payload.data_pagamento_prevista = dados.data_pagamento_prevista;
  }
  if (dados.codigo_barras !== undefined) payload.codigo_barras = limparTexto(dados.codigo_barras);
  if (dados.categoria !== undefined) payload.categoria = limparTexto(dados.categoria);
  if (dados.observacoes !== undefined) payload.observacoes = limparTexto(dados.observacoes);
  if (dados.status !== undefined) payload.status = dados.status;
  if (dados.data_pagamento !== undefined) payload.data_pagamento = dados.data_pagamento;
  if (dados.boleto_path !== undefined) payload.boleto_path = dados.boleto_path;
  if (dados.boleto_nome !== undefined) payload.boleto_nome = dados.boleto_nome;
  if (dados.comprovante_path !== undefined) payload.comprovante_path = dados.comprovante_path;
  if (dados.comprovante_nome !== undefined) payload.comprovante_nome = dados.comprovante_nome;

  const { error } = await supabase.from('boletos').update(payload).eq('id', id);

  if (error) {
    console.error('Erro ao atualizar boleto:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível atualizar os dados.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}

export async function marcarComoPago(
  id: string,
  dataPagamento: string,
  comprovante?: { path: string; nome: string } | null
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const payload: Record<string, unknown> = {
    status: 'pago',
    data_pagamento: dataPagamento,
    updated_at: new Date().toISOString(),
  };

  if (comprovante) {
    payload.comprovante_path = comprovante.path;
    payload.comprovante_nome = comprovante.nome;
  }

  const { error } = await supabase.from('boletos').update(payload).eq('id', id);

  if (error) {
    console.error('Erro ao marcar como pago:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível registrar o pagamento.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}

export async function desfazerPagamento(
  boleto: Boleto
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  if (boleto.comprovante_path) {
    await supabase.storage.from(BUCKET).remove([boleto.comprovante_path]);
  }

  const { error } = await supabase
    .from('boletos')
    .update({
      status: 'pendente',
      data_pagamento: null,
      comprovante_path: null,
      comprovante_nome: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', boleto.id);

  if (error) {
    console.error('Erro ao desfazer pagamento:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível desfazer o pagamento.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}

export async function transferirData(
  id: string,
  novaDataPrevista: string,
  observacaoAdicional?: string
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const { data: atual } = await supabase
    .from('boletos')
    .select('observacoes')
    .eq('id', id)
    .single();

  let novasObs = atual?.observacoes || '';
  if (observacaoAdicional && observacaoAdicional.trim()) {
    const nota = `[Transferido para ${novaDataPrevista}]: ${observacaoAdicional.trim()}`;
    novasObs = novasObs ? `${novasObs}\n${nota}` : nota;
  }

  const { error } = await supabase
    .from('boletos')
    .update({
      data_pagamento_prevista: novaDataPrevista,
      observacoes: novasObs || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    console.error('Erro ao transferir data:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível transferir a data.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}

export async function transferirDiaParaDiaUtil(
  diaISO: string
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { proximoDiaUtil } = await import('@/lib/datas');
  const proximoUtil = proximoDiaUtil(diaISO);
  const supabase = await createClient();

  const { error } = await supabase
    .from('boletos')
    .update({
      data_pagamento_prevista: proximoUtil,
      updated_at: new Date().toISOString(),
    })
    .eq('data_pagamento_prevista', diaISO)
    .eq('status', 'pendente');

  if (error) {
    console.error('Erro ao transferir dia para dia útil:', error);
    return { ok: false, erro: 'Não foi possível transferir os boletos para o próximo dia útil.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true };
}

export async function excluirBoleto(
  boleto: Boleto
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const caminhos = [boleto.boleto_path, boleto.comprovante_path].filter(Boolean) as string[];
  if (caminhos.length > 0) {
    await supabase.storage.from(BUCKET).remove(caminhos);
  }

  const { error } = await supabase.from('boletos').delete().eq('id', boleto.id);

  if (error) {
    console.error('Erro ao excluir boleto:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível excluir a conta.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}

export async function duplicarParaProximoMes(
  boleto: Boleto
): Promise<{ ok: boolean; sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.from('boletos').insert({
    user_id: boleto.user_id,
    fornecedor: boleto.fornecedor,
    veiculo_placa: boleto.veiculo_placa || null,
    descricao: boleto.descricao,
    valor: boleto.valor,
    data_vencimento: avancarMesesISO(boleto.data_vencimento, 1),
    data_pagamento_prevista: avancarMesesISO(boleto.data_pagamento_prevista, 1),
    codigo_barras: null,
    categoria: boleto.categoria,
    observacoes: boleto.observacoes,
    status: 'pendente',
  });

  if (error) {
    console.error('Erro ao duplicar boleto:', error);
    return { ok: false, sucesso: false, erro: 'Não foi possível duplicar para o próximo mês.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { ok: true, sucesso: true };
}
