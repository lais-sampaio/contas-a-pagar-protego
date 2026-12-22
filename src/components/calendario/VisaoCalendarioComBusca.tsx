'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Boleto } from '@/types/boleto';
import { DiaGrade } from '@/lib/datas';
import CalendarioMensal from './CalendarioMensal';
import PainelDia from '@/components/boletos/PainelDia';

interface VisaoCalendarioComBuscaProps {
  grade: DiaGrade[];
  boletos: Boleto[];
  ano: number;
  mes: number;
  hoje: string;
  diaSelecionado: string | null;
}

export default function VisaoCalendarioComBusca({
  grade,
  boletos,
  ano,
  mes,
  hoje,
  diaSelecionado,
}: VisaoCalendarioComBuscaProps) {
  const router = useRouter();
  const [termoBusca, setTermoBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'pendentes' | 'pagos'>('todos');
  const [diaAtivo, setDiaAtivo] = useState<string | null>(diaSelecionado || hoje);

  useEffect(() => {
    if (diaSelecionado) {
      setDiaAtivo(diaSelecionado);
    }
  }, [diaSelecionado]);

  const boletosDoMes = useMemo(() => {
    const prefixoMes = `${ano}-${String(mes + 1).padStart(2, '0')}`;
    return boletos.filter((b) => b.data_pagamento_prevista.startsWith(prefixoMes));
  }, [boletos, ano, mes]);

  const boletosFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();

    return boletos.filter((boleto) => {
      if (filtroStatus === 'pendentes' && boleto.status === 'pago') return false;
      if (filtroStatus === 'pagos' && boleto.status !== 'pago') return false;

      if (!termo) return true;

      const valorFormatado = Number(boleto.valor).toFixed(2).replace('.', ',');
      const valorPonto = Number(boleto.valor).toFixed(2);

      return (
        boleto.fornecedor.toLowerCase().includes(termo) ||
        (boleto.veiculo_placa && boleto.veiculo_placa.toLowerCase().includes(termo)) ||
        (boleto.descricao && boleto.descricao.toLowerCase().includes(termo)) ||
        (boleto.categoria && boleto.categoria.toLowerCase().includes(termo)) ||
        (boleto.observacoes && boleto.observacoes.toLowerCase().includes(termo)) ||
        valorFormatado.includes(termo) ||
        valorPonto.includes(termo)
      );
    });
  }, [boletos, termoBusca, filtroStatus]);

  const boletosDoDiaAtivo = useMemo(() => {
    if (!diaAtivo) return [];
    return boletos.filter((b) => b.data_pagamento_prevista === diaAtivo);
  }, [boletos, diaAtivo]);

  const handleSelecionarDia = (iso: string) => {
    setDiaAtivo(iso);
    const mesParam = `${ano}-${String(mes + 1).padStart(2, '0')}`;
    router.replace(`/?mes=${mesParam}&dia=${iso}`, { scroll: false });
  };

  const temFiltroAtivo = termoBusca.trim().length > 0 || filtroStatus !== 'todos';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Buscar por pago a, veículo/placa, descrição, valor ou categoria..."
            className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
          />
          {termoBusca && (
            <button
              type="button"
              onClick={() => setTermoBusca('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFiltroStatus('todos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              filtroStatus === 'todos'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({boletosDoMes.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatus('pendentes')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              filtroStatus === 'pendentes'
                ? 'bg-white text-amber-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A Pagar
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatus('pagos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
              filtroStatus === 'pagos'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pagos
          </button>
        </div>
      </div>

      {temFiltroAtivo && (
        <div className="flex items-center justify-between text-xs text-slate-600 px-1">
          <span>
            Mostrando <strong>{boletosFiltrados.length}</strong> conta(s) filtrada(s) no calendário
          </span>
          <button
            type="button"
            onClick={() => {
              setTermoBusca('');
              setFiltroStatus('todos');
            }}
            className="text-blue-600 hover:text-blue-700 font-medium underline"
          >
            Limpar filtros
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className={diaAtivo ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <CalendarioMensal
            grade={grade}
            boletos={boletosFiltrados}
            ano={ano}
            mes={mes}
            hoje={hoje}
            diaSelecionado={diaAtivo}
            onSelecionarDia={handleSelecionarDia}
          />
        </div>

        {diaAtivo && (
          <div className="lg:col-span-4">
            <PainelDia
              dataISO={diaAtivo}
              boletos={boletosDoDiaAtivo}
              onFechar={() => setDiaAtivo(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
