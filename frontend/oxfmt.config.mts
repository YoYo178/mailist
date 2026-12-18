import { defineConfig } from 'oxfmt';

export default defineConfig({
  ignorePatterns: ['.next/**', 'out/**', 'coverage/**', 'next-env.d.ts', 'pnpm-lock.yaml'],
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  endOfLine: 'lf',
  semi: true,
  singleQuote: true,
  jsxSingleQuote: false,
  trailingComma: 'all',
  arrowParens: 'always',

  sortImports: {
    internalPattern: ['@/'],
    sortSideEffects: false,
  },
  sortTailwindcss: {
    stylesheet: './src/app/globals.css',
    functions: ['cn', 'clsx', 'cva', 'twMerge'],
  },
  sortPackageJson: false,
});
