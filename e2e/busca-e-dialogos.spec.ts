import { expect, test } from '@playwright/test';
import { entrar } from './login';

test.describe('Busca geral e diálogos', () => {
  test('Ctrl+K leva a uma tela, a uma unidade e a uma matrícula', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/painel');
    const campo = page.getByRole('combobox', { name: 'Buscar em toda a Aurora' });

    await page.keyboard.press('Control+k');
    await campo.fill('roteiriz');
    await expect(page.getByRole('option', { name: /Roteirização/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/roteirizacao/);
    await expect(campo).toBeHidden();

    await page.getByRole('button', { name: /^Buscar tela/ }).click();
    await campo.fill('cidade b sul');
    await page.getByRole('option', { name: /Cidade B Sul/ }).click();
    await expect(page).toHaveURL(/\/painel\?unidade=/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cidade B Sul');

    await page.keyboard.press('Control+k');
    await campo.fill('1000001');
    await page.getByRole('option', { name: /OS ou matrícula 1000001/ }).click();
    await expect(page).toHaveURL(/\/ordens\?busca=1000001/);
    await expect(page.getByRole('searchbox', { name: 'Buscar OS' })).toHaveValue('1000001');

    await page.keyboard.press('Control+k');
    await campo.fill('zzzzz');
    await expect(page.getByText('Nada encontrado para “zzzzz”.')).toBeVisible();
  });

  test('Esc e clique fora não apagam o que foi digitado', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/equipes');
    const nova = page.getByRole('dialog', { name: 'Nova equipe' });
    const pergunta = page.getByRole('dialog', { name: 'Fechar sem salvar?' });

    // Sem nada digitado, Esc fecha direto.
    await page.getByRole('button', { name: 'Nova equipe' }).click();
    await page.keyboard.press('Escape');
    await expect(nova).toBeHidden();

    await page.getByRole('button', { name: 'Nova equipe' }).click();
    await nova.getByLabel('Nome').fill('Equipe pela metade');
    await page.keyboard.press('Escape');
    await pergunta.getByRole('button', { name: 'Continuar preenchendo' }).click();
    await expect(nova.getByLabel('Nome')).toHaveValue('Equipe pela metade');
    await expect(pergunta).toBeHidden();

    // Esc na pergunta volta ao formulário.
    await page.keyboard.press('Escape');
    await expect(pergunta).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(pergunta).toBeHidden();
    await expect(nova).toBeVisible();

    await page.mouse.click(5, 5);
    await pergunta.getByRole('button', { name: 'Fechar sem salvar' }).click();
    await expect(nova).toBeHidden();
  });

  test('menu recolhe os cadastros, lembra a escolha e o teclado vai direto ao conteúdo', async ({
    page,
  }) => {
    await entrar(page, 'admin@exemplo.dev', '/painel');
    const menu = page.getByRole('navigation', { name: 'Menu principal' });
    const equipes = menu.getByRole('link', { name: 'Equipes' });
    await expect(equipes).toBeHidden();
    await menu.getByRole('button', { name: 'Cadastros de campo' }).click();
    await expect(equipes).toBeVisible();
    await page.reload();
    await expect(equipes).toBeVisible();

    await equipes.click();
    await expect(page.getByRole('main')).toBeFocused();
    await page.getByRole('button', { name: 'Pular para o conteúdo' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('falha ao carregar oferece tentar de novo', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/painel');
    let falhar = true;
    await page.route('**/api/v1/equipes', (rota) =>
      falhar ? rota.fulfill({ status: 503, body: '' }) : rota.continue(),
    );
    await page.goto('/equipes');
    const aviso = page
      .getByRole('alert')
      .filter({ hasText: 'Não foi possível carregar as equipes.' });
    await expect(aviso).toBeVisible();
    falhar = false;
    await aviso.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.locator('.lista, .vazio').first()).toBeVisible();
  });

  test('nenhum texto menor que 12 px nas telas de uso diário', async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page, 'admin@exemplo.dev', '/painel');
    for (const rota of [
      '/inicio',
      '/painel',
      '/metas',
      '/ordens?status=TODAS',
      '/operacao',
      '/servicos',
      '/contratos',
      '/admin/perfis',
      '/admin/integracoes',
    ]) {
      await page.goto(rota);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const pequenos = await page.evaluate(() =>
        [...document.querySelectorAll('main *, aside.lateral *')]
          .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
          .filter(
            (e) =>
              !e.closest('[aria-hidden=true], .maplibregl-map') && e.getClientRects().length > 0,
          )
          .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12)
          .map((e) => `${e.tagName}.${e.className}`),
      );
      expect.soft(pequenos, rota).toEqual([]);
    }
  });
});
