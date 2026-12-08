/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['mysql2', '@electric-sql/pglite', 'pg', 'jszip'],
  images: {
    unoptimized: true,
  },
}

export default nextConfig
