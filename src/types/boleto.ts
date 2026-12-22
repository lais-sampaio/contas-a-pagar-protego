export type StatusBoleto = 'pendente' | 'pago';

export interface Boleto {
  id: string;
  user_id?: string;
  fornecedor: string;
  veiculo_placa?: string | null;
  descricao?: string | null;
  valor: number;
  data_vencimento: string; // YYYY-MM-DD
  data_pagamento_prevista: string; // YYYY-MM-DD
  data_pagamento?: string | null; // YYYY-MM-DD
  codigo_barras?: string | null;
  categoria?: string | null;
  observacoes?: string | null;
  status: StatusBoleto;
  boleto_path?: string | null;
  boleto_nome?: string | null;
  comprovante_path?: string | null;
  comprovante_nome?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BoletoFormData {
  fornecedor: string;
  veiculo_placa?: string;
  descricao?: string;
  valor: number;
  data_vencimento: string;
  data_pagamento_prevista: string;
  codigo_barras?: string;
  categoria?: string;
  observacoes?: string;
  status?: StatusBoleto;
  data_pagamento?: string | null;
  boleto_path?: string | null;
  boleto_nome?: string | null;
  comprovante_path?: string | null;
  comprovante_nome?: string | null;
}
