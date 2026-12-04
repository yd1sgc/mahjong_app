import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/lib/mahjong/**/*.ts'],
      exclude: [
        'src/lib/mahjong/index.ts',
        '**/*.d.ts',
        '**/types/**',
      ],
    },
  },
});
