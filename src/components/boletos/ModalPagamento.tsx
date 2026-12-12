"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import UploadArquivo from "@/components/boletos/UploadArquivo";
import { marcarComoPago } from "@/lib/actions/boletos";
import { formatarMoeda } from "@/lib/formatadores";
import {
  enviarArquivo,
  removerArquivoEnviado,
  type ArquivoEnviado,
} from "@/lib/storage";
import type { Boleto } from "@/types/boleto";

interface Props {
  boleto: Boleto;
  hoje: string;
  onClose: () => void;
}

export default function ModalPagamento({ boleto, hoje, onClose }: Props) {
  const [data, setData] = useState(hoje);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    if (!data) {
      setErro("Informe a data real do pagamento.");
      return;
    }

    setErro(null);
    setSalvando(true);
    let anexo: ArquivoEnviado | null = null;

    try {
      if (arquivo) {
        anexo = await enviarArquivo(arquivo, "comprovantes");
      }

      const resultado = await marcarComoPago(boleto.id, data, anexo);
      if (!resultado.ok) {
        if (anexo) await removerArquivoEnviado(anexo.path);
        setErro(resultado.erro);
        return;
      }
      onClose();
    } catch (e) {
      if (anexo) await removerArquivoEnviado(anexo.path);
      setErro(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal titulo="Marcar como pago" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-900">{boleto.descricao}</p>
          <p className="text-slate-600">{formatarMoeda(boleto.valor)}</p>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Data real do pagamento
          </span>
          <input
            type="date"
            value={data}
            max={hoje}
            onChange={(e) => setData(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
        </label>

        <UploadArquivo
          rotulo="Comprovante (opcional)"
          arquivo={arquivo}
          onChange={setArquivo}
        />

        {erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {erro}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={salvando}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirmar()}
            disabled={salvando}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {salvando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Confirmar pagamento
          </button>
        </div>
      </div>
    </Modal>
  );
}
