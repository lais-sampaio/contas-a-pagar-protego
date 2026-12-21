import { PDFDocument } from "pdf-lib";
import { BUCKET } from "@/lib/constantes";
import { formatarDataBR, formatarMoeda } from "@/lib/formatadores";
import { createClient } from "@/lib/supabase/client";
import type { Boleto } from "@/types/boleto";

const ROTULO_FORMA: Record<string, string> = {
  boleto: "Boleto",
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};

function nomeLimpoPDF(b: Boleto): string {
  const base = [b.fornecedor, b.descricao]
    .filter(Boolean)
    .join(" - ")
    .replace(/[\\/:*?"<>|]+/g, "")
    .trim();
  return `${base || "boleto-protego"}.pdf`;
}

function montarTextoBoleto(b: Boleto): string {
  const forma =
    ROTULO_FORMA[(b.forma_pagamento ?? "boleto").toLowerCase()] ?? "Boleto";
  const linhas = [
    `*PAGAMENTO PROTEGO*`,
    `• *Descrição:* ${b.descricao}`,
  ];
  if (b.fornecedor) linhas.push(`• *Fornecedor:* ${b.fornecedor}`);
  linhas.push(`• *Valor:* ${formatarMoeda(b.valor)}`);
  linhas.push(`• *Vencimento:* ${formatarDataBR(b.data_pagamento_prevista)}`);
  linhas.push(`• *Forma:* ${forma}`);
  if (b.codigo_barras) {
    linhas.push(`• *Código / Linha digitável:*`);
    linhas.push(b.codigo_barras);
  }
  return linhas.join("\n");
}

function abrirWhatsappApp(texto: string) {
  window.location.href = `whatsapp://send?text=${encodeURIComponent(texto)}`;
}

function dispararDownloadBlob(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function enviarBlobWhatsapp(
  blob: Blob,
  nomeArquivo: string,
  texto: string
): Promise<void> {
  const file = new File([blob], nomeArquivo, {
    type: blob.type || "application/pdf",
  });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: nomeArquivo,
        text: texto,
      });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
  }

  dispararDownloadBlob(blob, nomeArquivo);
  abrirWhatsappApp(texto);
}

export async function compartilharBoletoWhatsapp(b: Boleto): Promise<void> {
  const texto = montarTextoBoleto(b);

  if (b.boleto_path) {
    const resp = await fetch(`/api/boletos/${b.id}/arquivo?tipo=boleto`);
    if (resp.ok) {
      const blob = await resp.blob();
      await enviarBlobWhatsapp(blob, nomeLimpoPDF(b), texto);
      return;
    }
  }

  abrirWhatsappApp(texto);
}

export async function compartilharTodosPdfsWhatsapp(
  dia: string,
  boletos: Boleto[]
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const comAnexo = boletos.filter((b) => Boolean(b.boleto_path));
  if (comAnexo.length === 0) {
    return {
      ok: false,
      erro: "Nenhum boleto deste dia possui PDF ou nota anexada.",
    };
  }

  const supabase = createClient();
  const pdfFinal = await PDFDocument.create();
  let adicionados = 0;

  for (const boleto of comAnexo) {
    const caminho = boleto.boleto_path;
    if (!caminho) continue;

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .download(caminho);

    if (error || !data) continue;

    const bytes = await data.arrayBuffer();
    const lower = caminho.toLowerCase();

    if (lower.endsWith(".pdf") || data.type === "application/pdf") {
      const docOrigem = await PDFDocument.load(bytes);
      const paginas = await pdfFinal.copyPages(
        docOrigem,
        docOrigem.getPageIndices()
      );
      for (const pagina of paginas) {
        pdfFinal.addPage(pagina);
      }
      adicionados++;
    } else if (
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".png") ||
      data.type.startsWith("image/")
    ) {
      const imagem =
        lower.endsWith(".png") || data.type === "image/png"
          ? await pdfFinal.embedPng(bytes)
          : await pdfFinal.embedJpg(bytes);

      const pageW = 595.28;
      const pageH = 841.89;
      const margem = 20;
      const ratio = Math.min(
        (pageW - margem * 2) / imagem.width,
        (pageH - margem * 2) / imagem.height
      );
      const w = imagem.width * ratio;
      const h = imagem.height * ratio;

      const pagina = pdfFinal.addPage([pageW, pageH]);
      pagina.drawImage(imagem, {
        x: (pageW - w) / 2,
        y: (pageH - h) / 2,
        width: w,
        height: h,
      });
      adicionados++;
    }
  }

  if (adicionados === 0) {
    return {
      ok: false,
      erro: "Não foi possível carregar os PDFs anexados deste dia.",
    };
  }

  const pdfBytes = await pdfFinal.save();
  const blob = new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
  const total =
    Math.round(comAnexo.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

  const texto = [
    `*BOLETOS PROTEGO — ${formatarDataBR(dia)}*`,
    `• *Quantidade:* ${adicionados} ${adicionados === 1 ? "boleto" : "boletos"} em PDF único`,
    `• *Total:* ${formatarMoeda(total)}`,
  ].join("\n");

  await enviarBlobWhatsapp(blob, `boletos-protego-${dia}.pdf`, texto);
  return { ok: true };
}
