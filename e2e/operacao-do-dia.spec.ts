import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { entrar } from './login';

const EQUIPE = 'Equipe E2E Centro';
/** Imóveis da Cidade A com localização (os mesmos da roteirização, que os cancela no fim). */
const PROGRAMADAS = ['1000010', '1000011', '1000012'];
const EMERGENCIAL = '1000013';

/**
 * Operação do dia (J12, ADR 0049): três vistorias programadas para a equipe de teste e uma
 * emergencial sem programação aparecem no mapa e na lista; os indicadores do período
 * abrem com os números e as tabelas. axe nos dois temas e capturas. As OS são canceladas
 * no fim.
 */
test.describe('Operação do dia', () => {
  test('mapa do dia e indicadores', async ({ page }) => {
    test.setTimeout(120_000);
    const errosNoConsole: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errosNoConsole.push(m.text());
      }
    });
    const token = capturarToken(page);
    await entrar(page, 'admin@exemplo.dev', '/operacao');
    const api = new Api(page.request, await token);
    const opcoes = await api.get('/api/v1/ordens/opcoes');
    const vistoria = opcoes.servicos.find((s: { codigo: string }) => s.codigo === 'VISTORIA').id;
    try {
      await api.post('/api/v1/ordens/imoveis', {
        servicoId: vistoria,
        matriculas: PROGRAMADAS,
        prioridade: 'ALTA',
      });
      await api.post('/api/v1/ordens/imoveis', {
        servicoId: vistoria,
        matriculas: [EMERGENCIAL],
        prioridade: 'EMERGENCIAL',
      });
      const ids: string[] = [];
      for (const m of PROGRAMADAS) {
        const pagina = await api.get(`/api/v1/ordens?servico=${vistoria}&busca=${m}`);
        ids.push(
          pagina.itens.find((o: { status: string }) => o.status === 'PLANEJADA').id as string,
        );
      }
      const equipe = (await api.get('/api/v1/ordens/equipes')).find(
        (e: { nome: string }) => e.nome === EQUIPE,
      ).id;
      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      await api.post('/api/v1/ordens/programar', { ordens: ids, equipeId: equipe, data: hoje });

      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Operação do dia');
      await expect(page.getByRole('button', { name: new RegExp(`Mostrar no mapa: ${EQUIPE}`) })).toBeVisible();
      const legenda = page.getByRole('list', { name: 'Situação das OS no mapa' });
      await expect(legenda).toContainText(/Programada\s*\d+/);
      await expect(legenda).toContainText(/Sem programação\s*\d+/);
      await page.waitForTimeout(1500); // o mapa termina de carregar e enquadrar
      await page.screenshot({ path: 'e2e/capturas/operacao-mapa.png', fullPage: true });
      await semViolacoes(page);

      await page.getByRole('radio', { name: /Indicadores/ }).click();
      await expect(page.getByRole('heading', { name: 'Prazo por serviço' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Produtividade por equipe' })).toBeVisible();
      await expect(page.getByText('OS programadas', { exact: true })).toBeVisible();
      await page.getByText('Ver como tabela').click();
      await expect(
        page.getByRole('cell', { name: 'Vistoria de viabilidade' }).first(),
      ).toBeVisible();
      await page.waitForTimeout(800);
      await page.screenshot({ path: 'e2e/capturas/operacao-indicadores.png', fullPage: true });
      await semViolacoes(page);

      await page.evaluate(() => localStorage.setItem('aurora.tema', 'light'));
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Prazo por serviço' })).toBeVisible();
      await page.waitForTimeout(800);
      await page.screenshot({
        path: 'e2e/capturas/operacao-indicadores-claro.png',
        fullPage: true,
      });
      await page.getByRole('radio', { name: /Mapa do dia/ }).click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'e2e/capturas/operacao-mapa-claro.png', fullPage: true });
      await semViolacoes(page);
      expect(errosNoConsole.filter((e) => !/favicon|401|Realm/.test(e))).toEqual([]);
    } finally {
      await page.evaluate(() => localStorage.removeItem('aurora.tema'));
      await api.cancelar(vistoria, [...PROGRAMADAS, EMERGENCIAL]);
    }
  });
});

async function semViolacoes(page: Page): Promise<void> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.maplibregl-canvas')
    .analyze();
  expect(
    axe.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

function capturarToken(page: Page): Promise<string> {
  return page
    .waitForRequest((r) => r.url().includes('/api/v1/') && !!r.headers()['authorization'], {
      timeout: 60_000,
    })
    .then((r) => r.headers()['authorization']!);
}

class Api {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  async get(url: string) {
    const r = await this.request.get(url, { headers: { Authorization: this.token } });
    expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
    return r.json();
  }

  async post(url: string, corpo: unknown) {
    const r = await this.request.post(url, { headers: { Authorization: this.token }, data: corpo });
    expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
    return r.json();
  }

  /** Cancela as OS abertas do serviço nas matrículas (limpeza do teste). */
  async cancelar(servico: string, matriculas: string[]): Promise<void> {
    const opcoes = await this.get('/api/v1/ordens/opcoes');
    const motivo = opcoes.motivos.find(
      (m: { tipo: string; codigo: string }) =>
        m.tipo === 'CANCELAMENTO' && m.codigo === 'DUPLICADA',
    ).id;
    for (const matricula of matriculas) {
      const pagina = await this.get(`/api/v1/ordens?servico=${servico}&busca=${matricula}`);
      for (const os of pagina.itens) {
        if (['PLANEJADA', 'PROGRAMADA', 'DEVOLVIDA'].includes(os.status)) {
          await this.post(`/api/v1/ordens/${os.id}/cancelar`, { motivoId: motivo });
        }
      }
    }
  }
}
