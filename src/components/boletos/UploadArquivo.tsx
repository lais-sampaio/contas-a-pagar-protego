"use client";

import { useRef, useState } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { TAMANHO_MAXIMO, TIPOS_PERMITIDOS } from "@/lib/constantes";
import { validarArquivo } from "@/lib/storage";

interface Props {
  rotulo: string;
  arquivo: File | null;
  onChange: (arquivo: File | null) => void;
}

export default function UploadArquivo({ rotulo, arquivo, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);

  function receber(file: File | undefined) {
    if (!file) return;
    const problema = validarArquivo(file);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    onChange(file);
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </span>

      {arquivo ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="truncate text-sm text-emerald-900">
              {arquivo.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            aria-label="Remover arquivo"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            receber(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 py-5 text-sm transition ${
            arrastando
              ? "border-emerald-500 bg-emerald-50"
              : "border-slate-300 bg-white hover:border-emerald-400"
          }`}
        >
          <Paperclip className="h-5 w-5 text-slate-400" />
          <span className="text-slate-700">
            Clique ou arraste o arquivo aqui
          </span>
          <span className="text-xs text-slate-500">
            PDF, PNG, JPG ou WEBP, até {TAMANHO_MAXIMO / 1024 / 1024} MB
          </span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={TIPOS_PERMITIDOS.join(",")}
        className="hidden"
        onChange={(e) => {
          receber(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {erro && <p className="mt-1 text-sm text-red-600">{erro}</p>}
    </div>
  );
}
