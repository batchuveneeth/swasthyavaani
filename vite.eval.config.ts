import { defineConfig } from 'vite'

/**
 * Builds the understanding eval runner (`npm run eval`) into dist-eval/ as a self-contained ES module.
 */
export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    outDir: 'dist-eval',
    emptyOutDir: true,
    target: 'node24',
    rolldownOptions: {
      input: { eval: 'eval/run.ts' },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' },
    },
  },
  ssr: { noExternal: true, target: 'node' },
})
