import { hojeISO } from "@/lib/datas";
import { buscarBoletosPeriodo } from "@/lib/queries/boletos";
import NavegacaoPeriodo from "@/components/calendario/NavegacaoPeriodo";
import ResumoDoMes from "@/components/calendario/ResumoDoMes";
import CalendarioAnual from "@/components/calendario/CalendarioAnual";

interface Props {
  searchParams: Promise<{ ano?: string }>;
}

export default async function PaginaAnual({ searchParams }: Props) {
  const { ano: anoParam } = await searchParams;

  const hoje = hojeISO();
  const anoAtual = Number(hoje.slice(0, 4));
  const anoInformado =
    anoParam && /^\d{4}$/.test(anoParam) ? Number(anoParam) : anoAtual;
  const ano =
    anoInformado >= 2000 && anoInformado <= 2100 ? anoInformado : anoAtual;

  const { boletos, erro } = await buscarBoletosPeriodo(
    `${ano}-01-01`,
    `${ano}-12-31`
  );

  return (
    <div className="space-y-4">
      <NavegacaoPeriodo ano={ano} mes={0} hoje={hoje} visao="anual" />

      {erro && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Não foi possível carregar os boletos: {erro}
        </p>
      )}

      <ResumoDoMes boletos={boletos} ano={ano} />

      <CalendarioAnual ano={ano} boletos={boletos} hoje={hoje} />
    </div>
  );
}
