/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    appDir: false
  },
  api: {
    externalResolver: true,
  }
}

module.exports = nextConfig