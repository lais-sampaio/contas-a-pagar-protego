import { Boleto } from '@/types/boleto';
import { formatarMoeda } from './formatadores';
import { situacaoBoleto } from './datas';
import { PDFDocument } from 'pdf-lib';

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

export function formatarListaBoletosWhatsapp(titulo: string, boletos: Boleto[]): string {
  const totalGeral = boletos.reduce((acc, b) => acc + Number(b.valor || 0), 0);
  const totalPendente = boletos
    .filter((b) => b.status !== 'pago')
    .reduce((acc, b) => acc + Number(b.valor || 0), 0);
  const totalPago = boletos
    .filter((b) => b.status === 'pago')
    .reduce((acc, b) => acc + Number(b.valor || 0), 0);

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

    const tituloConta = b.descricao || b.fornecedor || 'Conta';
    const pagoATexto =
      b.descricao && b.fornecedor && b.descricao.toLowerCase() !== b.fornecedor.toLowerCase()
        ? ` (${b.fornecedor})`
        : '';
    const carroTexto = b.veiculo_placa ? ` [🚗 ${b.veiculo_placa}]` : '';
    const valorTexto =
      Number(b.valor || 0) === 0 ? 'Em aberto' : formatarMoeda(Number(b.valor));

    linhas.push(
      `${index + 1}. ${icone} *${tituloConta}*${carroTexto}${pagoATexto} — *${valorTexto}* (${detalheStatus})`
    );
  });

  return linhas.join('\n');
}

function sanitizarNomeArquivo(nome: string, extensaoPadrao: string): string {
  const limpo = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!limpo) return `boleto${extensaoPadrao}`;
  if (/\.[a-zA-Z0-9]{2,5}$/.test(limpo)) return limpo;
  return `${limpo}${extensaoPadrao}`;
}

async function baixarArquivosIndividuaisBoletos(boletos: Boleto[]): Promise<File[]> {
  const comAnexo = boletos.filter((b) => Boolean(b.boleto_path));
  const arquivos: File[] = [];

  for (let i = 0; i < comAnexo.length; i++) {
    const b = comAnexo[i];
    try {
      const resp = await fetch(`/api/boletos/${b.id}/arquivo?tipo=boleto`);
      if (!resp.ok) continue;

      const blob = await resp.blob();
      const tipo = blob.type || 'application/pdf';
      const ext = tipo.includes('png')
        ? '.png'
        : tipo.includes('jpeg') || tipo.includes('jpg')
          ? '.jpg'
          : '.pdf';

      const baseNome =
        b.boleto_nome ||
        `${i + 1}_${b.descricao || b.fornecedor || 'boleto'}`;
      const nomeFinal = sanitizarNomeArquivo(baseNome, ext);

      arquivos.push(new File([blob], nomeFinal, { type: tipo }));
    } catch (e) {
      console.error('Erro ao baixar anexo do boleto:', b.id, e);
    }
  }

  return arquivos;
}

async function gerarPdfUnificadoBoletos(
  boletos: Boleto[],
  nomeArquivoFinal: string
): Promise<File | null> {
  const comAnexo = boletos.filter((b) => Boolean(b.boleto_path));
  if (comAnexo.length === 0) return null;

  const pdfFinal = await PDFDocument.create();
  let paginasAdicionadas = 0;

  for (const b of comAnexo) {
    try {
      const resp = await fetch(`/api/boletos/${b.id}/arquivo?tipo=boleto`);
      if (!resp.ok) continue;
      const contentType = resp.headers.get('content-type') || '';
      const bytes = await resp.arrayBuffer();

      if (contentType.includes('pdf') || (b.boleto_nome || '').toLowerCase().endsWith('.pdf')) {
        const doc = await PDFDocument.load(bytes);
        const paginas = await pdfFinal.copyPages(doc, doc.getPageIndices());
        paginas.forEach((p) => {
          pdfFinal.addPage(p);
          paginasAdicionadas++;
        });
      } else if (contentType.startsWith('image/')) {
        const img = contentType.includes('png')
          ? await pdfFinal.embedPng(bytes)
          : await pdfFinal.embedJpg(bytes);
        const pageW = 595.28;
        const pageH = 841.89;
        const margem = 20;
        const ratio = Math.min(
          (pageW - margem * 2) / img.width,
          (pageH - margem * 2) / img.height
        );
        const w = img.width * ratio;
        const h = img.height * ratio;
        const pagina = pdfFinal.addPage([pageW, pageH]);
        pagina.drawImage(img, {
          x: (pageW - w) / 2,
          y: (pageH - h) / 2,
          width: w,
          height: h,
        });
        paginasAdicionadas++;
      }
    } catch (e) {
      console.error('Erro ao unir PDF do boleto:', b.id, e);
    }
  }

  if (paginasAdicionadas === 0) return null;

  const pdfBytes = await pdfFinal.save();
  return new File([pdfBytes as BlobPart], nomeArquivoFinal, { type: 'application/pdf' });
}

function abrirWhatsappTexto(textoMensagem: string) {
  if (typeof window === 'undefined') return;
  const textoCodificado = encodeURIComponent(textoMensagem);
  const ehCelular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

  if (ehCelular) {
    const baseWa = 'https://' + 'https://whatsapp.com';
    window.open(baseWa + textoCodificado, '_blank', 'noopener,noreferrer');
    return;
  }

  const linkApp = document.createElement('a');
  linkApp.href = `whatsapp://send?text=${textoCodificado}`;
  document.body.appendChild(linkApp);
  linkApp.click();
  document.body.removeChild(linkApp);
}

async function compartilharArquivosNativo(
  titulo: string,
  textoMensagem: string,
  arquivos: File[]
): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (!navigator.canShare || navigator.canShare({ files: arquivos }))
  ) {
    try {
      await navigator.share({
        files: arquivos,
        title: titulo,
        text: textoMensagem,
      });
      return { ok: true };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { ok: true };
      }
    }
  }

  abrirWhatsappTexto(textoMensagem);
  return {
    ok: false,
    erro:
      'Seu navegador atual no PC não permite anexar arquivos direto no WhatsApp. Use o Microsoft Edge no Windows ou acesse pelo celular para enviar os PDFs direto.',
  };
}

export async function compartilharListaComAnexos(
  titulo: string,
  boletos: Boleto[]
): Promise<{ erro?: string }> {
  try {
    const textoMensagem = formatarListaBoletosWhatsapp(titulo, boletos);
    const arquivos = await baixarArquivosIndividuaisBoletos(boletos);

    if (arquivos.length > 0) {
      const res = await compartilharArquivosNativo(titulo, textoMensagem, arquivos);
      if (!res.ok) return { erro: res.erro };
      return {};
    }

    abrirWhatsappTexto(textoMensagem);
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
    const titulo = `Boletos Protego - ${dataBR}`;
    const textoMensagem = formatarListaBoletosWhatsapp(titulo, boletos);

    const arquivos = await baixarArquivosIndividuaisBoletos(boletos);
    if (arquivos.length === 0) {
      return {
        ok: false,
        erro: 'Nenhum arquivo PDF ou imagem anexado nos boletos deste dia.',
      };
    }

    return await compartilharArquivosNativo(titulo, textoMensagem, arquivos);
  } catch (err: any) {
    return {
      ok: false,
      erro: err?.message || 'Não foi possível preparar os PDFs para o WhatsApp.',
    };
  }
}

export async function compartilharPdfUnificadoWhatsapp(
  diaISO: string,
  boletos: Boleto[]
): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    const [ano, mes, dia] = diaISO.slice(0, 10).split('-');
    const dataBR = `${dia}/${mes}/${ano}`;
    const titulo = `Boletos Protego - ${dataBR}`;
    const textoMensagem = formatarListaBoletosWhatsapp(titulo, boletos);

    const arquivoUnificado = await gerarPdfUnificadoBoletos(
      boletos,
      `boletos-protego-${dia}-${mes}-${ano}.pdf`
    );

    if (!arquivoUnificado) {
      return {
        ok: false,
        erro: 'Nenhum arquivo PDF ou imagem anexado nos boletos deste dia.',
      };
    }

    return await compartilharArquivosNativo(titulo, textoMensagem, [arquivoUnificado]);
  } catch (err: any) {
    return {
      ok: false,
      erro: err?.message || 'Não foi possível unir os PDFs para o WhatsApp.',
    };
  }
}
