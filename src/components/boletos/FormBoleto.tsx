"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getDay } from "date-fns";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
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

export default function FormBoleto({
  vencimentoInicial = "",
}: {
  vencimentoInicial?: string;
}) {
  const router = useRouter();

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

  async function aoEscolherArquivo(
    novoArquivo: File | null,
    imagemParaLeitura?: File
  ) {
    setArquivo(novoArquivo);
    setAvisoLeitura(null);
    if (!novoArquivo) return;

    setLendoArquivo(true);
    try {
      if (imagemParaLeitura) {
        const dados = await extrairDadosDeImagem(imagemParaLeitura);
        if (dados) {
          aplicarDadosLidos(dados, "documento escaneado");
        } else {
          setAvisoLeitura(
            "PDF colorido gerado e anexado! Caso a foto tenha ficado longe, preencha valor e vencimento."
          );
        }
      } else if (novoArquivo.type === "application/pdf") {
        const dados = await extrairDadosDePDF(novoArquivo);
        if (dados) {
          aplicarDadosLidos(dados, "PDF");
        } else {
          setAvisoLeitura(
            "PDF anexado! Este arquivo não possui texto selecionável — preencha os dados manualmente."
          );
        }
      } else if (novoArquivo.type.startsWith("image/")) {
        const dados = await extrairDadosDeImagem(novoArquivo);
        if (dados) aplicarDadosLidos(dados, "foto");
      }
    } catch {
      setAvisoLeitura(
        "Arquivo anexado! Não foi possível ler automaticamente — preencha os dados manualmente."
      );
    } finally {
      setLendoArquivo(false);
    }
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

  async function salvar(cadastrarOutro: boolean) {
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

          <button
            type="button"
            disabled={salvando}
            onClick={() => void salvar(true)}
            className="rounded-lg border border-[#1B2B44] bg-white px-4 py-2 text-sm font-medium text-[#1B2B44] hover:bg-slate-50 disabled:opacity-60"
          >
            Salvar e lançar outro
          </button>

          <button
            type="submit"
            disabled={salvando}
            className="flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-4 py-2 text-sm font-medium text-white hover:bg-[#131F33] disabled:opacity-60"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar boleto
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
