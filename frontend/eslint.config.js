import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Só afeta o recarregamento a quente no desenvolvimento; os contextos exportam o hook junto.
      'react-refresh/only-export-components': 'off',
      // Carregar dados ao montar e limpar formulário ao fechar são o padrão das telas daqui.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
