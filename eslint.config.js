import { defineConfig } from 'eslint-config-fans';

export default defineConfig({
  typescript: true,
  prettier: true,
  node: true,
}, {
  rules: {
    'no-console': 'off',
    'unicorn/no-process-exit': 'off',
  }
});
