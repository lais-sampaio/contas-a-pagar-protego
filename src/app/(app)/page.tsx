import { gradeDoMes, hojeISO, parseMesParam } from "@/lib/datas";
import { buscarBoletosPeriodo } from "@/lib/queries/boletos";
import NavegacaoPeriodo from "@/components/calendario/NavegacaoPeriodo";
import ResumoDoMes from "@/components/calendario/ResumoDoMes";
import VisaoCalendarioComBusca from "@/components/calendario/VisaoCalendarioComBusca";

interface Props {
  searchParams: Promise<{ mes?: string; dia?: string }>;
}

export default async function PaginaCalendario({ searchParams }: Props) {
  const params = await searchParams;

  const hoje = hojeISO();
  const { ano, mes } = parseMesParam(params.mes, hoje);
  const diaSelecionado =
    params.dia && /^\d{4}-\d{2}-\d{2}$/.test(params.dia) ? params.dia : null;

  const grade = gradeDoMes(ano, mes);
  const { boletos, erro } = await buscarBoletosPeriodo(
    grade[0].iso,
    grade[grade.length - 1].iso
  );

  const prefixoMes = `${ano}-${String(mes + 1).padStart(2, "0")}`;
  const boletosDoMes = boletos.filter((b) =>
    b.data_pagamento_prevista.startsWith(prefixoMes)
  );

  return (
    <div className="space-y-4">
      <NavegacaoPeriodo ano={ano} mes={mes} hoje={hoje} visao="mensal" />

      {erro && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Não foi possível carregar os boletos: {erro}
        </p>
      )}

      <ResumoDoMes boletos={boletosDoMes} ano={ano} mes={mes} />

      <VisaoCalendarioComBusca
        grade={grade}
        boletos={boletos}
        ano={ano}
        mes={mes}
        hoje={hoje}
        diaSelecionado={diaSelecionado}
      />
    </div>
  );
}
