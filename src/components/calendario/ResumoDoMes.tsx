"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Eye, Printer, Receipt, X } from "lucide-react";
import {
  formatarDataBR,
  formatarMoeda,
  nomeMes,
  pluralBoletos,
} from "@/lib/formatadores";
import { mesParam } from "@/lib/datas";
import type { Boleto } from "@/types/boleto";

interface Props {
  boletos: Boleto[];
  ano: number;
  mes?: number;
}

const ROTULO_FORMA: Record<string, string> = {
  boleto: "Boleto",
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ResumoDoMes({ boletos, ano, mes }: Props) {
  const [modalAberto, setModalAberto] = useState(false);

  const prefixo = mes === undefined ? String(ano) : mesParam(ano, mes);
  const periodo = mes === undefined ? "ano" : "mês";
  const tituloPeriodo =
    mes === undefined ? `Ano de ${ano}` : `${nomeMes(mes)} de ${ano}`;

  const doPeriodo = boletos
    .filter((b) => b.data_pagamento_prevista.startsWith(prefixo))
    .sort((a, b) =>
      a.data_pagamento_prevista.localeCompare(b.data_pagamento_prevista)
    );

  const soma = (lista: Boleto[]) =>
    Math.round(lista.reduce((acc, b) => acc + b.valor, 0) * 100) / 100;

  const pendentes = doPeriodo.filter((b) => b.status === "pendente");
  const pagos = doPeriodo.filter((b) => b.status === "pago");

  function imprimirRelatorio() {
    const janela = window.open("", "_blank", "width=960,height=720");
    if (!janela) return;

    const linhas = doPeriodo
      .map((b) => {
        const extra = b as Boleto & { forma_pagamento?: string | null };
        const forma =
          ROTULO_FORMA[(extra.forma_pagamento ?? "boleto").toLowerCase()] ??
          "Boleto";
        const status = b.status === "pago" ? "Pago" : "A pagar";
        return `
          <tr>
            <td>${escaparHtml(formatarDataBR(b.data_pagamento_prevista))}</td>
            <td>${escaparHtml(b.descricao)}</td>
            <td>${escaparHtml(b.fornecedor || "-")}</td>
            <td>${escaparHtml(forma)}</td>
            <td>${escaparHtml(status)}</td>
            <td style="text-align:right;white-space:nowrap;">${escaparHtml(formatarMoeda(b.valor))}</td>
          </tr>`;
      })
      .join("");

    const corpoTabela =
      linhas ||
      `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">Nenhum lançamento neste período.</td></tr>`;

    janela.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Relatório - ${escaparHtml(tituloPeriodo)} | Pagamentos Protego</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
    .topo { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1B2B44; padding-bottom: 10px; margin-bottom: 16px; }
    .topo h1 { margin: 0; font-size: 18px; color: #1B2B44; }
    .topo p { margin: 2px 0 0; color: #475569; }
    .resumo { display: flex; gap: 12px; margin-bottom: 16px; }
    .card { flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; }
    .card small { color: #64748b; display: block; }
    .card strong { font-size: 14px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #1B2B44; color: #fff; text-align: left; padding: 7px 8px; font-size: 11px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; }
    tr:nth-child(even) td { background: #f8fafc; }
    @media print { body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="topo">
    <div>
      <h1>PAGAMENTOS PROTEGO</h1>
      <p>Relatório de pagamentos — ${escaparHtml(tituloPeriodo)}</p>
    </div>
    <p>${escaparHtml(pluralBoletos(doPeriodo.length))}</p>
  </div>
  <div class="resumo">
    <div class="card"><small>Total do ${periodo}</small><strong>${escaparHtml(formatarMoeda(soma(doPeriodo)))}</strong></div>
    <div class="card"><small>A pagar</small><strong>${escaparHtml(formatarMoeda(soma(pendentes)))}</strong></div>
    <div class="card"><small>Pago</small><strong>${escaparHtml(formatarMoeda(soma(pagos)))}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Data pagto.</th>
        <th>Descrição</th>
        <th>Fornecedor</th>
        <th>Forma</th>
        <th>Status</th>
        <th style="text-align:right;">Valor</th>
      </tr>
    </thead>
    <tbody>${corpoTabela}</tbody>
  </table>
</body>
</html>`);
    janela.document.close();
    janela.focus();
    setTimeout(() => janela.print(), 250);
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-slate-100 p-1.5 text-slate-700">
              <Receipt className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Total do {periodo} ({pluralBoletos(doPeriodo.length)})
              </p>
              <p className="text-sm font-bold text-slate-900 tabular-nums">
                {formatarMoeda(soma(doPeriodo))}
              </p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-200 sm:block" />

          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-amber-100 p-1.5 text-amber-700">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                A pagar ({pluralBoletos(pendentes.length)})
              </p>
              <p className="text-sm font-bold text-amber-700 tabular-nums">
                {formatarMoeda(soma(pendentes))}
              </p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-200 sm:block" />

          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-emerald-100 p-1.5 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Pago ({pluralBoletos(pagos.length)})
              </p>
              <p className="text-sm font-bold text-emerald-700 tabular-nums">
                {formatarMoeda(soma(pagos))}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#1B2B44] hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Ver relatório do {periodo}
          </button>

          <button
            type="button"
            onClick={imprimirRelatorio}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#131F33]"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir relatório do {periodo}
          </button>
        </div>
      </div>

      {modalAberto && (
        <div
          data-modal
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-[#1B2B44]">
                  Relatório de pagamentos — {tituloPeriodo}
                </h3>
                <p className="text-xs text-slate-500">
                  {pluralBoletos(doPeriodo.length)} • Total:{" "}
                  {formatarMoeda(soma(doPeriodo))}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={imprimirRelatorio}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B2B44] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#131F33]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Fechar relatório"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs">
              <div>
                <span className="text-slate-500">Total do {periodo}: </span>
                <strong className="text-slate-900 tabular-nums">
                  {formatarMoeda(soma(doPeriodo))}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">A pagar: </span>
                <strong className="text-amber-700 tabular-nums">
                  {formatarMoeda(soma(pendentes))}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Pago: </span>
                <strong className="text-emerald-700 tabular-nums">
                  {formatarMoeda(soma(pagos))}
                </strong>
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#1B2B44] text-white">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Data pagto.</th>
                    <th className="px-4 py-2.5 font-semibold">Descrição</th>
                    <th className="px-4 py-2.5 font-semibold">Fornecedor</th>
                    <th className="px-4 py-2.5 font-semibold">Forma</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Valor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {doPeriodo.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Nenhum lançamento neste período.
                      </td>
                    </tr>
                  ) : (
                    doPeriodo.map((b) => {
                      const extra = b as Boleto & {
                        forma_pagamento?: string | null;
                      };
                      const forma =
                        ROTULO_FORMA[
                          (extra.forma_pagamento ?? "boleto").toLowerCase()
                        ] ?? "Boleto";
                      const pago = b.status === "pago";

                      return (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-800">
                            {formatarDataBR(b.data_pagamento_prevista)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900">
                            {b.descricao}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {b.fornecedor || "-"}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">
                            {forma}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                pago
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {pago ? "Pago" : "A pagar"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                            {formatarMoeda(b.valor)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
