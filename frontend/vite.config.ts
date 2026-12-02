import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const backend =
    env.VITE_API_URL || 'http://192.168.232.157:8000'

  return {
    plugins: [react()],

    server: {
      host: '0.0.0.0',
      port: 5173,

      proxy: {
        '/api': {
          target: backend,
          changeOrigin: true,
        },

        '/ws': {
          target: backend,
          ws: true,
          changeOrigin: true,
        },
      },
    },
  }
})
