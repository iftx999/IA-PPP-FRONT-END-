import { defineConfig, devices } from '@playwright/test';

/**
 * E2E contra o ambiente local completo (infra/compose.yaml do back-end + API + ng serve).
 * Usuários de desenvolvimento do realm "aurora" (senha aurora-dev).
 */
const NAVEGADOR = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } };
/** Specs que criam os dados usados por execucao, ordens e contatos. */
const PREPARACAO = ['**/logradouros.spec.ts', '**/campanhas.spec.ts'];

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: process.env['AURORA_URL'] ?? 'http://localhost:4200',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [
    // Dados de que outros specs dependem (rua importada, equipe com o admin): rodam antes, para a suíte passar
    // também num banco novo, sem depender da ordem alfabética dos arquivos.
    { name: 'preparacao', testMatch: PREPARACAO, use: NAVEGADOR },
    { name: 'chromium', testIgnore: PREPARACAO, dependencies: ['preparacao'], use: NAVEGADOR },
  ],
});
