"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { deslocarMes, mesParam } from "@/lib/datas";
import { nomeMes } from "@/lib/formatadores";

interface Props {
  ano: number;
  mes: number; // 0 a 11
  hoje: string; // YYYY-MM-DD (vem do servidor)
  visao: "mensal" | "anual";
}

const selectClasse =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const botaoSetaClasse =
  "rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-50";

export default function NavegacaoPeriodo({ ano, mes, hoje, visao }: Props) {
  const router = useRouter();
  const anoHoje = Number(hoje.slice(0, 4));
  const mesHoje = Number(hoje.slice(5, 7)) - 1;

  function hrefPeriodo(a: number, m: number) {
    return visao === "mensal" ? `/?mes=${mesParam(a, m)}` : `/ano?ano=${a}`;
  }

  const anterior =
    visao === "mensal" ? deslocarMes(ano, mes, -1) : { ano: ano - 1, mes };
  const proximo =
    visao === "mensal" ? deslocarMes(ano, mes, 1) : { ano: ano + 1, mes };

  const anos = Array.from({ length: 11 }, (_, i) => ano - 5 + i);

  const mesDaVisaoMensal =
    visao === "mensal" ? mes : ano === anoHoje ? mesHoje : 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Link
          href={hrefPeriodo(anterior.ano, anterior.mes)}
          className={botaoSetaClasse}
          aria-label={visao === "mensal" ? "Mês anterior" : "Ano anterior"}
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>

        {visao === "mensal" && (
          <select
            value={mes}
            onChange={(e) =>
              router.push(hrefPeriodo(ano, Number(e.target.value)))
            }
            className={selectClasse}
            aria-label="Mês"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>
                {nomeMes(i)}
              </option>
            ))}
          </select>
        )}

        <select
          value={ano}
          onChange={(e) => router.push(hrefPeriodo(Number(e.target.value), mes))}
          className={selectClasse}
          aria-label="Ano"
        >
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <Link
          href={hrefPeriodo(proximo.ano, proximo.mes)}
          className={botaoSetaClasse}
          aria-label={visao === "mensal" ? "Próximo mês" : "Próximo ano"}
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <Link
          href={visao === "mensal" ? "/" : "/ano"}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Hoje
        </Link>

        <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm font-medium">
          <Link
            href={`/?mes=${mesParam(ano, mesDaVisaoMensal)}`}
            className={cn(
              "px-3 py-2",
              visao === "mensal"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 hover:bg-slate-50"
            )}
          >
            Mensal
          </Link>
          <Link
            href={`/ano?ano=${ano}`}
            className={cn(
              "px-3 py-2",
              visao === "anual"
                ? "bg-emerald-600 text-white"
                : "text-slate-700 hover:bg-slate-50"
            )}
          >
            Anual
          </Link>
        </div>
      </div>
    </div>
  );
}
