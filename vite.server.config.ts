import { defineConfig } from 'vite'

/**
 * Builds the Node side (AI server + eval runner) into dist-server/ as self-contained ES modules,
 * so the runtime image needs only Node and these files: no node_modules.
 */
export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    outDir: 'dist-server',
    emptyOutDir: true,
    target: 'node24',
    rolldownOptions: {
      input: { server: 'ai-server/index.ts', eval: 'eval/run.ts' },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' },
    },
  },
  ssr: { noExternal: true, target: 'node' },
})
