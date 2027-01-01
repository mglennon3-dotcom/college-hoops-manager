import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the site from a sub-path named after the repository.
  base: '/college-hoops-manager/',
  plugins: [svelte()],
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
