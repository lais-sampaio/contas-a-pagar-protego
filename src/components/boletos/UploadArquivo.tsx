"use client";

import { useRef, useState } from "react";
import { Camera, FileText, Paperclip, X } from "lucide-react";
import ScannerDocumentoModal from "./ScannerDocumentoModal";

interface UploadArquivoProps {
  rotulo?: string;
  label?: string;
  arquivo?: File | null;
  arquivoAtualNome?: string | null;
  onChange?: (file: File | null, imagemLeitura?: File) => void;
  onSelecionarArquivo?: (file: File | null, imagemLeitura?: File) => void;
  multiplos?: boolean;
  onSelecionarVariosArquivos?: (files: File[]) => void;
  permitirScanner?: boolean;
  tituloScanner?: string;
  prefixoScanner?: string;
  onAbrirScanner?: () => void;
}

export default function UploadArquivo({
  rotulo,
  label,
  arquivo,
  arquivoAtualNome,
  onChange,
  onSelecionarArquivo,
  multiplos = false,
  onSelecionarVariosArquivos,
  permitirScanner = false,
  tituloScanner = "Escanear Documento (PDF HD)",
  prefixoScanner = "documento-escaneado",
  onAbrirScanner,
}: UploadArquivoProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [scannerAberto, setScannerAberto] = useState(false);

  const textoLabel = rotulo || label || "Selecionar PDF ou imagem";
  const nomeExibido = arquivo ? arquivo.name : arquivoAtualNome || null;

  function notificarMudanca(file: File | null, imagemLeitura?: File) {
    if (typeof onChange === "function") onChange(file, imagemLeitura);
    if (typeof onSelecionarArquivo === "function") {
      onSelecionarArquivo(file, imagemLeitura);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const lista = Array.from(e.target.files || []);
    e.target.value = "";

    if (lista.length === 0) return;

    if (multiplos && lista.length > 1 && typeof onSelecionarVariosArquivos === "function") {
      onSelecionarVariosArquivos(lista);
      return;
    }

    notificarMudanca(lista[0]);
  }

  function abrirScanner() {
    if (typeof onAbrirScanner === "function") {
      onAbrirScanner();
    } else {
      setScannerAberto(true);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
        multiple={multiplos}
        onChange={handleFileChange}
        className="hidden"
      />

      {nomeExibido ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm">
          <div className="flex min-w-0 items-center gap-2 text-slate-800">
            <FileText className="h-4 w-4 shrink-0 text-blue-600" />
            <span className="truncate font-medium">{nomeExibido}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
            >
              Trocar
            </button>
            <button
              type="button"
              onClick={() => notificarMudanca(null)}
              aria-label="Remover arquivo"
              className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-700"
          >
            <Paperclip className="h-4 w-4 shrink-0" />
            <span>{textoLabel}</span>
          </button>

          {(permitirScanner || typeof onAbrirScanner === "function") && (
            <button
              type="button"
              onClick={abrirScanner}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B2B44] px-3.5 py-3 text-sm font-medium text-white hover:bg-[#131F33]"
            >
              <Camera className="h-4 w-4" />
              <span>Escanear</span>
            </button>
          )}
        </div>
      )}

      {permitirScanner && (
        <ScannerDocumentoModal
          aberto={scannerAberto}
          onFechar={() => setScannerAberto(false)}
          onConcluir={(pdfFile, imagemRecortada) => {
            notificarMudanca(pdfFile, imagemRecortada);
          }}
          titulo={tituloScanner}
          prefixoArquivo={prefixoScanner}
        />
      )}
    </div>
  );
}
