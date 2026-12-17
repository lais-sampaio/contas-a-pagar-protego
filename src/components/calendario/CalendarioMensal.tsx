import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { agruparPorDia } from "@/lib/calendario";
import type { DiaGrade } from "@/lib/datas";
import type { Boleto } from "@/types/boleto";
import CelulaDia from "@/components/calendario/CelulaDia";

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface Props {
  grade: DiaGrade[];
  boletos: Boleto[];
  hoje: string;
  diaSelecionado: string | null;
}

export default function CalendarioMensal({
  grade,
  boletos,
  hoje,
  diaSelecionado,
}: Props) {
  const porDia = agruparPorDia(boletos);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
        <div className="grid grid-cols-7 gap-px">
          {DIAS_SEMANA.map((nome, i) => (
            <div
              key={nome}
              className={cn(
                "bg-slate-100 py-2 text-center text-xs font-semibold uppercase tracking-wide",
                i === 0 || i === 6 ? "text-amber-700" : "text-slate-600"
              )}
            >
              {nome}
            </div>
          ))}

          {grade.map((dia) => (
            <CelulaDia
              key={dia.iso}
              dia={dia}
              resumo={porDia[dia.iso]}
              hoje={hoje}
              selecionado={dia.iso === diaSelecionado}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-emerald-600" /> Hoje
        </span>
        <span className="flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4 text-red-600" /> Vencido
        </span>
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-amber-600" /> Fim de semana ou
          feriado (transferir para dia útil)
        </span>
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Tudo pago
        </span>
      </div>
    </div>
  );
}
