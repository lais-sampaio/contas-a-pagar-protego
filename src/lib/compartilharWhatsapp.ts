import { formatarDataBR, formatarMoeda } from "@/lib/formatadores";
import type { Boleto } from "@/types/boleto";

const ROTULO_FORMA: Record<string, string> = {
  boleto: "Boleto",
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};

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

function abrirWhatsappTexto(texto: string) {
  const codificado = encodeURIComponent(texto);
  // Abre direto o aplicativo do WhatsApp instalado no Windows / Mac / Celular
  window.location.href = `whatsapp://send?text=${codificado}`;
}

export async function compartilharBoletoWhatsapp(b: Boleto): Promise<void> {
  const texto = montarTextoBoleto(b);

  if (
    b.boleto_path &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    try {
      const resp = await fetch(`/api/boletos/${b.id}/arquivo?tipo=boleto`);
      if (resp.ok) {
        const blob = await resp.blob();
        const nome = b.boleto_nome || `boleto-${b.id.slice(0, 8)}.pdf`;
        const file = new File([blob], nome, {
          type: blob.type || "application/pdf",
        });

        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: b.descricao,
            text: texto,
            files: [file],
          });
          return;
        }
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
  }

  abrirWhatsappTexto(texto);
}

export function compartilharResumoDiaWhatsapp(
  dia: string,
  boletos: Boleto[]
): void {
  const pendentes = boletos.filter((b) => b.status === "pendente");
  const lista = pendentes.length > 0 ? pendentes : boletos;
  const total =
    Math.round(lista.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

  const blocos = lista.map((b, i) => {
    const forma =
      ROTULO_FORMA[(b.forma_pagamento ?? "boleto").toLowerCase()] ?? "Boleto";
    const itens = [
      `*${i + 1}. ${b.descricao}*${b.fornecedor ? ` (${b.fornecedor})` : ""}`,
      `Valor: *${formatarMoeda(b.valor)}* • ${forma}`,
    ];
    if (b.codigo_barras) {
      itens.push(`Código: ${b.codigo_barras}`);
    }
    return itens.join("\n");
  });

  const mensagem = [
    `*PAGAMENTOS PROTEGO — ${formatarDataBR(dia)}*`,
    `Total (${lista.length} ${lista.length === 1 ? "lançamento" : "lançamentos"}): *${formatarMoeda(total)}*`,
    ``,
    ...blocos.flatMap((bloco) => [bloco, ``]),
  ]
    .join("\n")
    .trim();

  abrirWhatsappTexto(mensagem);
}
