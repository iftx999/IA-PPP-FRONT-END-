import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { entrar } from './login';

/** Atendimento ao titular (ADR 0041 do back-end): relatório de uma matrícula, confirmação negativa e acesso. */
test.describe('Atendimento ao titular', () => {
  test('relatório da matrícula, impressão e matrícula sem dados', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/admin/titular');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atendimento ao titular');
    await expect(
      page
        .getByRole('navigation', { name: 'Menu principal' })
        .getByRole('link', { name: 'Atendimento ao titular' }),
    ).toBeAttached();

    // Sem dados: o formulário pede os dois campos.
    await page.getByRole('button', { name: 'Gerar relatório' }).click();
    await expect(page.getByText('Informe a matrícula.')).toBeVisible();
    await expect(page.getByText('Informe o protocolo.')).toBeVisible();

    await page.getByLabel('Matrícula do imóvel').fill('2001516');
    await page.getByLabel('Protocolo do pedido').fill(`E2E-${Date.now()}`);
    await page.getByRole('button', { name: 'Gerar relatório' }).click();
    await expect(
      page.getByRole('heading', { name: /Relatório da matrícula 2001516/ }),
    ).toBeVisible();
    const resumo = page.getByRole('region', { name: 'O que a Aurora guarda' });
    await expect(resumo).toContainText('12 competências');
    const situacoes = page.getByRole('region', { name: 'Situação mensal' });
    await expect(situacoes.getByRole('row')).toHaveCount(13);
    await expect(page.getByRole('button', { name: 'Imprimir ou salvar PDF' })).toBeVisible();
    await page.screenshot({ path: 'e2e/capturas/titular.png', fullPage: true });

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      axe.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => v.id),
    ).toEqual([]);

    // JSON para o titular.
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar dados (JSON)' }).click();
    expect((await download).suggestedFilename()).toMatch(/^titular-E2E-\d+\.json$/);

    // Impressão: só o relatório, sem menu nem formulário.
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Gerar relatório' })).toBeHidden();
    await expect(page.getByRole('heading', { name: /Relatório da matrícula/ })).toBeVisible();
    await page.emulateMedia({ media: 'screen' });

    // Matrícula que a Aurora não guarda: confirmação negativa.
    await page.getByRole('button', { name: 'Novo pedido' }).click();
    await page.getByLabel('Matrícula do imóvel').fill('0000000000');
    await page.getByLabel('Protocolo do pedido').fill('E2E-negativo');
    await page.getByRole('button', { name: 'Gerar relatório' }).click();
    await expect(
      page.getByText('A Aurora não guarda dados desta matrícula no seu escopo.'),
    ).toBeVisible();
  });

  test('perfil sem a permissão não vê a tela no menu', async ({ page }) => {
    await entrar(page, 'diretoria@exemplo.dev', '/painel');
    await expect(
      page
        .getByRole('navigation', { name: 'Menu principal' })
        .getByRole('link', { name: 'Atendimento ao titular' }),
    ).toHaveCount(0);
    await page.goto('/admin/titular');
    await expect(
      page.getByText('Seu perfil não permite atender pedidos de titulares.'),
    ).toBeVisible();
  });
});
