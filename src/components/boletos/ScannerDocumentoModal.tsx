"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, RotateCw, Sparkles, X } from "lucide-react";

interface Ponto {
  x: number;
  y: number;
}

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onConcluir: (pdfFile: File, imagemRecortada: File) => void;
}

const CANTOS_INICIAIS: Ponto[] = [
  { x: 0.08, y: 0.06 },
  { x: 0.92, y: 0.06 },
  { x: 0.92, y: 0.94 },
  { x: 0.08, y: 0.94 },
];

export default function ScannerDocumentoModal({
  aberto,
  onFechar,
  onConcluir,
}: Props) {
  const [imagemUrl, setImagemUrl] = useState<string | null>(null);
  const [cantos, setCantos] = useState<Ponto[]>(CANTOS_INICIAIS);
  const [arrastandoIdx, setArrastandoIdx] = useState<number | null>(null);
  const [modoPretoBranco, setModoPretoBranco] = useState(false);
  const [processando, setProcessando] = useState(false);

  const areaRef = useRef<HTMLDivElement | null>(null);
  const inputCameraRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!aberto) {
      setImagemUrl(null);
      setCantos(CANTOS_INICIAIS);
      setArrastandoIdx(null);
      setProcessando(false);
    }
  }, [aberto]);

  function aoSelecionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imagemUrl) URL.revokeObjectURL(imagemUrl);
    setImagemUrl(URL.createObjectURL(file));
    setCantos(CANTOS_INICIAIS);
  }

  function girar90() {
    if (!imagemUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          URL.revokeObjectURL(imagemUrl);
          setImagemUrl(URL.createObjectURL(blob));
          setCantos(CANTOS_INICIAIS);
        },
        "image/jpeg",
        0.98
      );
    };
    img.src = imagemUrl;
  }

  function atualizarPosicaoCanto(clientX: number, clientY: number) {
    if (arrastandoIdx === null || !areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    setCantos((prev) =>
      prev.map((p, idx) => (idx === arrastandoIdx ? { x, y } : p))
    );
  }
  async function gerarPDFEscaneado() {
    if (!imagemUrl) return;
    setProcessando(true);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imagemUrl;
      });

      const pts = cantos.map((c) => ({
        x: c.x * img.width,
        y: c.y * img.height,
      }));

      const larguraTop = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const larguraBot = Math.hypot(pts[2].x - pts[3].x, pts[2].y - pts[3].y);
      const alturaLeft = Math.hypot(pts[3].x - pts[0].x, pts[3].y - pts[0].y);
      const alturaRight = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);

      const larguraMedia = (larguraTop + larguraBot) / 2;
      const alturaMedia = (alturaLeft + alturaRight) / 2;

      // Resolução 300 DPI (padrão scanner profissional A4: até 3200px)
      const maxDim = 3200;
      const escala = Math.min(2.5, maxDim / Math.max(larguraMedia, alturaMedia));
      const destW = Math.round(larguraMedia * escala);
      const destH = Math.round(alturaMedia * escala);

      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = img.width;
      srcCanvas.height = img.height;
      const srcCtx = srcCanvas.getContext("2d")!;
      srcCtx.drawImage(img, 0, 0);
      const srcData = srcCtx.getImageData(0, 0, img.width, img.height);

      // 1. Recorte em perspectiva em alta resolução (sem lavar cores)
      const rawCanvas = document.createElement("canvas");
      rawCanvas.width = destW;
      rawCanvas.height = destH;
      const rawCtx = rawCanvas.getContext("2d")!;
      const rawData = rawCtx.createImageData(destW, destH);

      const s = srcData.data;
      const rArr = rawData.data;
      const sw = img.width;
      const sh = img.height;

      for (let y = 0; y < destH; y++) {
        const v = y / (destH - 1);
        const leftX = pts[0].x + (pts[3].x - pts[0].x) * v;
        const leftY = pts[0].y + (pts[3].y - pts[0].y) * v;
        const rightX = pts[1].x + (pts[2].x - pts[1].x) * v;
        const rightY = pts[1].y + (pts[2].y - pts[1].y) * v;

        for (let x = 0; x < destW; x++) {
          const u = x / (destW - 1);
          const fx = leftX + (rightX - leftX) * u;
          const fy = leftY + (rightY - leftY) * u;

          const x0 = Math.min(sw - 2, Math.max(0, Math.floor(fx)));
          const y0 = Math.min(sh - 2, Math.max(0, Math.floor(fy)));
          const dx = fx - x0;
          const dy = fy - y0;

          const i00 = (y0 * sw + x0) * 4;
          const i10 = (y0 * sw + (x0 + 1)) * 4;
          const i01 = ((y0 + 1) * sw + x0) * 4;
          const i11 = ((y0 + 1) * sw + (x0 + 1)) * 4;

          const w00 = (1 - dx) * (1 - dy);
          const w10 = dx * (1 - dy);
          const w01 = (1 - dx) * dy;
          const w11 = dx * dy;

          const di = (y * destW + x) * 4;
          rArr[di] = s[i00] * w00 + s[i10] * w10 + s[i01] * w01 + s[i11] * w11;
          rArr[di + 1] =
            s[i00 + 1] * w00 +
            s[i10 + 1] * w10 +
            s[i01 + 1] * w01 +
            s[i11 + 1] * w11;
          rArr[di + 2] =
            s[i00 + 2] * w00 +
            s[i10 + 2] * w10 +
            s[i01 + 2] * w01 +
            s[i11 + 2] * w11;
          rArr[di + 3] = 255;
        }
      }
      rawCtx.putImageData(rawData, 0, 0);

      // 2. Mapa de iluminação local (igual HP Smart: remove sombra sem apagar texto fino)
      const gridW = 32;
      const gridH = 44;
      const bgCanvas = document.createElement("canvas");
      bgCanvas.width = gridW;
      bgCanvas.height = gridH;
      const bgCtx = bgCanvas.getContext("2d")!;
      bgCtx.filter = "blur(2px)";
      bgCtx.drawImage(rawCanvas, 0, 0, gridW, gridH);

      const bgUpCanvas = document.createElement("canvas");
      bgUpCanvas.width = destW;
      bgUpCanvas.height = destH;
      const bgUpCtx = bgUpCanvas.getContext("2d")!;
      bgUpCtx.drawImage(bgCanvas, 0, 0, destW, destH);
      const bgData = bgUpCtx.getImageData(0, 0, destW, destH).data;

      const outCanvas = document.createElement("canvas");
      outCanvas.width = destW;
      outCanvas.height = destH;
      const outCtx = outCanvas.getContext("2d")!;
      const outData = outCtx.createImageData(destW, destH);

      const ocrCanvas = document.createElement("canvas");
      ocrCanvas.width = destW;
      ocrCanvas.height = destH;
      const ocrCtx = ocrCanvas.getContext("2d")!;
      const ocrData = ocrCtx.createImageData(destW, destH);

      const d = outData.data;
      const o = ocrData.data;

      // 3. Normalização pelo papel local + nitidez (Unsharp Mask)
      const stride = destW * 4;
      for (let y = 0; y < destH; y++) {
        for (let x = 0; x < destW; x++) {
          const i = y * stride + x * 4;

          // Nitidez nas bordas das letras
          let r = rArr[i];
          let g = rArr[i + 1];
          let b = rArr[i + 2];
          if (x > 0 && x < destW - 1 && y > 0 && y < destH - 1) {
            const mediaR =
              (rArr[i - 4] + rArr[i + 4] + rArr[i - stride] + rArr[i + stride]) *
              0.25;
            const mediaG =
              (rArr[i - 3] + rArr[i + 5] + rArr[i - stride + 1] + rArr[i + stride + 1]) *
              0.25;
            const mediaB =
              (rArr[i - 2] + rArr[i + 6] + rArr[i - stride + 2] + rArr[i + stride + 2]) *
              0.25;
            const sharp = 0.55;
            r = r + (r - mediaR) * sharp;
            g = g + (g - mediaG) * sharp;
            b = b + (b - mediaB) * sharp;
          }

          // Divide cada canal pelo branco local daquela região da folha
          const bgR = Math.max(115, bgData[i]);
          const bgG = Math.max(115, bgData[i + 1]);
          const bgB = Math.max(115, bgData[i + 2]);

          let nr = (r / bgR) * 255;
          let ng = (g / bgG) * 255;
          let nb = (b / bgB) * 255;

          // Curva suave: branco do papel fica limpo sem afinar letras pretas
          const curva = (v: number) => {
            if (v > 234) return 255;
            const c = (v - 128) * 1.16 + 124;
            return Math.min(255, Math.max(0, Math.round(c)));
          };

          nr = curva(nr);
          ng = curva(ng);
          nb = curva(nb);

          const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
          let pb = (lum - 128) * 1.55 + 140;
          if (pb > 225) pb = 255;
          if (pb < 35) pb = 0;
          pb = Math.min(255, Math.max(0, Math.round(pb)));

          o[i] = pb;
          o[i + 1] = pb;
          o[i + 2] = pb;
          o[i + 3] = 255;

          if (modoPretoBranco) {
            d[i] = pb;
            d[i + 1] = pb;
            d[i + 2] = pb;
            d[i + 3] = 255;
          } else {
            d[i] = nr;
            d[i + 1] = ng;
            d[i + 2] = nb;
            d[i + 3] = 255;
          }
        }
      }

      outCtx.putImageData(outData, 0, 0);
      ocrCtx.putImageData(ocrData, 0, 0);

      const jpegDataUrl = outCanvas.toDataURL("image/jpeg", 0.96);

      const ocrBlob = await new Promise<Blob | null>((res) =>
        ocrCanvas.toBlob(res, "image/jpeg", 0.92)
      );
      const imgParaLeitura = new File(
        [ocrBlob || new Blob()],
        "boleto-leitura.jpg",
        { type: "image/jpeg" }
      );

      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({
        orientation: destW > destH ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margem = 5;
      const areaW = pageW - margem * 2;
      const areaH = pageH - margem * 2;

      const ratio = Math.min(areaW / destW, areaH / destH);
      const finalW = destW * ratio;
      const finalH = destH * ratio;
      const posX = (pageW - finalW) / 2;
      const posY = (pageH - finalH) / 2;

      pdf.addImage(jpegDataUrl, "JPEG", posX, posY, finalW, finalH);

      const pdfBlob = pdf.output("blob");
      const nomeArquivo = `boleto-escaneado-${Date.now()}.pdf`;
      const pdfFile = new File([pdfBlob], nomeArquivo, {
        type: "application/pdf",
      });

      onConcluir(pdfFile, imgParaLeitura);
      onFechar();
    } finally {
      setProcessando(false);
    }
  }
  if (!aberto) return null;

  const poligonoPontos = cantos
    .map((c) => `${c.x * 100},${c.y * 100}`)
    .join(" ");

  return (
    <div
      data-modal
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-2 sm:p-4"
    >
      <div className="flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Camera className="h-5 w-5 text-[#1B2B44]" />
            <span>Escanear Boleto (PDF HD)</span>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!imagemUrl ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <div className="rounded-full bg-[#1B2B44]/10 p-4 text-[#1B2B44]">
                <Camera className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <p className="font-medium text-slate-900">
                  Tire uma foto do boleto na mesa
                </p>
                <p className="text-xs text-slate-500">
                  Na próxima tela você puxa os 4 cantos para recortar as bordas e
                  gerar o PDF em alta nitidez.
                </p>
              </div>
              <button
                type="button"
                onClick={() => inputCameraRef.current?.click()}
                className="rounded-lg bg-[#1B2B44] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#131F33]"
              >
                Abrir câmera / escolher foto
              </button>
              <input
                ref={inputCameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={aoSelecionarFoto}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Arraste as 4 bolinhas até os cantos da folha:</span>
                <button
                  type="button"
                  onClick={girar90}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Girar
                </button>
              </div>

              <div
                ref={areaRef}
                onPointerMove={(e) =>
                  atualizarPosicaoCanto(e.clientX, e.clientY)
                }
                onPointerUp={() => setArrastandoIdx(null)}
                onPointerLeave={() => setArrastandoIdx(null)}
                className="relative mx-auto select-none overflow-hidden rounded-xl border border-slate-300 bg-slate-900 touch-none"
              >
                <img
                  src={imagemUrl}
                  alt="Boleto para recorte"
                  draggable={false}
                  className="block max-h-[56vh] w-full object-contain"
                />

                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <polygon
                    points={poligonoPontos}
                    fill="rgba(27, 43, 68, 0.16)"
                    stroke="#38bdf8"
                    strokeWidth="0.6"
                  />
                </svg>

                {cantos.map((canto, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Canto ${idx + 1}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setArrastandoIdx(idx);
                    }}
                    style={{
                      left: `${canto.x * 100}%`,
                      top: `${canto.y * 100}%`,
                    }}
                    className="absolute -ml-4 -mt-4 flex h-8 w-8 cursor-grab items-center justify-center rounded-full border-2 border-white bg-[#1B2B44] shadow-lg active:cursor-grabbing"
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
                  </button>
                ))}
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <Sparkles className="h-4 w-4 text-[#1B2B44]" />
                  Converter para Preto e Branco (opcional)
                </span>
                <input
                  type="checkbox"
                  checked={modoPretoBranco}
                  onChange={(e) => setModoPretoBranco(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1B2B44]"
                />
              </label>
            </div>
          )}
        </div>

        {imagemUrl && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
            <button
              type="button"
              disabled={processando}
              onClick={() => inputCameraRef.current?.click()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Tirar outra foto
            </button>
            <button
              type="button"
              disabled={processando}
              onClick={() => void gerarPDFEscaneado()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-4 py-2 text-xs font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
            >
              {processando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Recortar e Gerar PDF
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
