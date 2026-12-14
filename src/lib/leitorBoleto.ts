export interface DadosBoletoLido {
  linhaDigitavel: string;
  valor: number | null;
  vencimento: string | null;
}

export function codigoBarrasParaLinhaDigitavel(codigo: string): string {
  const limpo = codigo.replace(/\D/g, "");
  if (limpo.length === 47 || limpo.length === 48) return limpo;
  if (limpo.length !== 44) return limpo;

  const mod10 = (bloco: string) => {
    let soma = 0;
    let peso = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
      let mult = Number(bloco[i]) * peso;
      if (mult > 9) mult = Math.floor(mult / 10) + (mult % 10);
      soma += mult;
      peso = peso === 2 ? 1 : 2;
    }
    const resto = soma % 10;
    return resto === 0 ? 0 : 10 - resto;
  };

  if (limpo.startsWith("8")) {
    const b1 = limpo.slice(0, 11);
    const b2 = limpo.slice(11, 22);
    const b3 = limpo.slice(22, 33);
    const b4 = limpo.slice(33, 44);
    return `${b1}${mod10(b1)}${b2}${mod10(b2)}${b3}${mod10(b3)}${b4}${mod10(b4)}`;
  }

  const c1 = limpo.slice(0, 4) + limpo.slice(19, 24);
  const c2 = limpo.slice(24, 34);
  const c3 = limpo.slice(34, 44);
  const dvGeral = limpo.slice(4, 5);
  const fatorEValor = limpo.slice(5, 19);

  return `${c1}${mod10(c1)}${c2}${mod10(c2)}${c3}${mod10(c3)}${dvGeral}${fatorEValor}`;
}

export function formatarLinhaDigitavel(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length === 47) {
    return `${d.slice(0, 5)}.${d.slice(5, 10)} ${d.slice(10, 15)}.${d.slice(15, 21)} ${d.slice(21, 26)}.${d.slice(26, 32)} ${d.slice(32, 33)} ${d.slice(33)}`;
  }
  if (d.length === 48) {
    return `${d.slice(0, 12)} ${d.slice(12, 24)} ${d.slice(24, 36)} ${d.slice(36, 48)}`;
  }
  return d;
}

export function decodificarBoleto(codigoBruto: string): DadosBoletoLido | null {
  const apenasDigitos = codigoBruto.replace(/\D/g, "");
  if (apenasDigitos.length < 44) return null;

  const linha =
    apenasDigitos.length === 44
      ? codigoBarrasParaLinhaDigitavel(apenasDigitos)
      : apenasDigitos.slice(0, 48);

  let valor: number | null = null;
  let vencimento: string | null = null;

  if (linha.length === 47 && !linha.startsWith("8")) {
    const fator = Number(linha.slice(33, 37));
    const centavos = Number(linha.slice(37, 47));

    if (centavos > 0) valor = Math.round(centavos) / 100;

    if (fator >= 1000) {
      const base = new Date(Date.UTC(2025, 1, 22, 12, 0, 0));
      base.setUTCDate(base.getUTCDate() + (fator - 1000));
      const ano = base.getUTCFullYear();
      const mes = String(base.getUTCMonth() + 1).padStart(2, "0");
      const dia = String(base.getUTCDate()).padStart(2, "0");
      vencimento = `${ano}-${mes}-${dia}`;
    }
  } else if (linha.startsWith("8") && linha.length >= 47) {
    const semDVs =
      linha.slice(0, 11) +
      linha.slice(12, 23) +
      linha.slice(24, 35) +
      linha.slice(36, 47);
    const idMoeda = semDVs[2];
    if (idMoeda === "6" || idMoeda === "7") {
      const centavos = Number(semDVs.slice(4, 15));
      if (centavos > 0) valor = Math.round(centavos) / 100;
    }
  }

  return {
    linhaDigitavel: formatarLinhaDigitavel(linha),
    valor,
    vencimento,
  };
}

function extrairDeTexto(texto: string): DadosBoletoLido | null {
  const regexBancario =
    /\d{5}[\.\s]?\d{5}[\s]+\d{5}[\.\s]?\d{6}[\s]+\d{5}[\.\s]?\d{6}[\s]+\d[\s]+\d{14}/;
  const regexArrecadacao =
    /8\d{10}[\s-]?\d[\s]+\d{11}[\s-]?\d[\s]+\d{11}[\s-]?\d[\s]+\d{11}[\s-]?\d/;

  const matchBancario = texto.match(regexBancario);
  if (matchBancario) return decodificarBoleto(matchBancario[0]);

  const matchArrecadacao = texto.match(regexArrecadacao);
  if (matchArrecadacao) return decodificarBoleto(matchArrecadacao[0]);

  const sequencia = texto.replace(/[^\d\s]/g, "").match(/(?:\d\s*){47,48}/);
  if (sequencia) return decodificarBoleto(sequencia[0]);

  return null;
}

export async function extrairDadosDePDF(file: File): Promise<DadosBoletoLido | null> {
  const pdfjs = await import("pdfjs-dist");
  const cdnBase = "https://jsdelivr.net@";
  pdfjs.GlobalWorkerOptions.workerSrc = `${cdnBase}${pdfjs.version}/build/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;

  let textoCompleto = "";
  const maxPaginas = Math.min(pdf.numPages, 3);
  for (let p = 1; p <= maxPaginas; p++) {
    const pagina = await pdf.getPage(p);
    const conteudo = await pagina.getTextContent();
    const strings = conteudo.items.map((item) => ("str" in item ? item.str : ""));
    textoCompleto += " " + strings.join(" ");
  }

  return extrairDeTexto(textoCompleto);
}

export async function extrairDadosDeImagem(file: File): Promise<DadosBoletoLido | null> {
  // 1. Tenta leitor nativo do navegador (BarcodeDetector) se disponível
  if (typeof window !== "undefined" && "BarcodeDetector" in window) {
    try {
      const Detector = (window as any).BarcodeDetector;
      const detector = new Detector({ formats: ["itf", "code_128"] });
      const bitmap = await createImageBitmap(file);
      const codigos = await detector.detect(bitmap);
      for (const item of codigos) {
        const dados = decodificarBoleto(item.rawValue || "");
        if (dados) return dados;
      }
    } catch {
      // Segue para próxima tentativa
    }
  }

  // 2. Tenta leitor via html5-qrcode na imagem anexada
  try {
    const { Html5Qrcode } = await import("html5-qrcode");
    const divTemp = document.createElement("div");
    divTemp.id = "leitor-temp-" + Date.now();
    divTemp.style.display = "none";
    document.body.appendChild(divTemp);
    try {
      const leitor = new Html5Qrcode(divTemp.id, false);
      const resultado = await leitor.scanFile(file, false);
      const dados = decodificarBoleto(resultado);
      if (dados) return dados;
    } finally {
      divTemp.remove();
    }
  } catch {
    // Imagem sem código legível
  }

  return null;
}
