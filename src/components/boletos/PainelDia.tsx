"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDay } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Download,
  FileStack,
  Loader2,
  Plus,
  Share2,
  X,
} from "lucide-react";
import { transferirDiaParaDiaUtil } from "@/lib/actions/boletos";
import {
  compartilharPdfUnificadoWhatsapp,
  compartilharTodosPdfsWhatsapp,
} from "@/lib/compartilharWhatsapp";
import {
  deISO,
  ehFimDeSemana,
  nomeFeriado,
  proximoDiaUtil,
} from "@/lib/datas";
import {
  formatarDataBR,
  formatarMoeda,
  nomeDiaSemana,
  pluralBoletos,
} from "@/lib/formatadores";
import { baixarTodosPdfsDoDia } from "@/lib/juntarPdfs";
import type { Boleto } from "@/types/boleto";
import CardBoleto from "@/components/boletos/CardBoleto";

interface Props {
  dia: string;
  boletos: Boleto[];
  hoje: string;
  fecharHref: string;
}

export default function PainelDia({ dia, boletos, hoje, fecharHref }: Props) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [modoZap, setModoZap] = useState<"separados" | "unificado" | null>(
    null
  );
  const [baixandoTipo, setBaixandoTipo] = useState<
    "boleto" | "comprovante" | null
  >(null);
  const [erro, setErro] = useState<string | null>(null);

  function fechar() {
    router.push(fecharHref, { scroll: false });
  }

  useEffect(() => {
    function aoPressionar(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (document.querySelector("[data-modal]")) return;
      router.push(fecharHref, { scroll: false });
    }
    document.addEventListener("keydown", aoPressionar);

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", aoPressionar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [router, fecharHref]);

  const ordenados = [...boletos].sort((a, b) => {
    if (a.status !== b.status) return a.status === "pendente" ? -1 : 1;
    return a.descricao.localeCompare(b.descricao, "pt-BR");
  });

  const pendentes = boletos.filter((b) => b.status === "pendente");
  const qtdBoletos = boletos.filter((b) => Boolean(b.boleto_path)).length;
  const qtdComprovantes = boletos.filter((b) =>
    Boolean(b.comprovante_path)
  ).length;
  const soma = (lista: Boleto[]) =>
    Math.round(lista.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

  const ehHoje = dia === hoje;
  const feriadoDoDia = nomeFeriado(dia);
  const alertaNaoUtil =
    ehFimDeSemana(dia) && pendentes.length > 0 && dia >= hoje;
  const alertaVencido = pendentes.length > 0 && dia < hoje;

  async function transferirTodos() {
    setErro(null);
    setOcupado(true);
    try {
      const resultado = await transferirDiaParaDiaUtil(dia);
      if (!resultado.ok) setErro(resultado.erro);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro inesperado.");
    } finally {
      setOcupado(false);
    }
  }

  async function baixarLote(tipo: "boleto" | "comprovante") {
    setErro(null);
    setBaixandoTipo(tipo);
    try {
      const prefixo = tipo === "boleto" ? "boletos" : "comprovantes";
      const res = await baixarTodosPdfsDoDia(
        ordenados,
        `${prefixo}-protego-${dia}.pdf`,
        tipo
      );
      if (!res.ok) setErro(res.erro);
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Erro ao juntar os arquivos do dia."
      );
    } finally {
      setBaixandoTipo(null);
    }
  }

  async function enviarPdfsWhatsapp(modo: "separados" | "unificado") {
    setErro(null);
    setModoZap(modo);
    try {
      const res =
        modo === "unificado"
          ? await compartilharPdfUnificadoWhatsapp(dia, ordenados)
          : await compartilharTodosPdfsWhatsapp(dia, ordenados);
      if (!res.ok) setErro(res.erro);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Erro ao preparar os PDFs para WhatsApp."
      );
    } finally {
      setModoZap(null);
    }
  }
  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-900/30"
        onClick={fechar}
        aria-hidden="true"
      />

      <aside
        aria-label={`Boletos de ${formatarDataBR(dia)}`}
        className="fixed right-0 top-0 z-50 flex h-full w-full flex-col bg-slate-50 shadow-2xl sm:max-w-md"
      >
        <header className="border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {nomeDiaSemana(getDay(deISO(dia)))}
              </h2>
              <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {formatarDataBR(dia)}
                {ehHoje && (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-[#1B2B44]">
                    Hoje
                  </span>
                )}
                {feriadoDoDia && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    Feriado: {feriadoDoDia}
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={fechar}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Fechar painel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-xs text-slate-500">Total do dia</p>
              <p className="font-semibold text-slate-900">
                {formatarMoeda(soma(boletos))}
              </p>
              <p className="text-xs text-slate-500">
                {pluralBoletos(boletos.length)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-xs text-slate-500">A pagar</p>
              <p className="font-semibold text-slate-900">
                {formatarMoeda(soma(pendentes))}
              </p>
              <p className="text-xs text-slate-500">
                {pluralBoletos(pendentes.length)}
              </p>
            </div>
          </div>

          {(qtdBoletos > 0 || qtdComprovantes > 0) && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={baixandoTipo !== null || qtdBoletos === 0}
                onClick={() => void baixarLote("boleto")}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-[#1B2B44] px-2.5 py-2 text-xs font-medium text-white hover:bg-[#131F33] disabled:opacity-40"
              >
                {baixandoTipo === "boleto" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Baixar PDF ({qtdBoletos})
              </button>

              <button
                type="button"
                disabled={baixandoTipo !== null || qtdComprovantes === 0}
                onClick={() => void baixarLote("comprovante")}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1B2B44] bg-white px-2.5 py-2 text-xs font-medium text-[#1B2B44] hover:bg-slate-50 disabled:opacity-40"
              >
                {baixandoTipo === "comprovante" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Baixar comprovante ({qtdComprovantes})
              </button>
            </div>
          )}

          {qtdBoletos > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={modoZap !== null}
                onClick={() => void enviarPdfsWhatsapp("separados")}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
              >
                {modoZap === "separados" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                WhatsApp ({qtdBoletos} PDFs)
              </button>

              <button
                type="button"
                disabled={modoZap !== null}
                onClick={() => void enviarPdfsWhatsapp("unificado")}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
              >
                {modoZap === "unificado" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileStack className="h-3.5 w-3.5" />
                )}
                WhatsApp (1 PDF único)
              </button>
            </div>
          )}
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {alertaNaoUtil && (
            <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p className="flex items-start gap-2 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {pluralBoletos(pendentes.length)} pendente
                  {pendentes.length === 1 ? "" : "s"} em{" "}
                  {feriadoDoDia
                    ? `feriado (${feriadoDoDia})`
                    : "fim de semana"}
                  , aguardando transferência.
                </span>
              </p>
              <button
                type="button"
                onClick={() => void transferirTodos()}
                disabled={ocupado}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-60"
              >
                {ocupado ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarClock className="h-4 w-4" />
                )}
                Transferir {pendentes.length === 1 ? "o boleto" : "todos"} para{" "}
                {formatarDataBR(proximoDiaUtil(dia))}
              </button>
            </div>
          )}

          {alertaVencido && (
            <p className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                {pluralBoletos(pendentes.length)} vencido
                {pendentes.length === 1 ? "" : "s"}. Marque como pago ou escolha
                uma nova data.
              </span>
            </p>
          )}

          {erro && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          )}

          {ordenados.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Nenhum boleto agendado para este dia.
            </div>
          ) : (
            ordenados.map((boleto) => (
              <CardBoleto key={boleto.id} boleto={boleto} hoje={hoje} />
            ))
          )}
        </div>

        <footer className="border-t border-slate-200 bg-white p-3">
          <Link
            href={`/boletos/novo?vencimento=${dia}`}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1B2B44] px-3 py-2 text-sm font-medium text-[#1B2B44] hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Adicionar boleto neste dia
          </Link>
        </footer>
      </aside>
    </>
  );
}
