import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const projectRoot = fileURLToPath(new URL('../', import.meta.url))
  const { API_PREFIX: apiPrefix = '/api' } = loadEnv(mode, projectRoot, 'API_PREFIX')

  return {
    define: { 'import.meta.env.VITE_API_PREFIX': JSON.stringify(apiPrefix) },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        '^/api(?=/|$)': {
          target: 'http://127.0.0.1:8000',
          rewrite: path => path.replace(/^\/api/, apiPrefix),
        },
      },
    },
  }
})
