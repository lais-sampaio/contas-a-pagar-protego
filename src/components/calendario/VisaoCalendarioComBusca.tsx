"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { mesParam, type DiaGrade } from "@/lib/datas";
import { formatarMoeda } from "@/lib/formatadores";
import type { Boleto } from "@/types/boleto";
import ResumoDoMes from "@/components/calendario/ResumoDoMes";
import CalendarioMensal from "@/components/calendario/CalendarioMensal";
import PainelDia from "@/components/boletos/PainelDia";

interface Props {
  grade: DiaGrade[];
  boletos: Boleto[];
  ano: number;
  mes: number;
  hoje: string;
  diaSelecionado: string | null;
}

type FiltroStatus = "todos" | "pendente" | "pago";

const ROTULO_FORMA: Record<string, string> = {
  boleto: "boleto",
  pix: "pix",
  cartao: "cartao cartão",
  dinheiro: "dinheiro",
};

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function VisaoCalendarioComBusca({
  grade,
  boletos,
  ano,
  mes,
  hoje,
  diaSelecionado,
}: Props) {
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("todos");

  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return boletos.filter((b) => {
      if (filtroStatus !== "todos" && b.status !== filtroStatus) return false;
      if (!termo) return true;

      const extra = b as Boleto & { forma_pagamento?: string | null };
      const forma =
        ROTULO_FORMA[(extra.forma_pagamento ?? "boleto").toLowerCase()] ??
        "boleto";
      const valorTexto = formatarMoeda(b.valor);
      const valorPuro = b.valor.toFixed(2).replace(".", ",");

      const alvo = normalizar(
        `${b.descricao} ${b.fornecedor ?? ""} ${b.observacoes ?? ""} ${b.codigo_barras ?? ""} ${forma} ${valorTexto} ${valorPuro}`
      );
      return alvo.includes(termo);
    });
  }, [boletos, busca, filtroStatus]);

  const temFiltroAtivo = busca.trim().length > 0 || filtroStatus !== "todos";

  const boletosDoDia = diaSelecionado
    ? filtrados.filter((b) => b.data_pagamento_prevista === diaSelecionado)
    : [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por descrição, fornecedor, valor (ex: 1.027,64) ou Pix..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-8 text-sm text-slate-900 outline-none transition focus:border-[#1B2B44] focus:bg-white"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "todos", label: "Todos" },
              { id: "pendente", label: "A pagar" },
              { id: "pago", label: "Pagos" },
            ] as const
          ).map((opcao) => {
            const ativo = filtroStatus === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                onClick={() => setFiltroStatus(opcao.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  ativo
                    ? "bg-[#1B2B44] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opcao.label}
              </button>
            );
          })}

          {temFiltroAtivo && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setFiltroStatus("todos");
              }}
              className="ml-1 text-xs font-medium text-slate-500 underline hover:text-[#1B2B44]"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      <ResumoDoMes boletos={filtrados} ano={ano} mes={mes} />

      <CalendarioMensal
        grade={grade}
        boletos={filtrados}
        hoje={hoje}
        diaSelecionado={diaSelecionado}
      />

      {diaSelecionado && (
        <PainelDia
          dia={diaSelecionado}
          boletos={boletosDoDia}
          hoje={hoje}
          fecharHref={`/?mes=${mesParam(ano, mes)}`}
        />
      )}
    </div>
  );
}
