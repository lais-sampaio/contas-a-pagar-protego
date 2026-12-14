 "use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { decodificarBoleto, type DadosBoletoLido } from "@/lib/leitorBoleto";

interface Props {
  aberto: boolean;
  onFechar: () => void;
  onLido: (dados: DadosBoletoLido) => void;
}

export default function ScannerBoletoModal({ aberto, onFechar, onLido }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(true);
  const scannerRef = useRef<any>(null);

  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    setErro(null);
    setIniciando(true);

    async function iniciarCamera() {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (cancelado) return;

        const scanner = new Html5Qrcode("leitor-camera-boleto", {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.CODE_128,
          ],
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 290, height: 110 } },
          (textoLido) => {
            const dados = decodificarBoleto(textoLido);
            if (dados) {
              void scanner.stop().catch(() => {});
              onLido(dados);
              onFechar();
            }
          },
          () => {}
        );
        if (!cancelado) setIniciando(false);
      } catch {
        if (!cancelado) {
          setIniciando(false);
          setErro(
            "Não foi possível abrir a câmera automaticamente. Você pode selecionar uma foto do código de barras abaixo."
          );
        }
      }
    }

    void iniciarCamera();

    return () => {
      cancelado = true;
      if (scannerRef.current) {
        void scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [aberto, onFechar, onLido]);

  async function lerDeImagem(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro(null);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const leitor = new Html5Qrcode("leitor-arquivo-oculto");
      const resultado = await leitor.scanFile(file, false);
      const dados = decodificarBoleto(resultado);
      if (dados) {
        onLido(dados);
        onFechar();
      } else {
        setErro("Código lido não parece ser de um boleto válido.");
      }
    } catch {
      setErro("Não conseguimos focar o código de barras nessa foto. Tente tirar uma foto mais nítida de perto e na horizontal.");
    }
  }

  if (!aberto) return null;

  return (
    <div data-modal className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Camera className="h-5 w-5 text-[#1B2B44]" />
            <span>Escanear código de barras</span>
          </div>
          <button type="button" onClick={onFechar} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <p className="text-xs text-slate-600">
            Aponte a câmera na horizontal para o código de barras do boleto. Assim que ler, os campos serão preenchidos sozinhos.
          </p>

          <div className="relative overflow-hidden rounded-xl bg-slate-950">
            <div id="leitor-camera-boleto" className="min-h-[220px] w-full" />
            {iniciando && !erro && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white">
                <Loader2 className="h-5 w-5 animate-spin" />
                Abrindo câmera...
              </div>
            )}
          </div>

          <div id="leitor-arquivo-oculto" className="hidden" />

          {erro && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{erro}</p>}

          <div className="border-t border-slate-100 pt-3">
            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              <ImagePlus className="h-4 w-4 text-[#1B2B44]" />
              <span>Ou escolher foto do código de barras</span>
              <input type="file" accept="image/*" capture="environment" onChange={(e) => void lerDeImagem(e)} className="hidden" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
