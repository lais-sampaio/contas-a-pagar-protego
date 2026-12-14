import { NextResponse } from "next/server";
import { extrairBoletoDeTexto } from "@/lib/leitorBoleto";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ dados: null }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
    const resultado = await pdfParse(buffer);
    const dados = extrairBoletoDeTexto(resultado.text || "");

    return NextResponse.json({ dados });
  } catch {
    return NextResponse.json({ dados: null }, { status: 200 });
  }
}
