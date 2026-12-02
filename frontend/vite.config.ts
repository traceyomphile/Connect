
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const backend = env.BACKEND_URL || 'http://127.0.0.1:8000'

  const allowedHosts = (env.DEV_ALLOWED_HOSTS || '')
    .split(',')
    .map(host => host.trim())
    .filter(Boolean)

  return {
    plugins: [react()],

    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts,

      https: {
        key: readFileSync('certs/key.pem'),
        cert: readFileSync('certs/cert.pem'),
      },

      proxy: {
        '/api': {
          target: backend,
          changeOrigin: true,
        },

        '/ws': {
          target: backend,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  }
})
