"use client";

import { useRef, useState } from "react";
import { differenceInCalendarDays } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Loader2,
  Paperclip,
  Trash2,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TIPOS_PERMITIDOS } from "@/lib/constantes";
import {
  anexarArquivo,
  desfazerPagamento,
  excluirBoleto,
  transferirParaDiaUtil,
  type ResultadoAcao,
} from "@/lib/actions/boletos";
import {
  deISO,
  ehFimDeSemana,
  proximoDiaUtil,
  situacaoBoleto,
} from "@/lib/datas";
import { formatarDataBR, formatarMoeda } from "@/lib/formatadores";
import {
  enviarArquivo,
  removerArquivoEnviado,
  type ArquivoEnviado,
} from "@/lib/storage";
import type { Boleto } from "@/types/boleto";
import Modal from "@/components/ui/Modal";
import ModalPagamento from "@/components/boletos/ModalPagamento";
import ModalTransferir from "@/components/boletos/ModalTransferir";

interface Props {
  boleto: Boleto;
  hoje: string;
}

const botaoBase =
  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-60";
const botaoVerde = `${botaoBase} bg-emerald-600 text-white hover:bg-emerald-700`;
const botaoAmbar = `${botaoBase} bg-amber-500 text-white hover:bg-amber-600`;
const botaoContorno = `${botaoBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const botaoLeve = `${botaoBase} text-slate-600 hover:bg-slate-100`;

export default function CardBoleto({ boleto, hoje }: Props) {
  const inputBoleto = useRef<HTMLInputElement>(null);
  const inputComprovante = useRef<HTMLInputElement>(null);

  const [modalPagamento, setModalPagamento] = useState(false);
  const [modalTransferir, setModalTransferir] = useState(false);
  const [modalExcluir, setModalExcluir] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const situacao = situacaoBoleto(boleto, hoje);
  const pago = situacao === "pago";
  const atrasado = situacao === "atrasado";
  const fimDeSemana = ehFimDeSemana(boleto.data_pagamento_prevista);
  const fdsPendente = !pago && fimDeSemana;
  const podeUmClique = fdsPendente && boleto.data_pagamento_prevista >= hoje;
  const proximoUtil = proximoDiaUtil(boleto.data_pagamento_prevista);
  const foiTransferido =
    boleto.data_pagamento_prevista !== boleto.data_vencimento;

  const urlArquivo = (tipo: "boleto" | "comprovante", baixar = false) =>
    `/api/boletos/${boleto.id}/arquivo?tipo=${tipo}${baixar ? "&baixar=1" : ""}`;

  async function executar(nome: string, acao: () => Promise<ResultadoAcao>) {
    setErro(null);
    setOcupado(nome);
    try {
      const resultado = await acao();
      if (!resultado.ok) setErro(resultado.erro);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setOcupado(null);
    }
  }

  async function anexar(tipo: "boleto" | "comprovante", arquivo?: File) {
    if (!arquivo) return;
    setErro(null);
    setOcupado(`anexar-${tipo}`);
    let enviado: ArquivoEnviado | null = null;

    try {
      enviado = await enviarArquivo(
        arquivo,
        tipo === "boleto" ? "boletos" : "comprovantes"
      );
      const resultado = await anexarArquivo(boleto.id, tipo, enviado);
      if (!resultado.ok) {
        await removerArquivoEnviado(enviado.path);
        setErro(resultado.erro);
      }
    } catch (e) {
      if (enviado) await removerArquivoEnviado(enviado.path);
      setErro(e instanceof Error ? e.message : "Erro ao anexar arquivo.");
    } finally {
      setOcupado(null);
    }
  }

  async function copiarCodigo() {
    if (!boleto.codigo_barras) return;
    try {
      await navigator.clipboard.writeText(boleto.codigo_barras);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione e copie manualmente.");
    }
  }

  async function confirmarExclusao() {
    await executar("excluir", () => excluirBoleto(boleto.id));
    setModalExcluir(false);
  }

  const diasAtraso = atrasado
    ? differenceInCalendarDays(deISO(hoje), deISO(boleto.data_pagamento_prevista))
    : 0;

  return (
    <article
      className={cn(
        "rounded-xl border bg-white p-4 shadow-sm",
        atrasado
          ? "border-red-300"
          : fdsPendente
            ? "border-amber-300"
            : "border-slate-200"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">
            {boleto.descricao}
          </h3>
          {boleto.fornecedor && (
            <p className="truncate text-sm text-slate-500">
              {boleto.fornecedor}
            </p>
          )}
        </div>
        <p className="shrink-0 text-base font-semibold text-slate-900">
          {formatarMoeda(boleto.valor)}
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {pago && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Pago
          </span>
        )}
        {atrasado && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
            <AlertCircle className="h-3 w-3" /> Vencido há {diasAtraso}{" "}
            {diasAtraso === 1 ? "dia" : "dias"}
          </span>
        )}
        {!pago && !atrasado && (
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700">
            Pendente
          </span>
        )}
        {fdsPendente && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            <AlertTriangle className="h-3 w-3" /> Fim de semana
          </span>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-slate-500">Vencimento original</dt>
          <dd className="font-medium text-slate-800">
            {formatarDataBR(boleto.data_vencimento)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">
            {pago ? "Pago em" : "Pagamento previsto"}
          </dt>
          <dd className="font-medium text-slate-800">
            {pago && boleto.data_pagamento_real
              ? formatarDataBR(boleto.data_pagamento_real)
              : formatarDataBR(boleto.data_pagamento_prevista)}
            {!pago && foiTransferido && (
              <span className="ml-1 font-normal text-slate-500">
                (transferido)
              </span>
            )}
          </dd>
        </div>
      </dl>

      {boleto.codigo_barras && (
        <button
          type="button"
          onClick={() => void copiarCodigo()}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-100"
          title="Copiar linha digitável"
        >
          <span className="truncate font-mono">{boleto.codigo_barras}</span>
          {copiado ? (
            <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <Copy className="h-4 w-4 shrink-0" />
          )}
        </button>
      )}

      {boleto.observacoes && (
        <p className="mt-2 text-xs text-slate-500">{boleto.observacoes}</p>
      )}

      {erro && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}

      {/* AÇÕES PRINCIPAIS */}
      <div className="mt-3 flex flex-wrap gap-2">
        {!pago && (
          <>
            <button
              type="button"
              onClick={() => setModalPagamento(true)}
              disabled={ocupado !== null}
              className={botaoVerde}
            >
              <CheckCircle2 className="h-4 w-4" />
              Marcar como pago
            </button>

            {podeUmClique && (
              <button
                type="button"
                onClick={() =>
                  void executar("transferir", () =>
                    transferirParaDiaUtil(boleto.id)
                  )
                }
                disabled={ocupado !== null}
                className={botaoAmbar}
              >
                {ocupado === "transferir" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarClock className="h-4 w-4" />
                )}
                Transferir para dia útil ({formatarDataBR(proximoUtil)})
              </button>
            )}

            <button
              type="button"
              onClick={() => setModalTransferir(true)}
              disabled={ocupado !== null}
              className={botaoContorno}
            >
              <ArrowRightLeft className="h-4 w-4" />
              {podeUmClique ? "Escolher data" : "Transferir data"}
            </button>
          </>
        )}

        {pago && (
          <button
            type="button"
            onClick={() =>
              void executar("desfazer", () => desfazerPagamento(boleto.id))
            }
            disabled={ocupado !== null}
            className={botaoContorno}
          >
            {ocupado === "desfazer" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Undo2 className="h-4 w-4" />
            )}
            Desfazer pagamento
          </button>
        )}
      </div>

      {/* ARQUIVOS E EXCLUSÃO */}
      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
        {boleto.boleto_path ? (
          <>
            <a
              href={urlArquivo("boleto")}
              target="_blank"
              rel="noopener noreferrer"
              className={botaoLeve}
            >
              <Eye className="h-4 w-4" />
              Ver boleto
            </a>
            <a href={urlArquivo("boleto", true)} className={botaoLeve}>
              <Download className="h-4 w-4" />
              Baixar
            </a>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputBoleto.current?.click()}
            disabled={ocupado !== null}
            className={botaoLeve}
          >
            {ocupado === "anexar-boleto" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            Anexar boleto
          </button>
        )}

        {pago &&
          (boleto.comprovante_path ? (
            <>
              <a
                href={urlArquivo("comprovante")}
                target="_blank"
                rel="noopener noreferrer"
                className={botaoLeve}
              >
                <Eye className="h-4 w-4" />
                Ver comprovante
              </a>
              <a href={urlArquivo("comprovante", true)} className={botaoLeve}>
                <Download className="h-4 w-4" />
                Baixar
              </a>
            </>
          ) : (
            <button
              type="button"
              onClick={() => inputComprovante.current?.click()}
              disabled={ocupado !== null}
              className={botaoLeve}
            >
              {ocupado === "anexar-comprovante" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-4 w-4" />
              )}
              Anexar comprovante
            </button>
          ))}

        <button
          type="button"
          onClick={() => setModalExcluir(true)}
          disabled={ocupado !== null}
          className={`${botaoLeve} ml-auto text-red-600 hover:bg-red-50`}
        >
          <Trash2 className="h-4 w-4" />
          Excluir
        </button>
      </div>

      <input
        ref={inputBoleto}
        type="file"
        accept={TIPOS_PERMITIDOS.join(",")}
        className="hidden"
        onChange={(e) => {
          void anexar("boleto", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={inputComprovante}
        type="file"
        accept={TIPOS_PERMITIDOS.join(",")}
        className="hidden"
        onChange={(e) => {
          void anexar("comprovante", e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {modalPagamento && (
        <ModalPagamento
          boleto={boleto}
          hoje={hoje}
          onClose={() => setModalPagamento(false)}
        />
      )}
      {modalTransferir && (
        <ModalTransferir
          boleto={boleto}
          hoje={hoje}
          onClose={() => setModalTransferir(false)}
        />
      )}
      {modalExcluir && (
        <Modal titulo="Excluir boleto" onClose={() => setModalExcluir(false)}>
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Excluir <strong>{boleto.descricao}</strong> (
              {formatarMoeda(boleto.valor)})? Os arquivos anexados também serão
              apagados e isso não pode ser desfeito.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalExcluir(false)}
                disabled={ocupado === "excluir"}
                className={botaoContorno}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarExclusao()}
                disabled={ocupado === "excluir"}
                className={`${botaoBase} bg-red-600 text-white hover:bg-red-700`}
              >
                {ocupado === "excluir" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Excluir
              </button>
            </div>
          </div>
        </Modal>
      )}
    </article>
  );
}
