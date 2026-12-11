import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['dist/**'] },
  { files: ['**/*.mjs'], extends: [js.configs.recommended] },
  { files: ['src/**/*.{ts,tsx}'], extends: [tseslint.configs.recommended] },
)
