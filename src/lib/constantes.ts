export const BUCKET =
  process.env.NEXT_PUBLIC_STORAGE_BUCKET ?? "documentos-boletos";

export const TIPOS_PERMITIDOS = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
];

export const TAMANHO_MAXIMO = 10 * 1024 * 1024; // 10 MB (igual ao bucket)
