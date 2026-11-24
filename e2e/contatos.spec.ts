import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { entrar } from './login';

/**
 * Celulares dos imóveis para o "Estou chegando" (ADR 0052): importação pela tela de
 * logradouros, com as linhas recusadas explicadas; o número não volta para a tela. No fim,
 * o celular de teste é tirado do aviso (linha com o telefone em branco).
 */
test.describe('Celulares dos imóveis', () => {
  test('importa, explica as recusas e não mostra o número', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/logradouros');
    await expect(page.locator('.indicador', { hasText: 'Imóveis com celular' })).toBeVisible();
    try {
      await importar(
        page,
        'matricula;telefone\n1000000;(19) 99876-5432\n1000001;1933334444\n9999999;19998765432\n',
      );
      const resultado = page.getByRole('dialog').getByRole('status');
      await expect(resultado.getByText('Importação concluída')).toBeVisible();
      await expect(resultado.locator('dd').nth(1)).toHaveText('1');
      await expect(resultado.locator('dd').nth(3)).toHaveText('2');
      await expect(page.getByRole('table', { name: 'Linhas recusadas' })).toContainText(
        'SMS não chega em fixo',
      );
      await expect(page.getByRole('dialog')).not.toContainText('99876');
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(
        axe.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      await page.screenshot({ path: 'e2e/capturas/contatos-importacao.png' });
      await page.getByRole('button', { name: 'Fechar' }).click();
      await expect(
        page.locator('.indicador', { hasText: 'Imóveis com celular' }).locator('.valor'),
      ).toHaveText(/^[1-9]/);
    } finally {
      await importar(page, 'matricula;telefone\n1000000;\n');
      await page.getByRole('button', { name: 'Fechar' }).click();
    }
  });
});

async function importar(page: import('@playwright/test').Page, csv: string): Promise<void> {
  await page.getByRole('button', { name: 'Importar' }).click();
  await page.getByRole('menuitem', { name: /Celulares/ }).click();
  await page.getByLabel('Arquivo dos celulares').setInputFiles({
    name: 'celulares.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf-8'),
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click();
  await expect(page.getByRole('dialog').getByText('Importação concluída')).toBeVisible();
}
