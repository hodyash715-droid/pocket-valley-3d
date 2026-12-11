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
  },
});
