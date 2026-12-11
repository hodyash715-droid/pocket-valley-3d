import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: false,
    watch: {
      ignored: [
        '**/.pv-check/**',
        '**/VIDO TEST/**',
        '**/naroto test/**',
        '**/Pocket-Valley-Codex/**',
        '**/dist/**',
        '**/*.html~',
        '**/Pocket-Valley-3D.html',
      ],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Models are inlined so the game can ship as one self-contained HTML file.
    assetsInlineLimit: 64 * 1024 * 1024,
  },
});
