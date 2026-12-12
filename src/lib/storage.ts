import { createClient } from "@/lib/supabase/client";
import { BUCKET, TAMANHO_MAXIMO, TIPOS_PERMITIDOS } from "@/lib/constantes";

export type PastaArquivo = "boletos" | "comprovantes";

export interface ArquivoEnviado {
  path: string;
  nome: string;
}

export function validarArquivo(arquivo: File): string | null {
  if (!TIPOS_PERMITIDOS.includes(arquivo.type)) {
    return "Formato não permitido. Envie PDF, PNG, JPG ou WEBP.";
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return `Arquivo muito grande. O limite é ${TAMANHO_MAXIMO / 1024 / 1024} MB.`;
  }
  return null;
}

function limparNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-80);
}

/** Envia para {user_id}/{pasta}/{uuid}-{nome}. Lança Error se falhar. */
export async function enviarArquivo(
  arquivo: File,
  pasta: PastaArquivo
): Promise<ArquivoEnviado> {
  const erroValidacao = validarArquivo(arquivo);
  if (erroValidacao) throw new Error(erroValidacao);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada. Entre novamente.");

  const path = `${user.id}/${pasta}/${crypto.randomUUID()}-${limparNome(arquivo.name)}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, arquivo, { contentType: arquivo.type, upsert: false });

  if (error) {
    throw new Error(`Não foi possível enviar o arquivo: ${error.message}`);
  }

  return { path, nome: arquivo.name };
}

/** Usado para desfazer um upload quando o salvamento no banco falha. */
export async function removerArquivoEnviado(path: string): Promise<void> {
  const supabase = createClient();
  await supabase.storage.from(BUCKET).remove([path]);
}
