import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['**/node_modules/**', '**/.next/**', '**/dist/**', '**/next-env.d.ts', '.npm-cache/**']),
  { files: ['apps/api/**/*.ts', 'packages/**/*.ts'], extends: [tseslint.configs.recommended] },
  ...nextVitals.map((config) => ({ ...config, files: ['apps/web/**/*.{ts,tsx,js,mjs}'] })),
  { settings: { next: { rootDir: 'apps/web/' } } },
]);
