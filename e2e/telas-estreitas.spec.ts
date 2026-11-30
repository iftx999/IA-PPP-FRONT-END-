import { expect, test } from '@playwright/test';
import { entrar } from './login';

const ROTAS = [
  '/inicio',
  '/painel',
  '/metas',
  '/sem-ligacao',
  '/mapa',
  '/alertas',
  '/contratos',
  '/simulador',
  '/ordens',
  '/roteirizacao',
  '/operacao',
  '/operacao?aba=indicadores',
  '/campanhas',
  '/servicos',
  '/servicos/novo',
  '/logradouros',
  '/equipes',
  '/celulares',
  '/minhas-ordens',
  '/assistente',
  '/admin/unidades',
  '/admin/usuarios',
  '/admin/perfis',
  '/admin/integracoes',
  '/admin/titular',
];

/** No celular (390px) o menu abre como gaveta e nenhuma tela rola para o lado (tabelas rolam dentro do cartão). */
test.describe('Telas estreitas', () => {
  test('menu em gaveta e nenhuma tela maior que a janela', async ({ page }) => {
    test.setTimeout(180_000);
    await entrar(page, 'admin@exemplo.dev', '/painel');
    await page.setViewportSize({ width: 390, height: 844 });

    const menu = page.getByRole('navigation', { name: 'Menu principal' });
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await menu.getByRole('link', { name: 'Programação de OS' }).click();
    await expect(page).toHaveURL(/\/ordens/);
    await expect(menu).toBeHidden();

    // Tema e sair ficam no menu da conta.
    await page.getByRole('button', { name: /menu da conta/ }).click();
    await expect(page.getByRole('menuitem', { name: 'Sair', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    for (const rota of ROTAS) {
      await test.step(rota, async () => {
        await page.goto(rota);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        const largura = await page.evaluate(() => document.documentElement.scrollWidth);
        expect.soft(largura, `${rota} passa da largura da janela`).toBeLessThanOrEqual(390);
      });
    }
  });
});
