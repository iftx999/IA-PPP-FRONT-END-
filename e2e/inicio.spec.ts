import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { entrar } from './login';

const MATRICULAS = ['1000016', '1000036', '1000038'];

/** Página inicial de quem programa e as ações em várias OS: ordenar, exportar (RN-12) e cancelar com um motivo só. */
test.describe('Início e ações em várias OS', () => {
  test('do resumo à lista filtrada, ordenada, exportada e cancelada', async ({ page }) => {
    test.setTimeout(120_000);
    await entrar(page, 'admin@exemplo.dev', '/inicio');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      /^(Bom dia|Boa tarde|Boa noite), /,
    );
    await expect(page.getByRole('region', { name: 'Operação de hoje' })).toBeVisible();
    await expect(page.getByRole('region', { name: /^Adesão/ })).toContainText('%');

    // Atalho: a Nova OS abre direto.
    await page.getByRole('link', { name: 'Nova OS' }).click();
    const nova = page.getByRole('dialog', { name: 'Nova OS' });
    await nova.getByLabel('Serviço').click();
    await page.getByRole('option', { name: 'Vistoria de viabilidade' }).click();
    await nova.getByLabel('Matrículas').fill(MATRICULAS.join('\n'));
    await nova.getByRole('button', { name: 'Criar OS' }).click();
    await nova.getByRole('button', { name: 'Concluir' }).click();
    await expect(nova).toBeHidden();

    // O que ficou a programar aparece no início e abre a lista já filtrada.
    await page.goto('/inicio');
    const aProgramar = page.getByRole('link', { name: /A programar/ });
    await expect(aProgramar).toBeVisible();
    await page.screenshot({ path: 'e2e/capturas/inicio.png', fullPage: true });
    await aProgramar.click();
    await expect(page).toHaveURL(/\/ordens\?status=PLANEJADA/);

    // Ordenar pelo número, nos dois sentidos; a ordem fica na URL.
    const linhas = page
      .getByRole('table')
      .getByRole('row')
      .filter({ hasText: /1000016|1000036|1000038/ });
    await expect(linhas).toHaveCount(3);
    const numeros = async () =>
      (await page.locator('tbody tr td:nth-child(2)').allInnerTexts()).map((t) => parseInt(t, 10));
    await page.getByRole('button', { name: 'OS', exact: true }).click();
    await expect(page).toHaveURL(/ordenar=NUMERO&sentido=asc/);
    await expect
      .poll(async () => {
        const n = await numeros();
        return n.every((v, i) => i === 0 || n[i - 1]! < v);
      })
      .toBe(true);
    await page.getByRole('button', { name: 'OS', exact: true }).click();
    await expect(page).toHaveURL(/sentido=desc/);
    await expect(page.getByRole('columnheader', { name: 'OS', exact: true })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    await expect
      .poll(async () => {
        const n = await numeros();
        return n.every((v, i) => i === 0 || n[i - 1]! > v);
      })
      .toBe(true);

    // Exportar leva os mesmos filtros.
    const [arquivo] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar' }).click(),
    ]);
    expect(arquivo.suggestedFilename()).toBe('ordens-de-servico.csv');
    const csv = await readFile(await arquivo.path(), 'utf-8');
    expect(csv).toContain('os;servico;origem');
    expect(csv).toContain('1000016');
    expect(csv).not.toContain('CANCELADA');

    // Cancelar as três com um motivo só.
    for (const matricula of MATRICULAS) {
      await linhas.filter({ hasText: matricula }).getByRole('checkbox').check();
    }
    const barra = page.getByRole('region', { name: 'OS selecionadas' });
    await expect(barra).toContainText('3 OS selecionadas');
    await page.screenshot({ path: 'e2e/capturas/ordens-selecao.png' });
    await barra.getByRole('button', { name: 'Cancelar 3 OS' }).click();
    const cancelar = page.getByRole('dialog', { name: 'Cancelar 3 OS' });
    await cancelar.getByRole('button', { name: 'Cancelar 3 OS' }).click();
    await expect(cancelar.getByText('Escolha o motivo.')).toBeVisible();
    await cancelar.getByLabel('Motivo').click();
    await page.getByRole('option', { name: 'OS duplicada' }).click();
    await cancelar.getByRole('button', { name: 'Cancelar 3 OS' }).click();
    await expect(page.getByText('3 OS canceladas.')).toBeVisible();
    await expect(linhas).toHaveCount(0);
  });

  test('conflitos de campo abrem pelo link do início', async ({ page }) => {
    await entrar(page, 'admin@exemplo.dev', '/ordens');
    await page.goto('/ordens?conflitos=abertos');
    await expect(page.getByRole('dialog', { name: 'Conflitos de campo' })).toBeVisible();
    await expect(page).not.toHaveURL(/conflitos=/);
  });
});
