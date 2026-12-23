export interface DadosBoletoLido {
  linhaDigitavel: string;
  valor: number | null;
  vencimento: string | null;
  beneficiario?: string | null;
}

const APELIDOS_CEDENTES: Array<{ termo: RegExp; nome: string }> = [
  { termo: /naip\s+institui/i, nome: "Alelo" },
  { termo: /\balelo\b/i, nome: "Alelo" },
  { termo: /\benel\b/i, nome: "Enel" },
  { termo: /\blight\b/i, nome: "Light" },
  { termo: /\bcedae\b/i, nome: "Cedae" },
  { termo: /aguas\s+do\s+rio|águas\s+do\s+rio/i, nome: "Águas do Rio" },
  { termo: /\bnaturgy\b|\bceg\b/i, nome: "Naturgy" },
  { termo: /\bvivo\b|telefonica\s+brasil/i, nome: "Vivo" },
  { termo: /\bclaro\b/i, nome: "Claro" },
  { termo: /\btim\b/i, nome: "TIM" },
  { termo: /\boi\b\s+s\.?a/i, nome: "Oi" },
  { termo: /localiza/i, nome: "Localiza" },
  { termo: /movida/i, nome: "Movida" },
  { termo: /unidas/i, nome: "Unidas" },
  { termo: /sem\s+parar/i, nome: "Sem Parar" },
  { termo: /veloe/i, nome: "Veloe" },
  { termo: /conectcar/i, nome: "ConectCar" },
  { termo: /porto\s+seguro/i, nome: "Porto Seguro" },
  { termo: /bradesco\s+seguros/i, nome: "Bradesco Seguros" },
  { termo: /tokio\s+marine/i, nome: "Tokio Marine" },
  { termo: /allianz/i, nome: "Allianz" },
  { termo: /sulamerica|sul\s+américa/i, nome: "SulAmérica" },
];

function calcularMod10(bloco: string): number {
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
}

function linhaDigitavelBancariaValida(d: string): boolean {
  if (d.length !== 47 || d.startsWith("8")) return false;
  const dv1 = calcularMod10(d.slice(0, 9));
  const dv2 = calcularMod10(d.slice(10, 20));
  const dv3 = calcularMod10(d.slice(21, 31));
  return (
    Number(d[9]) === dv1 &&
    Number(d[20]) === dv2 &&
    Number(d[31]) === dv3
  );
}

export function codigoBarrasParaLinhaDigitavel(codigo: string): string {
  const limpo = codigo.replace(/\D/g, "");
  if (limpo.length === 47 || limpo.length === 48) return limpo;
  if (limpo.length !== 44) return limpo;

  if (limpo.startsWith("8")) {
    const b1 = limpo.slice(0, 11);
    const b2 = limpo.slice(11, 22);
    const b3 = limpo.slice(22, 33);
    const b4 = limpo.slice(33, 44);
    return `${b1}${calcularMod10(b1)}${b2}${calcularMod10(b2)}${b3}${calcularMod10(b3)}${b4}${calcularMod10(b4)}`;
  }

  const c1 = limpo.slice(0, 4) + limpo.slice(19, 24);
  const c2 = limpo.slice(24, 34);
  const c3 = limpo.slice(34, 44);
  const dvGeral = limpo.slice(4, 5);
  const fatorEValor = limpo.slice(5, 19);

  return `${c1}${calcularMod10(c1)}${c2}${calcularMod10(c2)}${c3}${calcularMod10(c3)}${dvGeral}${fatorEValor}`;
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

  if (linha.length === 47 && !linha.startsWith("8") && !linhaDigitavelBancariaValida(linha)) {
    return null;
  }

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
    if (["6", "7", "8", "9"].includes(semDVs[2])) {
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

function normalizarOCR(texto: string): string {
  return texto
    .replace(/[OoQq]/g, "0")
    .replace(/[Iil|!]/g, "1")
    .replace(/[Zz]/g, "2")
    .replace(/[Ss]/g, "5")
    .replace(/[Gg]/g, "6")
    .replace(/[Bb]/g, "8");
}

function dataBRParaISO(dataBR: string): string | null {
  const m = dataBR.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const ano = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || ano < 2000) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function extrairVencimentoDoTexto(texto: string): string | null {
  const padroes = [
    /pagar\s+(?:este\s+documento\s+)?at[eé]\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i,
    /data\s+de\s+vencimento[\s\S]{0,80}?(\d{2}\/\d{2}\/\d{4})/i,
    /vencimento[\s\S]{0,60}?(\d{2}\/\d{2}\/\d{4})/i,
  ];
  for (const regex of padroes) {
    const m = texto.match(regex);
    if (m) {
      const iso = dataBRParaISO(m[1]);
      if (iso) return iso;
    }
  }
  return null;
}

function extrairValorDoTexto(texto: string): number | null {
  const padroes = [
    /valor\s+a\s+recolher[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /total\s+da\s+guia[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*[,\.]\d{2})/i,
    /valor\s+total\s+do\s+documento[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /valor\s+do\s+documento[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /valor\s+cobrado[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /valor\s+total[\s\S]{0,80}?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /valor\s*:\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /r\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/i,
  ];
  for (const regex of padroes) {
    const m = texto.match(regex);
    if (m) {
      const bruto = m[1].includes(",")
        ? m[1].replace(/\./g, "").replace(",", ".")
        : m[1];
      const num = Number(bruto);
      if (Number.isFinite(num) && num > 0) return Math.round(num * 100) / 100;
    }
  }
  return null;
}

function extrairBeneficiarioDoTexto(texto: string): string | null {
  for (const item of APELIDOS_CEDENTES) {
    if (item.termo.test(texto)) return item.nome;
  }
  const matchCedente = texto.match(
    /(?:cedente|benefici[aá]rio)\s*:?\s*([A-ZÀ-Ú0-9][A-Za-zÀ-ÿ0-9\s\.\-&\/]{3,55}?)(?=\s+(?:vencimento|ag[eê]ncia|cnpj|cpf|data|local|nosso|n[uú]mero|\d{2}\/\d{2}\/\d{4}))/i
  );
  if (matchCedente && matchCedente[1]) {
    const limpo = matchCedente[1].trim();
    if (!/protego/i.test(limpo) && limpo.length >= 3) return limpo;
  }
  return null;
}

function extrairPixCopiaECola(texto: string): string {
  const m = texto.match(/(000201[0-9A-Za-z\.\-\/\*:+@\s]{30,350})/);
  if (!m) return "";
  return m[1].replace(/\s+/g, "").trim();
}

export function extrairBoletoDeTexto(texto: string): DadosBoletoLido | null {
  const limpo = normalizarOCR(texto);

  const regexBancario =
    /\d{5}[\.\s-]?\d{5}[\.\s-]*\d{5}[\.\s-]?\d{6}[\.\s-]*\d{5}[\.\s-]?\d{6}[\.\s-]*\d[\.\s-]*\d{14}/g;
  const regexArrecadacao =
    /8\d{10}[\s-]?\d[\s-]*\d{11}[\s-]?\d[\s-]*\d{11}[\s-]?\d[\s-]*\d{11}[\s-]?\d/g;

  let achado: DadosBoletoLido | null = null;

  const matchesBancarios = limpo.match(regexBancario);
  if (matchesBancarios) {
    for (const candidato of matchesBancarios) {
      achado = decodificarBoleto(candidato);
      if (achado) break;
    }
  }

  if (!achado) {
    const matchesArrecadacao = limpo.match(regexArrecadacao);
    if (matchesArrecadacao) {
      for (const candidato of matchesArrecadacao) {
        achado = decodificarBoleto(candidato);
        if (achado) break;
      }
    }
  }

  if (!achado) {
    for (const linha of limpo.split(/\r?\n/)) {
      const digitosLinha = linha.replace(/\D/g, "");
      if (digitosLinha.length === 47 || digitosLinha.length === 48) {
        achado = decodificarBoleto(digitosLinha);
        if (achado) break;
      }
    }
  }

  const valorTexto = extrairValorDoTexto(texto);
  const vencimentoTexto = extrairVencimentoDoTexto(texto);
  const beneficiarioTexto = extrairBeneficiarioDoTexto(texto);
  const pixTexto = achado?.linhaDigitavel ? "" : extrairPixCopiaECola(texto);

  if (!achado && !valorTexto && !vencimentoTexto && !pixTexto && !beneficiarioTexto) {
    return null;
  }

  return {
    linhaDigitavel: achado?.linhaDigitavel || pixTexto,
    valor: achado?.valor ?? valorTexto,
    vencimento: achado?.vencimento ?? vencimentoTexto,
    beneficiario: beneficiarioTexto,
  };
}
export async function extrairDadosDePDF(
  file: File
): Promise<DadosBoletoLido | null> {
  try {
    const pdfjs = await import("pdfjs-dist");
    const cdnHost = "https://" + "cdn.jsdelivr.net";
    pdfjs.GlobalWorkerOptions.workerSrc = `${cdnHost}/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

    const buffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buffer }).promise;

    let textoCompleto = "";
    const maxPaginas = Math.min(pdf.numPages, 3);
    for (let p = 1; p <= maxPaginas; p++) {
      const pagina = await pdf.getPage(p);
      const conteudo = await pagina.getTextContent();
      const strings = conteudo.items.map((item) =>
        "str" in item ? item.str : ""
      );
      textoCompleto += "\n" + strings.join(" ");
    }

    const dadosTexto = extrairBoletoDeTexto(textoCompleto);
    if (
      dadosTexto &&
      (dadosTexto.linhaDigitavel || dadosTexto.valor || dadosTexto.vencimento)
    ) {
      return dadosTexto;
    }

    const pagina1 = await pdf.getPage(1);
    const viewport = pagina1.getViewport({ scale: 2.2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await pagina1.render({ canvasContext: ctx, viewport }).promise;
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", 0.94)
      );
      if (blob) {
        const imgFile = new File([blob], "pagina-pdf.jpg", {
          type: "image/jpeg",
        });
        const dadosImg = await extrairDadosDeImagem(imgFile);
        if (dadosImg) {
          return {
            ...dadosImg,
            beneficiario: dadosImg.beneficiario || dadosTexto?.beneficiario || null,
          };
        }
      }
    }

    if (dadosTexto) return dadosTexto;
  } catch (e) {
    console.error("Erro ao ler PDF:", e);
  }

  return null;
}

function gerarRecorteAmpliado(
  img: HTMLImageElement,
  inicioY: number,
  alturaPerc: number,
  rotacionar90: boolean
): string {
  const srcX = 0;
  const srcY = Math.round(img.height * inicioY);
  const srcW = img.width;
  const srcH = Math.round(img.height * alturaPerc);

  const maxLado = 2200;
  const escala = Math.min(2, maxLado / Math.max(srcW, srcH));
  const w = Math.round(srcW * escala);
  const h = Math.round(srcH * escala);

  const canvas = document.createElement("canvas");
  canvas.width = rotacionar90 ? h : w;
  canvas.height = rotacionar90 ? w : h;

  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.filter = "grayscale(1) contrast(1.75)";

  if (rotacionar90) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, srcX, srcY, srcW, srcH, -w / 2, -h / 2, w, h);
  } else {
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
  }

  return canvas.toDataURL("image/jpeg", 0.94);
}

export async function extrairDadosDeImagem(
  file: File
): Promise<DadosBoletoLido | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });

    const recortes = [
      gerarRecorteAmpliado(img, 0.58, 0.42, false),
      gerarRecorteAmpliado(img, 0.0, 0.42, false),
      gerarRecorteAmpliado(img, 0.0, 1.0, false),
      gerarRecorteAmpliado(img, 0.0, 1.0, true),
    ].filter(Boolean);

    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      await worker.setParameters({
        tessedit_char_whitelist: "0123456789.- ",
      });

      try {
        for (const dataUrl of recortes) {
          const { data } = await worker.recognize(dataUrl);
          const dadosTexto = extrairBoletoDeTexto(data.text || "");
          if (dadosTexto) return dadosTexto;
        }
      } finally {
        await worker.terminate();
      }
    } catch {
      // Segue para leitor de código de barras
    }

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const divTemp = document.createElement("div");
      divTemp.id = "leitor-temp-" + Date.now();
      divTemp.style.display = "none";
      document.body.appendChild(divTemp);

      try {
        const leitor = new Html5Qrcode(divTemp.id, false);
        for (const dataUrl of recortes) {
          try {
            const res = await fetch(dataUrl);
            const blob = await res.blob();
            const imgFile = new File([blob], "boleto.jpg", {
              type: "image/jpeg",
            });
            const resultado = await leitor.scanFile(imgFile, false);
            const dados = decodificarBoleto(resultado);
            if (dados) return dados;
          } catch {
            // Tenta próximo recorte
          }
        }
      } finally {
        divTemp.remove();
      }
    } catch {
      // Sem código legível
    }

    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
