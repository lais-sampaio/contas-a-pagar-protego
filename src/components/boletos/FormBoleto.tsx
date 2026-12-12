"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getDay } from "date-fns";
import { AlertTriangle, CheckCircle2, Loader2, Save } from "lucide-react";
import { criarBoleto } from "@/lib/actions/boletos";
import { deISO, ehFimDeSemana, proximoDiaUtil } from "@/lib/datas";
import { formatarDataBR, nomeDiaSemana, parseMoeda } from "@/lib/formatadores";
import { enviarArquivo, removerArquivoEnviado } from "@/lib/storage";
import UploadArquivo from "@/components/boletos/UploadArquivo";

const inputClasse =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function FormBoleto({
  vencimentoInicial = "",
}: {
  vencimentoInicial?: string;
}) {

  const router = useRouter();

  const [descricao, setDescricao] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [valor, setValor] = useState("");
  const [vencimento, setVencimento] = useState(vencimentoInicial);

  const [codigo, setCodigo] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [agendarDiaUtil, setAgendarDiaUtil] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const fimDeSemana = vencimento ? ehFimDeSemana(vencimento) : false;
  const dataSugerida = fimDeSemana ? proximoDiaUtil(vencimento) : null;

  function limpar() {
    setDescricao("");
    setFornecedor("");
    setValor("");
    setVencimento("");
    setCodigo("");
    setObservacoes("");
    setArquivo(null);
    setAgendarDiaUtil(false);
  }

  async function salvar(cadastrarOutro: boolean) {
    setErro(null);
    setSucesso(null);

    const valorNumero = parseMoeda(valor);

    if (!descricao.trim()) {
      setErro("Informe a descrição do boleto.");
      return;
    }
    if (valorNumero === null || valorNumero < 0) {
      setErro("Informe um valor válido, por exemplo 1.250,90.");
      return;
    }
    if (!vencimento) {
      setErro("Informe a data de vencimento.");
      return;
    }

    setSalvando(true);
    let anexo: { path: string; nome: string } | null = null;

    try {
      if (arquivo) {
        anexo = await enviarArquivo(arquivo, "boletos");
      }

      const resultado = await criarBoleto({
        descricao,
        fornecedor,
        valor: valorNumero,
        codigo_barras: codigo,
        observacoes,
        data_vencimento: vencimento,
        data_pagamento_prevista:
          agendarDiaUtil && dataSugerida ? dataSugerida : undefined,
        boleto: anexo,
      });

      if (!resultado.ok) {
        if (anexo) await removerArquivoEnviado(anexo.path);
        setErro(resultado.erro);
        return;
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
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void salvar(false);
      }}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
    >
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

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Linha digitável / código de barras
          </span>
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            className={inputClasse}
          />
        </label>
      </div>

      {fimDeSemana && dataSugerida && (
        <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="space-y-2 text-sm text-amber-900">
            <p>
              Esse vencimento cai em um{" "}
              <strong>
                {nomeDiaSemana(getDay(deISO(vencimento))).toLowerCase()}
              </strong>
              . Ele vai aparecer com alerta no calendário até você transferir o
              pagamento.
            </p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={agendarDiaUtil}
                onChange={(e) => setAgendarDiaUtil(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Já agendar o pagamento para{" "}
              <strong>{formatarDataBR(dataSugerida)}</strong> (próximo dia útil)
            </label>
          </div>
        </div>
      )}

      <UploadArquivo
        rotulo="Arquivo do boleto (opcional)"
        arquivo={arquivo}
        onChange={setArquivo}
      />

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">
          Observações
        </span>
        <textarea
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          rows={3}
          className={inputClasse}
        />
      </label>

      {erro && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
      {sucesso && (
        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {sucesso}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={salvando}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {salvando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar
        </button>
        <button
          type="button"
          disabled={salvando}
          onClick={() => void salvar(true)}
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          Salvar e cadastrar outro
        </button>
      </div>
    </form>
  );
}
