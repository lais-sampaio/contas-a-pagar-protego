import Link from "next/link";
import { getDay } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { deISO, hojeISO } from "@/lib/datas";
import {
  formatarDataBR,
  formatarMoeda,
  nomeDiaSemana,
  pluralBoletos,
} from "@/lib/formatadores";
import { buscarResumoDiario } from "@/lib/queries/resumo";

type Tom = "neutro" | "hoje" | "fds" | "atraso";

const TONS: Record<Tom, { caixa: string; icone: string; valor: string }> = {
  neutro: {
    caixa: "border-slate-200 bg-white",
    icone: "bg-slate-100 text-slate-500",
    valor: "text-slate-900",
  },
  hoje: {
    caixa: "border-emerald-300 bg-emerald-50",
    icone: "bg-emerald-100 text-emerald-700",
    valor: "text-emerald-900",
  },
  fds: {
    caixa: "border-amber-300 bg-amber-50",
    icone: "bg-amber-100 text-amber-700",
    valor: "text-amber-900",
  },
  atraso: {
    caixa: "border-red-300 bg-red-50",
    icone: "bg-red-100 text-red-700",
    valor: "text-red-900",
  },
};

interface CartaoProps {
  href: string | null;
  titulo: string;
  valor: string;
  detalhe: string;
  tom: Tom;
  Icone: LucideIcon;
}

function Cartao({ href, titulo, valor, detalhe, tom, Icone }: CartaoProps) {
  const t = TONS[tom];
  const classe = cn(
    "flex items-center gap-3 rounded-xl border p-4 transition",
    t.caixa,
    href && "hover:brightness-95"
  );

  const conteudo = (
    <>
      <div className={cn("rounded-lg p-2.5", t.icone)}>
        <Icone className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-600">{titulo}</p>
        <p className={cn("text-xl font-bold leading-tight", t.valor)}>
          {valor}
        </p>
        <p className="text-xs text-slate-600">{detalhe}</p>
      </div>
    </>
  );

  return href ? (
    <Link href={href} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

const linkDia = (iso: string) => `/?mes=${iso.slice(0, 7)}&dia=${iso}`;

export default async function BannerResumoDiario() {
  const hoje = hojeISO();
  const { resumo, primeiroAtrasado, primeiroFimDeSemana, erro } =
    await buscarResumoDiario(hoje);

  if (erro) {
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        Não foi possível carregar o resumo diário: {erro}
      </p>
    );
  }

  const tudoEmDia =
    resumo.qtd_hoje === 0 &&
    resumo.qtd_fim_de_semana === 0 &&
    resumo.qtd_atrasados === 0;

  return (
    <section aria-label="Resumo diário" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span className="font-semibold text-slate-800">Resumo de hoje</span>
        <span>
          {nomeDiaSemana(getDay(deISO(hoje)))}, {formatarDataBR(hoje)}
        </span>
        {tudoEmDia && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Tudo em dia
          </span>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Cartao
          href={linkDia(hoje)}
          titulo="Total a pagar hoje"
          valor={formatarMoeda(resumo.total_a_pagar_hoje)}
          detalhe={
            resumo.qtd_hoje > 0
              ? `${pluralBoletos(resumo.qtd_hoje)} pendente${resumo.qtd_hoje === 1 ? "" : "s"}`
              : "Nada pendente para hoje"
          }
          tom={resumo.qtd_hoje > 0 ? "hoje" : "neutro"}
          Icone={CalendarCheck}
        />

        <Cartao
          href={resumo.qtd_fim_de_semana > 0 ? primeiroFimDeSemana : null}
          titulo="Fim de semana ou feriado aguardando transferência"
          valor={pluralBoletos(resumo.qtd_fim_de_semana)}
          detalhe={
            resumo.qtd_fim_de_semana > 0
              ? "Clique para transferir para dia útil"
              : "Nenhum boleto em fim de semana ou feriado"
          }
          tom={resumo.qtd_fim_de_semana > 0 ? "fds" : "neutro"}
          Icone={AlertTriangle}
        />

        <Cartao
          href={resumo.qtd_atrasados > 0 ? primeiroAtrasado : null}
          titulo="Boletos em atraso"
          valor={pluralBoletos(resumo.qtd_atrasados)}
          detalhe={
            resumo.qtd_atrasados > 0
              ? `${formatarMoeda(resumo.total_atrasado)} em atraso`
              : "Nenhum boleto atrasado"
          }
          tom={resumo.qtd_atrasados > 0 ? "atraso" : "neutro"}
          Icone={AlertCircle}
        />
      </div>
    </section>
  );
}
