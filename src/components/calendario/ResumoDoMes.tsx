'use client';

import { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Wallet,
  ChevronDown,
  ChevronUp,
  Search,
  Share2,
  Loader2,
  FileDown,
  Printer,
} from 'lucide-react';
import { Boleto } from '@/types/boleto';
import { formatarMoeda } from '@/lib/formatadores';
import { situacaoBoleto } from '@/lib/datas';
import Modal from '@/components/ui/Modal';
import { CardBoleto } from '@/components/boletos/CardBoleto';
import { compartilharListaComAnexos } from '@/lib/compartilharWhatsapp';
import { gerarRelatorioTabelaPdf } from '@/lib/gerarRelatorioPdf';

const NOMES_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function formatarDataBR(iso: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

function extrairTagsVeiculos(veiculoPlaca?: string | null): string[] {
  if (!veiculoPlaca) return [];
  return veiculoPlaca
    .split(/\s*\|\s*/)
    .map((item) => item.trim())
    .filter(Boolean);
}

interface ResumoDoMesProps {
  boletos: Boleto[];
  ano: number;
  mes?: number;
}

type FiltroRelatorio = 'todos' | 'pagos' | 'pendentes' | 'atrasados';

const ResumoDoMes = ({ boletos, ano, mes }: ResumoDoMesProps) => {
  const [relatorioAberto, setRelatorioAberto] = useState(false);
  const [filtro, setFiltro] = useState<FiltroRelatorio>('todos');
  const [busca, setBusca] = useState('');
  const [boletoSelecionado, setBoletoSelecionado] = useState<Boleto | null>(null);
  const [compartilhando, setCompartilhando] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const ehAnual = mes === undefined;
  const tituloPeriodo = ehAnual ? `Ano de ${ano}` : `${NOMES_MESES[mes] ?? ''} de ${ano}`;

  const resumo = useMemo(() => {
    let totalGeral = 0;
    let totalPagos = 0;
    let qtdPagos = 0;
    let totalPendentes = 0;
    let qtdPendentes = 0;
    let totalAtrasados = 0;
    let qtdAtrasados = 0;

    for (const b of boletos) {
      const valor = Number(b.valor || 0);
      totalGeral += valor;

      if (b.status === 'pago') {
        totalPagos += valor;
        qtdPagos++;
      } else {
        totalPendentes += valor;
        qtdPendentes++;
        if (situacaoBoleto(b) === 'atrasado') {
          totalAtrasados += valor;
          qtdAtrasados++;
        }
      }
    }

    const percentualPago = totalGeral > 0 ? Math.round((totalPagos / totalGeral) * 100) : 0;

    return {
      totalGeral,
      totalPagos,
      qtdPagos,
      totalPendentes,
      qtdPendentes,
      totalAtrasados,
      qtdAtrasados,
      percentualPago,
    };
  }, [boletos]);

  const boletosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return boletos
      .filter((b) => {
        if (filtro === 'pagos' && b.status !== 'pago') return false;
        if (filtro === 'pendentes' && b.status === 'pago') return false;
        if (filtro === 'atrasados' && situacaoBoleto(b) !== 'atrasado') return false;

        if (!termo) return true;
        return (
          (b.fornecedor || '').toLowerCase().includes(termo) ||
          (b.veiculo_placa || '').toLowerCase().includes(termo) ||
          (b.descricao || '').toLowerCase().includes(termo) ||
          (b.categoria || '').toLowerCase().includes(termo)
        );
      })
      .sort((a, b) =>
        (a.data_pagamento_prevista || '').localeCompare(b.data_pagamento_prevista || '')
      );
  }, [boletos, filtro, busca]);

  const abrirComFiltro = (novoFiltro: FiltroRelatorio) => {
    setFiltro(novoFiltro);
    setRelatorioAberto(true);
  };

  const obterTituloRelatorio = () => {
    const rotuloFiltro =
      filtro === 'pagos'
        ? 'Contas Pagas'
        : filtro === 'pendentes'
          ? 'Contas a Pagar'
          : filtro === 'atrasados'
            ? 'Contas Atrasadas'
            : 'Relatório Geral';

    return `${rotuloFiltro} - ${tituloPeriodo}`;
  };

  const handleCompartilharRelatorio = async () => {
    if (boletosFiltrados.length === 0) return;
    setCompartilhando(true);
    await compartilharListaComAnexos(obterTituloRelatorio(), boletosFiltrados);
    setCompartilhando(false);
  };

  const handleExportarPdf = async (modo: 'baixar' | 'imprimir') => {
    if (boletosFiltrados.length === 0) return;
    setGerandoPdf(true);
    try {
      await gerarRelatorioTabelaPdf(obterTituloRelatorio(), boletosFiltrados, modo);
    } finally {
      setGerandoPdf(false);
    }
  };
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => abrirComFiltro('todos')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-blue-300 hover:shadow transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {ehAnual ? 'Total do Ano' : 'Total do Mês'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
            {formatarMoeda(resumo.totalGeral)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {boletos.length} {boletos.length === 1 ? 'conta lançada' : 'contas lançadas'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => abrirComFiltro('pagos')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-emerald-300 hover:shadow transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Total Pago
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-2">
            {formatarMoeda(resumo.totalPagos)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {resumo.qtdPagos} {resumo.qtdPagos === 1 ? 'conta quitada' : 'contas quitadas'} ({resumo.percentualPago}%)
          </p>
        </button>

        <button
          type="button"
          onClick={() => abrirComFiltro('pendentes')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-amber-300 hover:shadow transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              Falta Pagar
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-700 mt-2">
            {formatarMoeda(resumo.totalPendentes)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {resumo.qtdPendentes} {resumo.qtdPendentes === 1 ? 'conta pendente' : 'contas pendentes'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => abrirComFiltro('atrasados')}
          className={`text-left rounded-2xl border p-4 shadow-sm transition ${
            resumo.qtdAtrasados > 0
              ? 'bg-red-50/70 border-red-200 hover:border-red-300'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                resumo.qtdAtrasados > 0 ? 'text-red-700' : 'text-slate-500'
              }`}
            >
              Em Atraso
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                resumo.qtdAtrasados > 0
                  ? 'bg-red-100 text-red-600'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold mt-2 ${
              resumo.qtdAtrasados > 0 ? 'text-red-700' : 'text-slate-400'
            }`}
          >
            {formatarMoeda(resumo.totalAtrasados)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {resumo.qtdAtrasados === 0
              ? 'Nenhuma conta atrasada'
              : `${resumo.qtdAtrasados} ${resumo.qtdAtrasados === 1 ? 'conta vencida' : 'contas vencidas'}`}
          </p>
        </button>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setRelatorioAberto(!relatorioAberto)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Relatório Detalhado de {tituloPeriodo}
            </h3>
            <p className="text-xs text-slate-500">
              Clique para visualizar, filtrar ou compartilhar todas as contas do período
            </p>
          </div>
          <div className="flex items-center gap-2 text-slate-500">
            <span className="text-xs font-medium hidden sm:inline">
              {relatorioAberto ? 'Ocultar lista' : 'Expandir lista'}
            </span>
            {relatorioAberto ? (
              <ChevronUp className="w-5 h-5" />
            ) : (
              <ChevronDown className="w-5 h-5" />
            )}
          </div>
        </button>

        {relatorioAberto && (
          <div className="p-4 sm:p-5 border-t border-slate-200 space-y-4">
            <div className="flex flex-col lg:flex-row gap-3 justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'todos', label: `Todas (${boletos.length})` },
                  { id: 'pendentes', label: `A Pagar (${resumo.qtdPendentes})` },
                  { id: 'pagos', label: `Pagas (${resumo.qtdPagos})` },
                  { id: 'atrasados', label: `Atrasadas (${resumo.qtdAtrasados})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltro(tab.id as FiltroRelatorio)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      filtro === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar descrição, carro, pago a..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>

                {boletosFiltrados.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleExportarPdf('baixar')}
                      disabled={gerandoPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition shrink-0"
                    >
                      {gerandoPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      Baixar PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleExportarPdf('imprimir')}
                      disabled={gerandoPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>

                    <button
                      type="button"
                      onClick={handleCompartilharRelatorio}
                      disabled={compartilhando}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition shrink-0"
                    >
                      {compartilhando ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      WhatsApp
                    </button>
                  </>
                )}
              </div>
            </div>
            {boletosFiltrados.length === 0 ? (
              <p className="text-center text-sm text-slate-500 py-8">
                Nenhuma conta encontrada com os filtros atuais.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3 font-semibold">Data</th>
                      <th className="py-2.5 px-3 font-semibold">Descrição / Carro</th>
                      <th className="py-2.5 px-3 font-semibold">Pago a</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {boletosFiltrados.map((b) => {
                      const st = situacaoBoleto(b);
                      const tituloPrincipal =
                        b.descricao || b.fornecedor || 'Sem identificação';
                      const tagsCarros = extrairTagsVeiculos(b.veiculo_placa);

                      return (
                        <tr
                          key={b.id}
                          onClick={() => setBoletoSelecionado(b)}
                          className="hover:bg-slate-50 cursor-pointer transition"
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs font-medium text-slate-700">
                            {formatarDataBR(b.data_pagamento_prevista)}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900">
                                {tituloPrincipal}
                              </span>
                              {tagsCarros.map((tag, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200"
                                >
                                  🚗 {tag}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="py-2.5 px-3">
                            <span className="text-xs font-semibold text-slate-700">
                              {b.fornecedor || '—'}
                            </span>
                            {b.categoria && (
                              <span className="block text-[11px] text-slate-400">
                                {b.categoria}
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {st === 'pago' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                Pago
                              </span>
                            )}
                            {st === 'atrasado' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">
                                Atrasado
                              </span>
                            )}
                            {st === 'hoje' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                                Hoje
                              </span>
                            )}
                            {(st === 'pendente' || st === 'fim_de_semana') && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                                A pagar
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                            {Number(b.valor || 0) === 0 ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800">
                                Em aberto
                              </span>
                            ) : (
                              formatarMoeda(Number(b.valor))
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {boletoSelecionado && (
        <Modal
          aberto={true}
          onClose={() => setBoletoSelecionado(null)}
          onFechar={() => setBoletoSelecionado(null)}
          titulo="Detalhes da Conta"
          largura="lg"
        >
          <CardBoleto boleto={boletoSelecionado} />
        </Modal>
      )}
    </section>
  );
};

export default ResumoDoMes;
