"use client";

import { useRef } from "react";
import { Camera, FileText, Paperclip, X } from "lucide-react";

interface UploadArquivoProps {
  rotulo?: string;
  label?: string;
  arquivo?: File | null;
  arquivoAtualNome?: string | null;
  onChange?: (file: File | null) => void;
  onSelecionarArquivo?: (file: File | null) => void;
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
  onAbrirScanner,
}: UploadArquivoProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const textoLabel = rotulo || label || "Selecionar PDF ou imagem";
  const nomeExibido = arquivo ? arquivo.name : arquivoAtualNome || null;

  function notificarMudanca(file: File | null) {
    if (typeof onChange === "function") onChange(file);
    if (typeof onSelecionarArquivo === "function") onSelecionarArquivo(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    notificarMudanca(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/*"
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

          {typeof onAbrirScanner === "function" && (
            <button
              type="button"
              onClick={onAbrirScanner}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B2B44] px-3.5 py-3 text-sm font-medium text-white hover:bg-[#131F33]"
            >
              <Camera className="h-4 w-4" />
              <span>Escanear</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
