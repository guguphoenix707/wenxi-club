import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import ts from 'typescript-eslint';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import eslintConfigPrettier from 'eslint-config-prettier/flat';

export default defineConfig([
  globalIgnores(['dist/**', '.next/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ts.configs.recommended],
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    settings: {
      'jsx-a11y': {
        components: { Link: 'a', NavLink: 'a' },
      },
    },
    rules: {
      'jsx-a11y/anchor-is-valid': ['error', { specialLink: ['to'] }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportNamespaceSpecifier[local.name="React"]',
          message: '从 react 用具名导入，不要写 import * as React。',
        },
      ],
    },
  },
  eslintConfigPrettier,
]);
