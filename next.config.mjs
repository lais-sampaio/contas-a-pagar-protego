/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Sem ESLint instalado, o build não precisa checar lint.
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Se o build do Render falhar só por erro de tipo e você precisar subir
  // com urgência, descomente as 3 linhas abaixo (não é o recomendado):
  // typescript: {
  //   ignoreBuildErrors: true,
  // },
};

export default nextConfig;
