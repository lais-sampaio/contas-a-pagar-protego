import { Boleto } from '@/types/boleto';
import { formatarMoeda } from './formatadores';
import { formatarDataBR, verificarStatusVisual } from './datas';
import { juntarPdfs } from './juntarPdfs';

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
    const statusVisual = verificarStatusVisual(b);
    const icone =
      b.status === 'pago'
        ? '✅'
        : statusVisual === 'atrasado'
          ? '🚨'
          : '⏳';

    const detalheStatus =
      b.status === 'pago'
        ? `Pago${b.data_pagamento ? ` em ${formatarDataBR(b.data_pagamento)}` : ''}`
        : statusVisual === 'atrasado'
          ? 'Atrasado'
          : `Venc. ${formatarDataBR(b.data_vencimento)}`;

    const carroTexto = b.veiculo_placa ? ` [${b.veiculo_placa}]` : '';
    const descTexto = b.descricao ? ` (${b.descricao})` : '';

    linhas.push(
      `${index + 1}. ${icone} *${b.fornecedor}*${carroTexto}${descTexto} — *${formatarMoeda(Number(b.valor))}* (${detalheStatus})`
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
    const arquivosParaJuntar: File[] = [];

    for (const boleto of boletos) {
      if (boleto.arquivo_path) {
        try {
          const resp = await fetch(`/api/boletos/${boleto.id}/arquivo?tipo=boleto`);
          if (resp.ok) {
            const blob = await resp.blob();
            const nome = (boleto.arquivo_nome || `boleto-${boleto.fornecedor}.pdf`).replace(
              /[^\w.\-() ]+/g,
              '_'
            );
            arquivosParaJuntar.push(new File([blob], nome, { type: blob.type || 'application/pdf' }));
          }
        } catch {
          // Ignora falha individual de anexo para não travar o restante
        }
      }

      if (boleto.comprovante_path) {
        try {
          const resp = await fetch(`/api/boletos/${boleto.id}/arquivo?tipo=comprovante`);
          if (resp.ok) {
            const blob = await resp.blob();
            const nome = (
              boleto.comprovante_nome || `comprovante-${boleto.fornecedor}.pdf`
            ).replace(/[^\w.\-() ]+/g, '_');
            arquivosParaJuntar.push(new File([blob], nome, { type: blob.type || 'application/pdf' }));
          }
        } catch {
          // Ignora falha individual
        }
      }
    }

    let arquivoUnificado: File | null = null;
    if (arquivosParaJuntar.length > 0) {
      const nomePdfUnico = `${titulo.replace(/[^\w\- ]+/g, '').trim() || 'Contas'}.pdf`;
      arquivoUnificado = await juntarPdfs(arquivosParaJuntar, nomePdfUnico);
    }

    if (
      arquivoUnificado &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [arquivoUnificado] }))
    ) {
      try {
        await navigator.share({
          files: [arquivoUnificado],
          title: titulo,
          text: textoMensagem,
        });
        return {};
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return {};
        }
      }
    }

    const origem = typeof window !== 'undefined' ? window.location.origin : '';
    const linksAnexos: string[] = [];

    if (origem) {
      boletos.forEach((b) => {
        if (b.arquivo_path) {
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

    const urlWhatsapp = `https://wa.me{encodeURIComponent(mensagemFinal)}`;
    window.open(urlWhatsapp, '_blank', 'noopener,noreferrer');
    return {};
  } catch (err) {
    console.error('Erro ao compartilhar lista no WhatsApp:', err);
    return { erro: 'Não foi possível preparar o compartilhamento.' };
  }
}
