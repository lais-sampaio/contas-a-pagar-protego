export type StatusBoleto = "pendente" | "pago";

export type FormaPagamento = "boleto" | "pix" | "cartao" | "dinheiro";

export interface Boleto {
  id: string;
  user_id: string;
  descricao: string;
  fornecedor: string | null;
  valor: number;
  forma_pagamento?: FormaPagamento | null;
  codigo_barras: string | null;
  observacoes: string | null;
  data_vencimento: string; // "YYYY-MM-DD" (original, nunca muda)
  data_pagamento_prevista: string; // "YYYY-MM-DD" (usada no calendário)
  data_pagamento_real: string | null;
  status: StatusBoleto;
  boleto_path: string | null;
  boleto_nome: string | null;
  comprovante_path: string | null;
  comprovante_nome: string | null;
  created_at: string;
  updated_at: string;
}

export type NovoBoleto = Pick<
  Boleto,
  "descricao" | "valor" | "data_vencimento"
> &
  Partial<
    Pick<
      Boleto,
      "fornecedor" | "codigo_barras" | "observacoes" | "forma_pagamento"
    >
  >;

export interface ResumoDiario {
  total_a_pagar_hoje: number;
  qtd_hoje: number;
  qtd_fim_de_semana: number;
  qtd_atrasados: number;
  total_atrasado: number;
}

export type SituacaoBoleto = "pago" | "atrasado" | "hoje" | "futuro";

