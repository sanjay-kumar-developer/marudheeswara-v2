import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    strictPort: true,
    // /api is served by the Express server (see server/) — Part B backend.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    strictPort: true,
  },
  build: {
    target: 'es2019',
    chunkSizeWarningLimit: 900,
    modulePreload: {
      polyfill: true,
      // Never preload lazy 3D chunks; only download when a capable device
      // reaches the interactive thali stage.
      resolveDependencies(filename, deps) {
        return deps.filter((d) => !/[\\/](three|ThaliStage|StageEffects|SceneCanvas)-.*\.js$/.test(d))
      },
    },
    rollupOptions: {
      output: {
        // Natural code-splitting: the 3D scene is only reachable through the
        // lazy import, so rolldown splits it into its own on-demand chunk
        // (shared transform helpers stay on the eager side).
      },
    },
  },
})
