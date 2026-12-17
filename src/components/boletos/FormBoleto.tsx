"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getDay } from "date-fns";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Files,
  Loader2,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { criarBoleto } from "@/lib/actions/boletos";
import { deISO, ehFimDeSemana, proximoDiaUtil } from "@/lib/datas";
import { formatarDataBR, nomeDiaSemana, parseMoeda } from "@/lib/formatadores";
import {
  decodificarBoleto,
  extrairDadosDeImagem,
  extrairDadosDePDF,
  type DadosBoletoLido,
} from "@/lib/leitorBoleto";
import { enviarArquivo, removerArquivoEnviado } from "@/lib/storage";
import type { FormaPagamento } from "@/types/boleto";
import UploadArquivo from "@/components/boletos/UploadArquivo";
import ScannerDocumentoModal from "@/components/boletos/ScannerDocumentoModal";

const inputClasse =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1B2B44] focus:ring-2 focus:ring-slate-200";

function formatarValorInput(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function nomeLimpoArquivo(nome: string): string {
  return nome
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

interface ItemLote {
  id: string;
  arquivo: File;
  descricao: string;
  fornecedor: string;
  valor: string;
  formaPagamento: FormaPagamento;
  vencimento: string;
  codigo: string;
  observacoes: string;
  agendarDiaUtil: boolean;
  lidoAuto: boolean;
}

export default function FormBoleto({
  vencimentoInicial = "",
}: {
  vencimentoInicial?: string;
}) {
  const router = useRouter();
  const inputLoteRef = useRef<HTMLInputElement>(null);

  // Estado modo individual
  const [descricao, setDescricao] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [valor, setValor] = useState("");
  const [formaPagamento, setFormaPagamento] =
    useState<FormaPagamento>("boleto");
  const [vencimento, setVencimento] = useState(vencimentoInicial);
  const [codigo, setCodigo] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [agendarDiaUtil, setAgendarDiaUtil] = useState(false);

  // Estado modo lote (vários arquivos de uma vez)
  const [itensLote, setItensLote] = useState<ItemLote[]>([]);
  const [lendoLote, setLendoLote] = useState(false);
  const [progressoLote, setProgressoLote] = useState("");

  const [scannerAberto, setScannerAberto] = useState(false);
  const [lendoArquivo, setLendoArquivo] = useState(false);
  const [avisoLeitura, setAvisoLeitura] = useState<string | null>(null);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const fimDeSemana = vencimento ? ehFimDeSemana(vencimento) : false;
  const dataSugerida = fimDeSemana ? proximoDiaUtil(vencimento) : null;

  function aplicarDadosLidos(dados: DadosBoletoLido, origem: string) {
    if (dados.linhaDigitavel) setCodigo(dados.linhaDigitavel);
    if (dados.valor !== null) setValor(formatarValorInput(dados.valor));
    if (dados.vencimento) {
      setVencimento(dados.vencimento);
      setAgendarDiaUtil(false);
    }
    setAvisoLeitura(
      `Dados extraídos automaticamente de ${origem}! Confira antes de salvar.`
    );
  }

  async function lerArquivoUnico(
    file: File,
    imagemParaLeitura?: File
  ): Promise<DadosBoletoLido | null> {
    try {
      if (imagemParaLeitura) {
        return await extrairDadosDeImagem(imagemParaLeitura);
      }
      if (file.type === "application/pdf") {
        return await extrairDadosDePDF(file);
      }
      if (file.type.startsWith("image/")) {
        return await extrairDadosDeImagem(file);
      }
    } catch {
      return null;
    }
    return null;
  }

  async function aoEscolherArquivo(
    novoArquivo: File | null,
    imagemParaLeitura?: File
  ) {
    setArquivo(novoArquivo);
    setAvisoLeitura(null);
    if (!novoArquivo) return;

    setLendoArquivo(true);
    try {
      const dados = await lerArquivoUnico(novoArquivo, imagemParaLeitura);
      if (dados) {
        aplicarDadosLidos(
          dados,
          imagemParaLeitura
            ? "documento escaneado"
            : novoArquivo.type === "application/pdf"
              ? "PDF"
              : "foto"
        );
      } else {
        setAvisoLeitura(
          "Arquivo anexado! Não foi possível ler automaticamente — preencha os dados manualmente."
        );
      }
    } finally {
      setLendoArquivo(false);
    }
  }
  async function aoSelecionarVariosArquivos(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const arquivos = Array.from(lista);

    // Se selecionou só 1 arquivo, usa o formulário normal
    if (arquivos.length === 1 && itensLote.length === 0) {
      await aoEscolherArquivo(arquivos[0]);
      return;
    }

    setErro(null);
    setSucesso(null);
    setLendoLote(true);

    const novosItens: ItemLote[] = [];
    for (let i = 0; i < arquivos.length; i++) {
      const arq = arquivos[i];
      setProgressoLote(`Lendo arquivo ${i + 1} de ${arquivos.length}...`);
      const dados = await lerArquivoUnico(arq);
      const venc = dados?.vencimento || vencimentoInicial || "";
      const ehPix = Boolean(
        dados?.linhaDigitavel && dados.linhaDigitavel.startsWith("000201")
      );

      novosItens.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        arquivo: arq,
        descricao: nomeLimpoArquivo(arq.name),
        fornecedor: "",
        valor: dados?.valor !== null && dados?.valor !== undefined
          ? formatarValorInput(dados.valor)
          : "",
        formaPagamento: ehPix ? "pix" : "boleto",
        vencimento: venc,
        codigo: dados?.linhaDigitavel ?? "",
        observacoes: "",
        agendarDiaUtil: false,
        lidoAuto: Boolean(dados && (dados.valor !== null || dados.vencimento)),
      });
    }

    setItensLote((prev) => [...prev, ...novosItens]);
    setLendoLote(false);
    setProgressoLote("");
  }

  function atualizarItemLote(id: string, patch: Partial<ItemLote>) {
    setItensLote((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function removerItemLote(id: string) {
    setItensLote((prev) => prev.filter((item) => item.id !== id));
  }

  function aoDigitarCodigo(novoCodigo: string) {
    setCodigo(novoCodigo);
    const dig = novoCodigo.replace(/\D/g, "");
    if (dig.length === 44 || dig.length === 47 || dig.length === 48) {
      const dados = decodificarBoleto(dig);
      if (dados) {
        if (dados.valor !== null && !valor)
          setValor(formatarValorInput(dados.valor));
        if (dados.vencimento && !vencimento) {
          setVencimento(dados.vencimento);
          setAgendarDiaUtil(false);
        }
      }
    }
  }

  function limpar() {
    setDescricao("");
    setFornecedor("");
    setValor("");
    setFormaPagamento("boleto");
    setVencimento("");
    setCodigo("");
    setObservacoes("");
    setArquivo(null);
    setAgendarDiaUtil(false);
    setAvisoLeitura(null);
  }

  async function salvarLote() {
    setErro(null);
    setSucesso(null);

    for (let i = 0; i < itensLote.length; i++) {
      const item = itensLote[i];
      const num = i + 1;
      const valorNum = parseMoeda(item.valor);
      if (!item.descricao.trim()) {
        return setErro(`Boleto #${num}: informe a descrição.`);
      }
      if (valorNum === null || valorNum < 0) {
        return setErro(`Boleto #${num} (${item.descricao}): informe um valor válido.`);
      }
      if (!item.vencimento) {
        return setErro(`Boleto #${num} (${item.descricao}): informe o vencimento.`);
      }
    }

    setSalvando(true);
    try {
      for (let i = 0; i < itensLote.length; i++) {
        const item = itensLote[i];
        setProgressoLote(`Salvando ${i + 1} de ${itensLote.length}...`);
        const valorNum = parseMoeda(item.valor)!;
        const fds = ehFimDeSemana(item.vencimento);
        const proxUtil = fds ? proximoDiaUtil(item.vencimento) : undefined;

        const anexo = await enviarArquivo(item.arquivo, "boletos");
        const res = await criarBoleto({
          descricao: item.descricao,
          fornecedor: item.fornecedor,
          valor: valorNum,
          forma_pagamento: item.formaPagamento,
          codigo_barras: item.codigo,
          observacoes: item.observacoes,
          data_vencimento: item.vencimento,
          data_pagamento_prevista:
            item.agendarDiaUtil && proxUtil ? proxUtil : undefined,
          boleto: anexo,
        });

        if (!res.ok) {
          await removerArquivoEnviado(anexo.path);
          setErro(`Erro no boleto #${i + 1} (${item.descricao}): ${res.erro}`);
          return;
        }
      }

      router.push("/");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro inesperado ao salvar lote.");
    } finally {
      setSalvando(false);
      setProgressoLote("");
    }
  }

  async function salvar(cadastrarOutro: boolean) {
    if (itensLote.length > 0) {
      await salvarLote();
      return;
    }

    setErro(null);
    setSucesso(null);

    const valorNumero = parseMoeda(valor);
    if (!descricao.trim()) return setErro("Informe a descrição do boleto.");
    if (valorNumero === null || valorNumero < 0)
      return setErro("Informe um valor válido, por exemplo 1.250,90.");
    if (!vencimento) return setErro("Informe a data de vencimento.");

    setSalvando(true);
    let anexo: { path: string; nome: string } | null = null;

    try {
      if (arquivo) anexo = await enviarArquivo(arquivo, "boletos");

      const resultado = await criarBoleto({
        descricao,
        fornecedor,
        valor: valorNumero,
        forma_pagamento: formaPagamento,
        codigo_barras: codigo,
        observacoes,
        data_vencimento: vencimento,
        data_pagamento_prevista:
          agendarDiaUtil && dataSugerida ? dataSugerida : undefined,
        boleto: anexo,
      });

      if (!resultado.ok) {
        if (anexo) await removerArquivoEnviado(anexo.path);
        return setErro(resultado.erro);
      }

      if (cadastrarOutro) {
        limpar();
        setSucesso("Boleto cadastrado! Pode lançar o próximo.");
      } else {
        router.push("/");
      }
    } catch (e) {
      if (anexo) await removerArquivoEnviado(anexo.path);
      setErro(e instanceof Error ? e.message : "Erro inesperado ao salvar.");
    } finally {
      setSalvando(false);
    }
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar(false);
        }}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
      >
        <input
          ref={inputLoteRef}
          type="file"
          multiple
          accept=".pdf,image/*"
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            void aoSelecionarVariosArquivos(files).finally(() => {
              if (inputLoteRef.current) inputLoteRef.current.value = "";
            });
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-slate-800">
              Tem vários boletos do dia?
            </p>
            <p>
              Selecione todos os PDFs de uma vez — cada um será salvo
              separadamente.
            </p>
          </div>
          <button
            type="button"
            disabled={lendoLote || salvando}
            onClick={() => inputLoteRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
          >
            {lendoLote ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Files className="h-4 w-4" />
            )}
            {itensLote.length > 0
              ? "Adicionar mais PDFs ao lote"
              : "Anexar vários PDFs de uma vez"}
          </button>
        </div>

        {lendoLote && (
          <p className="flex items-center gap-2 rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
            <Loader2 className="h-4 w-4 animate-spin text-[#1B2B44]" />
            {progressoLote || "Lendo arquivos selecionados..."}
          </p>
        )}

        {itensLote.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800">
                {itensLote.length}{" "}
                {itensLote.length === 1
                  ? "boleto pronto para salvar"
                  : "boletos prontos para salvar"}
              </p>
              <button
                type="button"
                disabled={salvando}
                onClick={() => setItensLote([])}
                className="text-xs font-medium text-slate-500 hover:text-red-600"
              >
                Limpar lote e voltar ao individual
              </button>
            </div>

            {itensLote.map((item, idx) => {
              const fdsItem = item.vencimento
                ? ehFimDeSemana(item.vencimento)
                : false;
              const proxUtilItem = fdsItem
                ? proximoDiaUtil(item.vencimento)
                : null;

              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="rounded-md bg-[#1B2B44] px-2 py-0.5 text-xs font-semibold text-white">
                        #{idx + 1}
                      </span>
                      <span className="truncate text-xs font-medium text-slate-700">
                        {item.arquivo.name}
                      </span>
                      {item.lidoAuto && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                          <Sparkles className="h-3 w-3" /> Lido
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() => removerItemLote(item.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remover este item do lote"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block md:col-span-2">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Descrição *
                      </span>
                      <input
                        value={item.descricao}
                        onChange={(e) =>
                          atualizarItemLote(item.id, {
                            descricao: e.target.value,
                          })
                        }
                        className={inputClasse}
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Fornecedor
                      </span>
                      <input
                        value={item.fornecedor}
                        onChange={(e) =>
                          atualizarItemLote(item.id, {
                            fornecedor: e.target.value,
                          })
                        }
                        placeholder="Opcional"
                        className={inputClasse}
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Valor (R$) *
                      </span>
                      <input
                        value={item.valor}
                        onChange={(e) =>
                          atualizarItemLote(item.id, { valor: e.target.value })
                        }
                        inputMode="decimal"
                        placeholder="0,00"
                        className={inputClasse}
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Forma de pagamento *
                      </span>
                      <select
                        value={item.formaPagamento}
                        onChange={(e) =>
                          atualizarItemLote(item.id, {
                            formaPagamento: e.target.value as FormaPagamento,
                          })
                        }
                        className={inputClasse}
                      >
                        <option value="boleto">Boleto</option>
                        <option value="pix">Pix</option>
                        <option value="cartao">Cartão</option>
                        <option value="dinheiro">Dinheiro</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Data de vencimento *
                      </span>
                      <input
                        type="date"
                        value={item.vencimento}
                        onChange={(e) =>
                          atualizarItemLote(item.id, {
                            vencimento: e.target.value,
                            agendarDiaUtil: false,
                          })
                        }
                        className={inputClasse}
                      />
                    </label>

                    <label className="block md:col-span-2">
                      <span className="mb-1 block text-xs font-medium text-slate-700">
                        Linha digitável / código PIX
                      </span>
                      <input
                        value={item.codigo}
                        onChange={(e) =>
                          atualizarItemLote(item.id, { codigo: e.target.value })
                        }
                        className={inputClasse}
                      />
                    </label>
                  </div>

                  {fdsItem && proxUtilItem && (
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <input
                        type="checkbox"
                        checked={item.agendarDiaUtil}
                        onChange={(e) =>
                          atualizarItemLote(item.id, {
                            agendarDiaUtil: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-amber-400 text-[#1B2B44]"
                      />
                      <span>
                        Vence no fim de semana — agendar no próximo dia útil (
                        <strong>{formatarDataBR(proxUtilItem)}</strong>)
                      </span>
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700">
                  Arquivo do boleto (PDF ou Scanner)
                </span>
                <button
                  type="button"
                  onClick={() => setScannerAberto(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#131F33]"
                >
                  <Camera className="h-4 w-4" />
                  Escanear documento (PDF)
                </button>
              </div>

              <UploadArquivo
                rotulo="Clique ou arraste um PDF / imagem já pronta"
                arquivo={arquivo}
                onChange={(file) => void aoEscolherArquivo(file)}
              />
            </div>

            {lendoArquivo && (
              <p className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                <Loader2 className="h-4 w-4 animate-spin text-[#1B2B44]" />
                Lendo dados do documento...
              </p>
            )}

            {avisoLeitura && (
              <p className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
                <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
                {avisoLeitura}
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Descrição *
                </span>
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Vidro blindado - lote 12"
                  className={inputClasse}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Fornecedor
                </span>
                <input
                  value={fornecedor}
                  onChange={(e) => setFornecedor(e.target.value)}
                  placeholder="Ex.: AGP"
                  className={inputClasse}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Valor (R$) *
                </span>
                <input
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  className={inputClasse}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Forma de pagamento *
                </span>
                <select
                  value={formaPagamento}
                  onChange={(e) =>
                    setFormaPagamento(e.target.value as FormaPagamento)
                  }
                  className={inputClasse}
                >
                  <option value="boleto">Boleto</option>
                  <option value="pix">Pix</option>
                  <option value="cartao">Cartão</option>
                  <option value="dinheiro">Dinheiro</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Data de vencimento *
                </span>
                <input
                  type="date"
                  value={vencimento}
                  onChange={(e) => {
                    setVencimento(e.target.value);
                    setAgendarDiaUtil(false);
                  }}
                  className={inputClasse}
                />
              </label>

              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Linha digitável / código
                </span>
                <input
                  value={codigo}
                  onChange={(e) => aoDigitarCodigo(e.target.value)}
                  placeholder="Preenchido automaticamente pelo PDF"
                  className={inputClasse}
                />
              </label>
            </div>

            {fimDeSemana && dataSugerida && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="space-y-2">
                    <p className="font-medium">
                      Este vencimento cai em um fim de semana ({nomeDiaSemana(getDay(deISO(vencimento)))}).
                    </p>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={agendarDiaUtil}
                        onChange={(e) => setAgendarDiaUtil(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 text-[#1B2B44] focus:ring-[#1B2B44]"
                      />
                      <span>
                        Agendar pagamento no próximo dia útil (<strong>{formatarDataBR(dataSugerida)}</strong>)
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Observações
              </span>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Anotações internas opcionais"
                className={inputClasse}
              />
            </label>
          </>
        )}

        {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}

        {sucesso && (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            {sucesso}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={salvando}
            onClick={() => router.push("/")}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancelar
          </button>

          {itensLote.length === 0 && (
            <button
              type="button"
              disabled={salvando}
              onClick={() => void salvar(true)}
              className="rounded-lg border border-[#1B2B44] bg-white px-4 py-2 text-sm font-medium text-[#1B2B44] hover:bg-slate-50 disabled:opacity-60"
            >
              Salvar e lançar outro
            </button>
          )}

          <button
            type="submit"
            disabled={salvando || lendoLote}
            className="flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-4 py-2 text-sm font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {salvando && progressoLote
              ? progressoLote
              : itensLote.length > 0
                ? `Salvar todos os ${itensLote.length} boletos`
                : "Salvar boleto"}
          </button>
        </div>
      </form>

      <ScannerDocumentoModal
        aberto={scannerAberto}
        onFechar={() => setScannerAberto(false)}
        onConcluir={(pdfFile, imgRecortada) => void aoEscolherArquivo(pdfFile, imgRecortada)}
      />
    </>
  );
}
