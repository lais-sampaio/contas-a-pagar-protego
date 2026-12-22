export type StatusBoleto = 'pendente' | 'pago' | 'atrasado';

export interface Boleto {
  id: string;
  fornecedor: string;
  veiculo_placa?: string | null;
  descricao?: string | null;
  valor: number;
  data_vencimento: string; // YYYY-MM-DD
  data_prevista_pagamento: string; // YYYY-MM-DD
  data_pagamento?: string | null; // YYYY-MM-DD
  codigo_barras?: string | null;
  categoria?: string | null;
  observacoes?: string | null;
  status: StatusBoleto;
  arquivo_path?: string | null;
  arquivo_nome?: string | null;
  arquivo_tipo?: string | null;
  comprovante_path?: string | null;
  comprovante_nome?: string | null;
  comprovante_tipo?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BoletoFormData {
  fornecedor: string;
  veiculo_placa?: string;
  descricao?: string;
  valor: number;
  data_vencimento: string;
  data_prevista_pagamento: string;
  codigo_barras?: string;
  categoria?: string;
  observacoes?: string;
  status?: StatusBoleto;
  data_pagamento?: string | null;
  arquivo_path?: string | null;
  arquivo_nome?: string | null;
  arquivo_tipo?: string | null;
  comprovante_path?: string | null;
  comprovante_nome?: string | null;
  comprovante_tipo?: string | null;
}

export interface ResumoDiario {
  atrasados: { quantidade: number; total: number };
  hoje: { quantidade: number; total: number };
  proximos7Dias: { quantidade: number; total: number };
  mes: {
    pendentes: { quantidade: number; total: number };
    pagos: { quantidade: number; total: number };
    geral: { quantidade: number; total: number };
  };
}
