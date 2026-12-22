import { Boleto } from '@/types/boleto';
import { formatarMoeda } from './formatadores';
import { situacaoBoleto } from './datas';

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

export function formatarListaBoletosWhatsapp(titulo: string, boletos: Boleto[]): string {
  const totalGeral = boletos.reduce((acc, b) => acc + Number(b.valor), 0);
  const totalPendente = boletos
    .filter((b) => b.status !== 'pago')
    .reduce((acc, b) => acc + Number(b.valor), 0);
  const totalPago = boletos
    .filter((b) => b.status === 'pago')
    .reduce((acc, b) => acc + Number(b.valor), 0);

  const linhas: string[] = [
    `*${titulo}*`,
    `📊 Total: *${formatarMoeda(totalGeral)}* (${boletos.length} ${boletos.length === 1 ? 'conta' : 'contas'})`,
  ];

  if (totalPendente > 0 && totalPago > 0) {
    linhas.push(`⏳ A pagar: *${formatarMoeda(totalPendente)}* | ✅ Pago: *${formatarMoeda(totalPago)}*`);
  }

  linhas.push('');

  boletos.forEach((b, index) => {
    const st = situacaoBoleto(b);
    const icone = b.status === 'pago' ? '✅' : st === 'atrasado' ? '🚨' : '⏳';

    const detalheStatus =
      b.status === 'pago'
        ? `Pago${b.data_pagamento ? ` em ${formatarDataBR(b.data_pagamento)}` : ''}`
        : st === 'atrasado'
          ? 'Atrasado'
          : `Venc. ${formatarDataBR(b.data_vencimento)}`;

    const carroTexto = b.veiculo_placa ? ` [${b.veiculo_placa}]` : '';
    const descTexto = b.descricao ? ` (${b.descricao})` : '';
    const valorTexto =
      Number(b.valor) === 0 ? 'Em aberto' : formatarMoeda(Number(b.valor));

    linhas.push(
      `${index + 1}. ${icone} *${b.fornecedor}*${carroTexto}${descTexto} — *${valorTexto}* (${detalheStatus})`
    );
  });

  return linhas.join('\n');
}

export async function compartilharListaComAnexos(
  titulo: string,
  boletos: Boleto[]
): Promise<{ erro?: string }> {
  const textoMensagem = formatarListaBoletosWhatsapp(titulo, boletos);

  try {
    const origem = typeof window !== 'undefined' ? window.location.origin : '';
    const linksAnexos: string[] = [];

    if (origem) {
      boletos.forEach((b) => {
        if (b.boleto_path) {
          linksAnexos.push(`📎 Boleto (${b.fornecedor}): ${origem}/api/boletos/${b.id}/arquivo?tipo=boleto`);
        }
        if (b.comprovante_path) {
          linksAnexos.push(
            `🧾 Comprovante (${b.fornecedor}): ${origem}/api/boletos/${b.id}/arquivo?tipo=comprovante`
          );
        }
      });
    }

    const mensagemFinal =
      linksAnexos.length > 0 ? `${textoMensagem}\n\n${linksAnexos.join('\n')}` : textoMensagem;

    const urlWhatsapp = 'https://wa.me' + encodeURIComponent(mensagemFinal);
    window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
    return {};
  } catch (err) {
    console.error('Erro ao compartilhar lista no WhatsApp:', err);
    return { erro: 'Não foi possível preparar o compartilhamento.' };
  }
}
export async function compartilharTodosPdfsWhatsapp(
  diaISO: string,
  boletos: Boleto[]
): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    const [ano, mes, dia] = diaISO.slice(0, 10).split('-');
    const dataBR = `${dia}/${mes}/${ano}`;
    await compartilharListaComAnexos(`Boletos do dia ${dataBR}`, boletos);
    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      erro: err?.message || 'Não foi possível preparar os PDFs para o WhatsApp.',
    };
  }
}
