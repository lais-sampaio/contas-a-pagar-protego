"use client";

import { useRef, useState } from "react";
import { differenceInCalendarDays } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Loader2,
  Paperclip,
  Pencil,
  Share2,
  Trash2,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TIPOS_PERMITIDOS } from "@/lib/constantes";
import {
  anexarArquivo,
  desfazerPagamento,
  editarBoleto,
  excluirBoleto,
  transferirParaDiaUtil,
  type ResultadoAcao,
} from "@/lib/actions/boletos";
import { compartilharBoletoWhatsapp } from "@/lib/compartilharWhatsapp";
import {
  deISO,
  ehFimDeSemana,
  nomeFeriado,
  proximoDiaUtil,
  situacaoBoleto,
} from "@/lib/datas";
import { formatarDataBR, formatarMoeda, parseMoeda } from "@/lib/formatadores";
import {
  enviarArquivo,
  removerArquivoEnviado,
  type ArquivoEnviado,
} from "@/lib/storage";
import type { Boleto, FormaPagamento } from "@/types/boleto";
import Modal from "@/components/ui/Modal";
import ModalPagamento from "@/components/boletos/ModalPagamento";
import ModalTransferir from "@/components/boletos/ModalTransferir";
import ScannerDocumentoModal from "@/components/boletos/ScannerDocumentoModal";

interface Props {
  boleto: Boleto;
  hoje: string;
}

const ROTULO_FORMA: Record<FormaPagamento, string> = {
  boleto: "Boleto",
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};

const botaoBase =
  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-60";
const botaoVerde = `${botaoBase} bg-emerald-600 text-white hover:bg-emerald-700`;
const botaoAmbar = `${botaoBase} bg-amber-500 text-white hover:bg-amber-600`;
const botaoContorno = `${botaoBase} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const botaoLeve = `${botaoBase} text-slate-600 hover:bg-slate-100`;
const inputClasse =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1B2B44] focus:ring-2 focus:ring-slate-200";

function formatarValorInput(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function CardBoleto({ boleto, hoje }: Props) {
  const inputBoleto = useRef<HTMLInputElement>(null);
  const inputComprovante = useRef<HTMLInputElement>(null);

  const [modalPagamento, setModalPagamento] = useState(false);
  const [modalTransferir, setModalTransferir] = useState(false);
  const [modalExcluir, setModalExcluir] = useState(false);
  const [modalEditar, setModalEditar] = useState(false);
  const [scannerTipo, setScannerTipo] = useState<
    "boleto" | "comprovante" | null
  >(null);

  const [descricaoEdit, setDescricaoEdit] = useState(boleto.descricao);
  const [fornecedorEdit, setFornecedorEdit] = useState(boleto.fornecedor ?? "");
  const [valorEdit, setValorEdit] = useState(formatarValorInput(boleto.valor));
  const [formaEdit, setFormaEdit] = useState<FormaPagamento>(
    boleto.forma_pagamento ?? "boleto"
  );
  const [codigoEdit, setCodigoEdit] = useState(boleto.codigo_barras ?? "");
  const [obsEdit, setObsEdit] = useState(boleto.observacoes ?? "");

  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const situacao = situacaoBoleto(boleto, hoje);
  const pago = situacao === "pago";
  const atrasado = situacao === "atrasado";
  const feriadoNome = nomeFeriado(boleto.data_pagamento_prevista);
  const diaNaoUtil = ehFimDeSemana(boleto.data_pagamento_prevista);
  const naoUtilPendente = !pago && diaNaoUtil;
  const podeUmClique = naoUtilPendente && boleto.data_pagamento_prevista >= hoje;
  const proximoUtil = proximoDiaUtil(boleto.data_pagamento_prevista);
  const foiTransferido =
    boleto.data_pagamento_prevista !== boleto.data_vencimento;
  const formaAtual: FormaPagamento = boleto.forma_pagamento ?? "boleto";

  const urlArquivo = (tipo: "boleto" | "comprovante", baixar = false) =>
    `/api/boletos/${boleto.id}/arquivo?tipo=${tipo}${baixar ? "&baixar=1" : ""}`;

  function abrirEdicao() {
    setErro(null);
    setDescricaoEdit(boleto.descricao);
    setFornecedorEdit(boleto.fornecedor ?? "");
    setValorEdit(formatarValorInput(boleto.valor));
    setFormaEdit(boleto.forma_pagamento ?? "boleto");
    setCodigoEdit(boleto.codigo_barras ?? "");
    setObsEdit(boleto.observacoes ?? "");
    setModalEditar(true);
  }

  async function salvarEdicao() {
    const valorNumero = parseMoeda(valorEdit);
    if (!descricaoEdit.trim()) {
      setErro("Informe a descrição do boleto.");
      return;
    }
    if (valorNumero === null || valorNumero < 0) {
      setErro("Informe um valor válido, por exemplo 1.250,90.");
      return;
    }
    setErro(null);
    setOcupado("editar");
    try {
      const resultado = await editarBoleto(boleto.id, {
        descricao: descricaoEdit,
        fornecedor: fornecedorEdit,
        valor: valorNumero,
        forma_pagamento: formaEdit,
        codigo_barras: codigoEdit,
        observacoes: obsEdit,
      });
      if (!resultado.ok) {
        setErro(resultado.erro);
      } else {
        setModalEditar(false);
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar edição.");
    } finally {
      setOcupado(null);
    }
  }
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

  async function compartilhar() {
    setErro(null);
    setOcupado("compartilhar");
    try {
      await compartilharBoletoWhatsapp(boleto);
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Não foi possível compartilhar."
      );
    } finally {
      setOcupado(null);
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
          : naoUtilPendente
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
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {ROTULO_FORMA[formaAtual]}
        </span>
        {naoUtilPendente && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            <AlertTriangle className="h-3 w-3" />{" "}
            {feriadoNome ? `Feriado (${feriadoNome})` : "Fim de semana"}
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
                  void executar("dia-util", () =>
                    transferirParaDiaUtil(boleto.id)
                  )
                }
                disabled={ocupado !== null}
                className={botaoAmbar}
              >
                {ocupado === "dia-util" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarClock className="h-4 w-4" />
                )}
                Mover p/ {formatarDataBR(proximoUtil)}
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalTransferir(true)}
              disabled={ocupado !== null}
              className={botaoContorno}
            >
              <ArrowRightLeft className="h-4 w-4" />
              Transferir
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

        <button
          type="button"
          onClick={() => void compartilhar()}
          disabled={ocupado !== null}
          className={`${botaoBase} border border-emerald-600 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}
        >
          {ocupado === "compartilhar" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Share2 className="h-4 w-4" />
          )}
          WhatsApp
        </button>

        <button
          type="button"
          onClick={abrirEdicao}
          disabled={ocupado !== null}
          className={botaoContorno}
        >
          <Pencil className="h-4 w-4" />
          Editar
        </button>

        <button
          type="button"
          onClick={() => setModalExcluir(true)}
          disabled={ocupado !== null}
          className={`${botaoLeve} text-red-600 hover:bg-red-50`}
        >
          <Trash2 className="h-4 w-4" />
          Excluir
        </button>
      </div>

      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
        <input
          ref={inputBoleto}
          type="file"
          accept={TIPOS_PERMITIDOS}
          className="hidden"
          onChange={(e) => {
            const arq = e.target.files?.[0];
            e.target.value = "";
            void anexar("boleto", arq);
          }}
        />
        <input
          ref={inputComprovante}
          type="file"
          accept={TIPOS_PERMITIDOS}
          className="hidden"
          onChange={(e) => {
            const arq = e.target.files?.[0];
            e.target.value = "";
            void anexar("comprovante", arq);
          }}
        />

        {(["boleto", "comprovante"] as const).map((tipo) => {
          const path =
            tipo === "boleto" ? boleto.boleto_path : boleto.comprovante_path;
          const rotulo = tipo === "boleto" ? "Boleto / Nota" : "Comprovante";
          const refInput = tipo === "boleto" ? inputBoleto : inputComprovante;
          const carregando = ocupado === `anexar-${tipo}`;

          return (
            <div
              key={tipo}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2"
            >
              <span className="font-medium text-slate-700">{rotulo}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {path && (
                  <>
                    <a
                      href={urlArquivo(tipo, false)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver
                    </a>
                    <a
                      href={urlArquivo(tipo, true)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar
                    </a>
                  </>
                )}
                <button
                  type="button"
                  disabled={ocupado !== null}
                  onClick={() => setScannerTipo(tipo)}
                  className="inline-flex items-center gap-1 rounded-md bg-[#1B2B44] px-2 py-1 font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Escanear
                </button>
                <button
                  type="button"
                  disabled={ocupado !== null}
                  onClick={() => refInput.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  {carregando ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Paperclip className="h-3.5 w-3.5" />
                  )}
                  {path ? "Trocar" : "Anexar"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {modalPagamento && (
        <ModalPagamento
          boleto={boleto}
          hoje={hoje}
          onFechar={() => setModalPagamento(false)}
        />
      )}

      {modalTransferir && (
        <ModalTransferir
          boleto={boleto}
          onFechar={() => setModalTransferir(false)}
        />
      )}

      {modalExcluir && (
        <Modal
          titulo="Excluir lançamento"
          onFechar={() => setModalExcluir(false)}
        >
          <p className="text-sm text-slate-600">
            Tem certeza que deseja excluir{" "}
            <strong className="text-slate-900">{boleto.descricao}</strong>? Os
            arquivos anexados também serão removidos.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalExcluir(false)}
              className={botaoContorno}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={ocupado === "excluir"}
              onClick={() => void confirmarExclusao()}
              className={`${botaoBase} bg-red-600 text-white hover:bg-red-700`}
            >
              {ocupado === "excluir" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Excluir
            </button>
          </div>
        </Modal>
      )}

      {modalEditar && (
        <Modal
          titulo="Editar lançamento"
          onFechar={() => setModalEditar(false)}
        >
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Descrição *
              </span>
              <input
                value={descricaoEdit}
                onChange={(e) => setDescricaoEdit(e.target.value)}
                className={inputClasse}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Fornecedor
              </span>
              <input
                value={fornecedorEdit}
                onChange={(e) => setFornecedorEdit(e.target.value)}
                className={inputClasse}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Valor (R$) *
                </span>
                <input
                  value={valorEdit}
                  onChange={(e) => setValorEdit(e.target.value)}
                  inputMode="decimal"
                  className={inputClasse}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Forma de pagamento
                </span>
                <select
                  value={formaEdit}
                  onChange={(e) =>
                    setFormaEdit(e.target.value as FormaPagamento)
                  }
                  className={inputClasse}
                >
                  <option value="boleto">Boleto</option>
                  <option value="pix">Pix</option>
                  <option value="cartao">Cartão</option>
                  <option value="dinheiro">Dinheiro</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Linha digitável / código
              </span>
              <input
                value={codigoEdit}
                onChange={(e) => setCodigoEdit(e.target.value)}
                className={inputClasse}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Observações
              </span>
              <textarea
                rows={2}
                value={obsEdit}
                onChange={(e) => setObsEdit(e.target.value)}
                className={inputClasse}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalEditar(false)}
                className={botaoContorno}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={ocupado === "editar"}
                onClick={() => void salvarEdicao()}
                className={`${botaoBase} bg-[#1B2B44] text-white hover:bg-[#131F33]`}
              >
                {ocupado === "editar" && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Salvar alterações
              </button>
            </div>
          </div>
        </Modal>
      )}

      <ScannerDocumentoModal
        aberto={scannerTipo !== null}
        onFechar={() => setScannerTipo(null)}
        onConcluir={(pdfFile) => {
          const destino = scannerTipo ?? "boleto";
          setScannerTipo(null);
          void anexar(destino, pdfFile);
        }}
      />
    </article>
  );
}
