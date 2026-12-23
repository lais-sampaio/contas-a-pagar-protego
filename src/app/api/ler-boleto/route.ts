import { NextResponse } from 'next/server';
import { extrairBoletoDeTexto } from '@/lib/leitorBoleto';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const arquivo = (formData.get('arquivo') || formData.get('file')) as File | null;

    if (!arquivo) {
      return NextResponse.json({ erro: 'Nenhum arquivo foi enviado.' }, { status: 400 });
    }

    const buffer = Buffer.from(await arquivo.arrayBuffer());
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const parsed = await pdfParse(buffer);
    const dados = extrairBoletoDeTexto(parsed?.text || '');

    return NextResponse.json({ dados });
  } catch (err: unknown) {
    console.error('Erro na rota /api/ler-boleto:', err);
    return NextResponse.json({ dados: null });
  }
}
