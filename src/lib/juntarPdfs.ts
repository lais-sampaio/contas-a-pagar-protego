import { PDFDocument } from "pdf-lib";
import { BUCKET } from "@/lib/constantes";
import { createClient } from "@/lib/supabase/client";
import type { Boleto } from "@/types/boleto";

export async function baixarTodosPdfsDoDia(
  boletos: Boleto[],
  nomeArquivo: string
): Promise<{ ok: true; quantidade: number } | { ok: false; erro: string }> {
  const comAnexo = boletos.filter((b) => Boolean(b.boleto_path));
  if (comAnexo.length === 0) {
    return { ok: false, erro: "Nenhum boleto deste dia possui arquivo anexado." };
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
      erro: "Não foi possível carregar os arquivos anexados.",
    };
  }

  const pdfBytes = await pdfFinal.save();
  const blob = new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { ok: true, quantidade: adicionados };
}
