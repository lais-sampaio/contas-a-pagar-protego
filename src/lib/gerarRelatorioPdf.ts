import { Boleto } from '@/types/boleto';
import { formatarMoeda } from './formatadores';
import { situacaoBoleto } from './datas';

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function rotuloStatus(b: Boleto): string {
  const st = situacaoBoleto(b);
  if (st === 'pago') return 'Pago';
  if (st === 'atrasado') return 'Atrasado';
  if (st === 'hoje') return 'Hoje';
  return 'A pagar';
}

export async function gerarRelatorioTabelaPdf(
  titulo: string,
  boletos: Boleto[],
  modo: 'baixar' | 'imprimir' = 'baixar'
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentW = pageW - margin * 2;

  const totalGeral = boletos.reduce((acc, b) => acc + Number(b.valor || 0), 0);
  const totalPago = boletos
    .filter((b) => b.status === 'pago')
    .reduce((acc, b) => acc + Number(b.valor || 0), 0);
  const totalPendente = boletos
    .filter((b) => b.status !== 'pago')
    .reduce((acc, b) => acc + Number(b.valor || 0), 0);

  // Cabeçalho escuro Protego
  doc.setFillColor(27, 43, 68);
  doc.rect(margin, 12, contentW, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PROTEGO BLINDAGENS — RELATÓRIO DE CONTAS', margin + 4, 19.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(titulo, margin + 4, 26);

  const geradoEm = `Emitido em ${new Date().toLocaleDateString('pt-BR')}`;
  doc.text(geradoEm, pageW - margin - 4, 26, { align: 'right' });

  // Faixa de totais
  let y = 34;
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 11, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`Total (${boletos.length}): ${formatarMoeda(totalGeral)}`, margin + 3, y + 7);
  doc.setTextColor(4, 120, 87);
  doc.text(`Pago: ${formatarMoeda(totalPago)}`, margin + 68, y + 7);
  doc.setTextColor(180, 83, 9);
  doc.text(`Falta pagar: ${formatarMoeda(totalPendente)}`, pageW - margin - 3, y + 7, {
    align: 'right',
  });

  y += 16;

  // Colunas: Data (22) | Descrição / Carro (78) | Pago a (42) | Status (20) | Valor (24) = 186mm
  const colX = {
    data: margin + 2,
    desc: margin + 24,
    pagoA: margin + 102,
    status: margin + 144,
    valor: pageW - margin - 2,
  };

  const desenharCabecalhoTabela = (posY: number) => {
    doc.setFillColor(226, 232, 240);
    doc.rect(margin, posY, contentW, 7.5, 'F');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DATA', colX.data, posY + 5);
    doc.text('DESCRIÇÃO / CARRO', colX.desc, posY + 5);
    doc.text('PAGO A', colX.pagoA, posY + 5);
    doc.text('STATUS', colX.status, posY + 5);
    doc.text('VALOR', colX.valor, posY + 5, { align: 'right' });
    return posY + 9;
  };

  y = desenharCabecalhoTabela(y);

  boletos.forEach((b, idx) => {
    const tituloConta = b.descricao || b.fornecedor || 'Sem identificação';
    const carro = b.veiculo_placa ? `Carro: ${b.veiculo_placa}` : '';
    const linhasDesc = doc.splitTextToSize(tituloConta, 75);
    const linhasCarro = carro ? doc.splitTextToSize(carro, 75) : [];
    const linhasPagoA = doc.splitTextToSize(b.fornecedor || '—', 39);

    const totalLinhas = Math.max(linhasDesc.length + linhasCarro.length, linhasPagoA.length, 1);
    const rowH = Math.max(8, totalLinhas * 4.2 + 3.5);

    if (y + rowH > pageH - 14) {
      doc.addPage();
      y = desenharCabecalhoTabela(14);
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 1.5, contentW, rowH, 'F');
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowH - 1.5, pageW - margin, y + rowH - 1.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(formatarDataBR(b.data_pagamento_prevista), colX.data, y + 3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(linhasDesc, colX.desc, y + 3);

    if (linhasCarro.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(3, 105, 161);
      doc.text(linhasCarro, colX.desc, y + 3 + linhasDesc.length * 4);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(linhasPagoA, colX.pagoA, y + 3);

    const statusStr = rotuloStatus(b);
    doc.setFont('helvetica', 'bold');
    if (statusStr === 'Pago') doc.setTextColor(4, 120, 87);
    else if (statusStr === 'Atrasado') doc.setTextColor(185, 28, 28);
    else doc.setTextColor(71, 85, 105);
    doc.text(statusStr, colX.status, y + 3);

    doc.setTextColor(15, 23, 42);
    const valorStr =
      Number(b.valor || 0) === 0 ? 'Em aberto' : formatarMoeda(Number(b.valor));
    doc.text(valorStr, colX.valor, y + 3, { align: 'right' });

    y += rowH;
  });

  if (modo === 'imprimir') {
    doc.autoPrint();
    const blobUrl = doc.output('bloburl');
    window.open(blobUrl, '_blank');
  } else {
    const slug = titulo
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    doc.save(`${slug || 'relatorio-boletos'}.pdf`);
  }
}
