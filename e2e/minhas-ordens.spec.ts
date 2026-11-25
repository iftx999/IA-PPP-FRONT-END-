import { expect, test } from '@playwright/test';
import { entrar } from './login';

const EQUIPE = 'Equipe E2E Centro';

/** Minhas OS: para fazer na ordem de atendimento com o mapa ao lado, e as concluídas com busca. Depende da equipe. */
test.describe('Minhas OS', () => {
  test('lista, mapa, concluídas e celular', async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page, 'admin@exemplo.dev', '/ordens');
    await page.getByRole('button', { name: 'Nova OS' }).click();
    const nova = page.getByRole('dialog', { name: 'Nova OS' });
    await nova.getByLabel('Serviço').click();
    await page.getByRole('option', { name: 'Vistoria de viabilidade' }).click();
    await nova.getByLabel('Matrículas').fill('1000295\n1000341');
    await nova.getByLabel('Instruções para a equipe (opcional)').fill('Portão azul');
    await nova.getByRole('button', { name: 'Criar OS' }).click();
    await nova.getByRole('button', { name: 'Concluir' }).click();

    const linhas = page.locator('tbody tr').filter({ hasText: /1000295|1000341/ });
    await expect(linhas).toHaveCount(2);
    await linhas.nth(0).getByRole('checkbox').check();
    await linhas.nth(1).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Programar 2' }).click();
    const programar = page.getByRole('dialog', { name: 'Programar 2 OS' });
    await programar.getByLabel('Equipe').click();
    await page.getByRole('option', { name: new RegExp(EQUIPE) }).click();
    await programar.getByRole('button', { name: 'Programar' }).click();
    await expect(page.getByText('2 OS programadas.')).toBeVisible();

    await page.goto('/minhas-ordens');
    const hoje = page.getByRole('region', { name: 'Hoje' });
    const cartoes = hoje.getByRole('listitem').filter({ hasText: 'Portão azul' });
    await expect(cartoes).toHaveCount(2);
    await expect(cartoes.first()).toContainText(/Prazo/);
    // O marcador tem o número do cartão; tocar nele destaca a OS na lista.
    const mapa = page.getByRole('region', { name: 'Mapa das OS a fazer' });
    await expect(mapa.getByRole('button', { name: /mostrar na lista/ }).first()).toBeVisible();
    await cartoes.first().getByRole('button', { name: 'Ver no mapa' }).click();
    await expect(cartoes.first()).toHaveClass(/escolhida/);
    await page.screenshot({ path: 'e2e/capturas/minhas-ordens-mapa.png' });

    // Devolve as duas e confere nas concluídas, da mais recente para a mais antiga.
    for (let i = 0; i < 2; i++) {
      await cartoes.first().getByRole('button', { name: 'Devolver' }).click();
      const devolver = page.getByRole('dialog', { name: /Devolver OS \d+/ });
      await devolver.getByLabel('Motivo').click();
      await page.getByRole('option', { name: 'Endereço não encontrado' }).click();
      await devolver.getByRole('button', { name: 'Devolver' }).click();
      await expect(devolver).toBeHidden();
      await expect(cartoes).toHaveCount(1 - i);
    }
    await page.getByRole('radio', { name: /^Concluídas/ }).click();
    await expect(page).toHaveURL(/aba=concluidas/);
    await page.getByRole('searchbox', { name: 'Buscar nas concluídas' }).fill('1000341');
    await expect(page.getByRole('listitem').filter({ hasText: 'Devolvida' }).first()).toContainText(
      '1000341',
    );
    await page.getByRole('searchbox', { name: 'Buscar nas concluídas' }).fill('zzzz');
    await expect(page.getByText('Nada encontrado com essa busca.')).toBeVisible();

    // Celular: a programação em cartões, sem rolar para o lado; cancela as duas.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ordens?status=DEVOLVIDA');
    await expect(linhas).toHaveCount(2);
    await expect(page.getByRole('group', { name: 'Mais filtros' })).toBeHidden();
    const largura = await page.locator('.tabela').evaluate((e) => [e.scrollWidth, e.clientWidth]);
    expect(largura[0]).toBeLessThanOrEqual(largura[1]!);
    await page.screenshot({ path: 'e2e/capturas/ordens-celular.png' });
    await linhas.nth(0).getByRole('checkbox').check();
    await linhas.nth(1).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Cancelar 2 OS' }).click();
    const cancelar = page.getByRole('dialog', { name: 'Cancelar 2 OS' });
    await cancelar.getByLabel('Motivo').click();
    await page.getByRole('option', { name: 'OS duplicada' }).click();
    await cancelar.getByRole('button', { name: 'Cancelar 2 OS' }).click();
    await expect(page.getByText('2 OS canceladas.')).toBeVisible();
  });
});
