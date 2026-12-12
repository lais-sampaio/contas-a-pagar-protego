"use client";

import { useState } from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { transferirData } from "@/lib/actions/boletos";
import { ehFimDeSemana, proximoDiaUtil } from "@/lib/datas";
import { formatarDataBR } from "@/lib/formatadores";
import type { Boleto } from "@/types/boleto";

interface Props {
  boleto: Boleto;
  hoje: string;
  onClose: () => void;
}

function sugerirData(prevista: string, hoje: string): string {
  if (prevista < hoje) {
    // já passou: sugere hoje (se for dia útil) ou o próximo dia útil
    return ehFimDeSemana(hoje) ? proximoDiaUtil(hoje) : hoje;
  }
  return proximoDiaUtil(prevista);
}

export default function ModalTransferir({ boleto, hoje, onClose }: Props) {
  const sugestao = sugerirData(boleto.data_pagamento_prevista, hoje);

  const [data, setData] = useState(sugestao);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const depoisDoVencimento = data > boleto.data_vencimento;
  const noPrazoDeFimDeSemana =
    depoisDoVencimento &&
    ehFimDeSemana(boleto.data_vencimento) &&
    data <= proximoDiaUtil(boleto.data_vencimento);

  async function confirmar() {
    if (!data) {
      setErro("Escolha uma data.");
      return;
    }
    if (data === boleto.data_pagamento_prevista) {
      setErro("Escolha uma data diferente da atual.");
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      const resultado = await transferirData(boleto.id, data);
      if (!resultado.ok) {
        setErro(resultado.erro);
        return;
      }
      onClose();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal titulo="Transferir data de pagamento" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-900">{boleto.descricao}</p>
          <p className="text-slate-600">
            Vencimento original:{" "}
            <strong>{formatarDataBR(boleto.data_vencimento)}</strong> (não será
            alterado)
          </p>
          <p className="text-slate-600">
            Pagamento previsto atual:{" "}
            <strong>{formatarDataBR(boleto.data_pagamento_prevista)}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setData(sugestao)}
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
        >
          <CalendarClock className="h-4 w-4" />
          Usar dia útil sugerido ({formatarDataBR(sugestao)})
        </button>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Nova data de pagamento
          </span>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
        </label>

        {data && ehFimDeSemana(data) && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Essa data cai em fim de semana.
          </p>
        )}
        {noPrazoDeFimDeSemana && (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Como o vencimento cai em fim de semana, em geral o boleto pode ser
            pago no próximo dia útil sem juros (confira se não há feriado).
          </p>
        )}
        {depoisDoVencimento && !noPrazoDeFimDeSemana && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Essa data é depois do vencimento original. O banco pode cobrar
            juros e multa.
          </p>
        )}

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
            {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
            Transferir
          </button>
        </div>
      </div>
    </Modal>
  );
}
