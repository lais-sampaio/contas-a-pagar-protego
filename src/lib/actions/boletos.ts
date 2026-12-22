'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { Boleto, BoletoFormData } from '@/types/boleto';
import { removerArquivo } from '@/lib/storage';

function limparTexto(valor?: string | null) {
  if (!valor) return null;
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

export async function criarBoleto(dados: BoletoFormData): Promise<{ sucesso: boolean; erro?: string; id?: string }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('boletos')
    .insert({
      fornecedor: dados.fornecedor.trim(),
      veiculo_placa: limparTexto(dados.veiculo_placa),
      descricao: limparTexto(dados.descricao),
      valor: dados.valor,
      data_vencimento: dados.data_vencimento,
      data_prevista_pagamento: dados.data_prevista_pagamento || dados.data_vencimento,
      codigo_barras: limparTexto(dados.codigo_barras),
      categoria: limparTexto(dados.categoria),
      observacoes: limparTexto(dados.observacoes),
      status: dados.status || 'pendente',
      data_pagamento: dados.data_pagamento || null,
      arquivo_path: dados.arquivo_path || null,
      arquivo_nome: dados.arquivo_nome || null,
      arquivo_tipo: dados.arquivo_tipo || null,
      comprovante_path: dados.comprovante_path || null,
      comprovante_nome: dados.comprovante_nome || null,
      comprovante_tipo: dados.comprovante_tipo || null,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Erro ao criar boleto:', error);
    return { sucesso: false, erro: 'Não foi possível salvar a conta. Tente novamente.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true, id: data.id };
}

export async function atualizarBoleto(
  id: string,
  dados: Partial<BoletoFormData>
): Promise<{ sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (dados.fornecedor !== undefined) payload.fornecedor = dados.fornecedor.trim();
  if (dados.veiculo_placa !== undefined) payload.veiculo_placa = limparTexto(dados.veiculo_placa);
  if (dados.descricao !== undefined) payload.descricao = limparTexto(dados.descricao);
  if (dados.valor !== undefined) payload.valor = dados.valor;
  if (dados.data_vencimento !== undefined) payload.data_vencimento = dados.data_vencimento;
  if (dados.data_prevista_pagamento !== undefined) {
    payload.data_prevista_pagamento = dados.data_prevista_pagamento;
  }
  if (dados.codigo_barras !== undefined) payload.codigo_barras = limparTexto(dados.codigo_barras);
  if (dados.categoria !== undefined) payload.categoria = limparTexto(dados.categoria);
  if (dados.observacoes !== undefined) payload.observacoes = limparTexto(dados.observacoes);
  if (dados.status !== undefined) payload.status = dados.status;
  if (dados.data_pagamento !== undefined) payload.data_pagamento = dados.data_pagamento;
  if (dados.arquivo_path !== undefined) payload.arquivo_path = dados.arquivo_path;
  if (dados.arquivo_nome !== undefined) payload.arquivo_nome = dados.arquivo_nome;
  if (dados.arquivo_tipo !== undefined) payload.arquivo_tipo = dados.arquivo_tipo;
  if (dados.comprovante_path !== undefined) payload.comprovante_path = dados.comprovante_path;
  if (dados.comprovante_nome !== undefined) payload.comprovante_nome = dados.comprovante_nome;
  if (dados.comprovante_tipo !== undefined) payload.comprovante_tipo = dados.comprovante_tipo;

  const { error } = await supabase.from('boletos').update(payload).eq('id', id);

  if (error) {
    console.error('Erro ao atualizar boleto:', error);
    return { sucesso: false, erro: 'Não foi possível atualizar os dados.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}

export async function marcarComoPago(
  id: string,
  dataPagamento: string,
  comprovante?: { path: string; nome: string; tipo: string }
): Promise<{ sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const payload: Record<string, unknown> = {
    status: 'pago',
    data_pagamento: dataPagamento,
    updated_at: new Date().toISOString(),
  };

  if (comprovante) {
    payload.comprovante_path = comprovante.path;
    payload.comprovante_nome = comprovante.nome;
    payload.comprovante_tipo = comprovante.tipo;
  }

  const { error } = await supabase.from('boletos').update(payload).eq('id', id);

  if (error) {
    console.error('Erro ao marcar como pago:', error);
    return { sucesso: false, erro: 'Não foi possível registrar o pagamento.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}

export async function desfazerPagamento(boleto: Boleto): Promise<{ sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  if (boleto.comprovante_path) {
    await removerArquivo(boleto.comprovante_path);
  }

  const { error } = await supabase
    .from('boletos')
    .update({
      status: 'pendente',
      data_pagamento: null,
      comprovante_path: null,
      comprovante_nome: null,
      comprovante_tipo: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', boleto.id);

  if (error) {
    console.error('Erro ao desfazer pagamento:', error);
    return { sucesso: false, erro: 'Não foi possível desfazer o pagamento.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}

export async function transferirDataPagamento(
  id: string,
  novaDataPrevista: string,
  observacaoAdicional?: string
): Promise<{ sucesso: boolean; erro?: string }> {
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
      data_prevista_pagamento: novaDataPrevista,
      observacoes: novasObs || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    console.error('Erro ao transferir data:', error);
    return { sucesso: false, erro: 'Não foi possível transferir a data.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}

export async function excluirBoleto(boleto: Boleto): Promise<{ sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  if (boleto.arquivo_path) {
    await removerArquivo(boleto.arquivo_path);
  }
  if (boleto.comprovante_path) {
    await removerArquivo(boleto.comprovante_path);
  }

  const { error } = await supabase.from('boletos').delete().eq('id', boleto.id);

  if (error) {
    console.error('Erro ao excluir boleto:', error);
    return { sucesso: false, erro: 'Não foi possível excluir a conta.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}

export async function duplicarParaProximoMes(boleto: Boleto): Promise<{ sucesso: boolean; erro?: string }> {
  const supabase = await createClient();

  const somarUmMes = (dataISO: string) => {
    const [ano, mes, dia] = dataISO.split('-').map(Number);
    const data = new Date(ano, mes, 1); // próximo mês (mes já é 1-based, então Date(ano, mes, 1) avança 1 mês)
    const ultimoDia = new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate();
    const diaAjustado = Math.min(dia, ultimoDia);
    const mm = String(data.getMonth() + 1).padStart(2, '0');
    const dd = String(diaAjustado).padStart(2, '0');
    return `${data.getFullYear()}-${mm}-${dd}`;
  };

  const { error } = await supabase.from('boletos').insert({
    fornecedor: boleto.fornecedor,
    veiculo_placa: boleto.veiculo_placa || null,
    descricao: boleto.descricao,
    valor: boleto.valor,
    data_vencimento: somarUmMes(boleto.data_vencimento),
    data_prevista_pagamento: somarUmMes(boleto.data_prevista_pagamento),
    codigo_barras: null,
    categoria: boleto.categoria,
    observacoes: boleto.observacoes,
    status: 'pendente',
  });

  if (error) {
    console.error('Erro ao duplicar boleto:', error);
    return { sucesso: false, erro: 'Não foi possível duplicar para o próximo mês.' };
  }

  revalidatePath('/');
  revalidatePath('/ano');
  return { sucesso: true };
}
