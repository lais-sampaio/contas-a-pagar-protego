import { hojeISO, parseMesParam } from "@/lib/datas";
import { listarBoletosDoMes } from "@/lib/queries/boletos";
import CalendarioMensal from "@/components/calendario/CalendarioMensal";
import PainelDia from "@/components/boletos/PainelDia";

interface Props {
  searchParams: Promise<{ mes?: string; dia?: string }>;
}

export default async function PaginaCalendarioMensal({ searchParams }: Props) {
  const params = await searchParams;
  const hoje = hojeISO();
  const { ano, mes } = parseMesParam(params.mes, hoje);
  const boletos = await listarBoletosDoMes(ano, mes);

  const diaSelecionado =
    params.dia && /^\d{4}-\d{2}-\d{2}$/.test(params.dia) ? params.dia : hoje;

  const boletosDoDia = boletos.filter(
    (b) => b.data_pagamento_prevista === diaSelecionado
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <CalendarioMensal
        ano={ano}
        mes={mes}
        hoje={hoje}
        boletos={boletos}
        diaSelecionado={diaSelecionado}
      />

      <PainelDia
        dia={diaSelecionado}
        hoje={hoje}
        boletos={boletosDoDia}
      />
    </div>
  );
}
