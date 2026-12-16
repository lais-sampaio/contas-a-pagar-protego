"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Loader2 } from "lucide-react";
import { marcarComoPago } from "@/lib/actions/boletos";
import { formatarMoeda } from "@/lib/formatadores";
import {
  enviarArquivo,
  removerArquivoEnviado,
  type ArquivoEnviado,
} from "@/lib/storage";
import type { Boleto } from "@/types/boleto";
import Modal from "@/components/ui/Modal";
import UploadArquivo from "@/components/boletos/UploadArquivo";
import ScannerDocumentoModal from "@/components/boletos/ScannerDocumentoModal";

interface Props {
  boleto: Boleto;
  hoje: string;
  onFechar?: () => void;
  onClose?: () => void;
}

export default function ModalPagamento({
  boleto,
  hoje,
  onFechar,
  onClose,
}: Props) {
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [scannerAberto, setScannerAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function fecharModal() {
    if (typeof onFechar === "function") onFechar();
    else if (typeof onClose === "function") onClose();
  }

  async function confirmar() {
    if (!dataPagamento) {
      setErro("Informe a data real do pagamento.");
      return;
    }

    setErro(null);
    setSalvando(true);
    let enviado: ArquivoEnviado | null = null;

    try {
      if (arquivo) {
        enviado = await enviarArquivo(arquivo, "comprovantes");
      }

      const resultado = await marcarComoPago(
        boleto.id,
        dataPagamento,
        enviado
      );

      if (!resultado.ok) {
        if (enviado) await removerArquivoEnviado(enviado.path);
        setErro(resultado.erro);
        return;
      }

      fecharModal();
    } catch (e) {
      if (enviado) await removerArquivoEnviado(enviado.path);
      setErro(
        e instanceof Error ? e.message : "Erro ao registrar o pagamento."
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Modal titulo="Marcar como pago" onFechar={fecharModal}>
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
            <p className="font-semibold text-slate-900">{boleto.descricao}</p>
            <p className="text-slate-600">{formatarMoeda(boleto.valor)}</p>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Data real do pagamento
            </span>
            <input
              type="date"
              value={dataPagamento}
              onChange={(e) => setDataPagamento(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1B2B44] focus:ring-2 focus:ring-slate-200"
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">
                Comprovante (opcional)
              </span>
              <button
                type="button"
                onClick={() => setScannerAberto(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1B2B44] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#131F33]"
              >
                <Camera className="h-3.5 w-3.5" />
                Escanear comprovante
              </button>
            </div>

            <UploadArquivo
              rotulo="Selecionar PDF ou foto do comprovante"
              arquivo={arquivo}
              onChange={setArquivo}
            />
          </div>

          {erro && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={salvando}
              onClick={fecharModal}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={salvando}
              onClick={() => void confirmar()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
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

      <ScannerDocumentoModal
        aberto={scannerAberto}
        onFechar={() => setScannerAberto(false)}
        onConcluir={(pdfFile) => {
          setArquivo(pdfFile);
          setScannerAberto(false);
        }}
      />
    </>
  );
}
