import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/constantes";

// Uso: /api/boletos/<id>/arquivo?tipo=boleto|comprovante[&baixar=1]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const tipo =
    request.nextUrl.searchParams.get("tipo") === "comprovante"
      ? "comprovante"
      : "boleto";
  const baixar = request.nextUrl.searchParams.get("baixar") === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }

  const { data: boleto } = await supabase
    .from("boletos")
    .select("boleto_path, boleto_nome, comprovante_path, comprovante_nome")
    .eq("id", id)
    .maybeSingle();

  const path = tipo === "boleto" ? boleto?.boleto_path : boleto?.comprovante_path;
  const nome = tipo === "boleto" ? boleto?.boleto_nome : boleto?.comprovante_nome;

  if (!path) {
    return NextResponse.json(
      { erro: "Arquivo não encontrado." },
      { status: 404 }
    );
  }

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 300, baixar ? { download: nome ?? true } : undefined);

  if (error || !data) {
    return NextResponse.json(
      { erro: "Não foi possível gerar o link do arquivo." },
      { status: 500 }
    );
  }

  return NextResponse.redirect(data.signedUrl);
}
