import path from 'node:path';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import dts from 'vite-plugin-dts';
import { defineConfig } from 'vitest/config';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const entryFile = path.resolve(rootDir, 'src/lib/index.ts');

export default defineConfig({
  plugins: [
    react(),
    dts({
      entryRoot: path.resolve(rootDir, 'src/lib'),
      include: ['src/lib'],
      exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx']
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src')
    }
  },
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: false
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    coverage: {
      reporter: ['text', 'html'],
      provider: 'v8'
    }
  },
  build: {
    lib: {
      entry: entryFile,
      name: 'VirtualSizeList',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs')
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime']
    },
    sourcemap: true
  }
});
