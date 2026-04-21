/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverExternalPackages: ['@libsql/client'],
  },
};

module.exports = nextConfig;
