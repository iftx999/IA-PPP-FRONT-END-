import { posicaoDesatualizada } from './textos';

describe('textos dos débitos', () => {
  const agora = new Date('2026-12-14T12:00:00Z');

  it('posição de até 3 dias está em dia', () => {
    expect(posicaoDesatualizada('2026-12-11T13:00:00Z', agora)).toBe(false);
    expect(posicaoDesatualizada('2026-12-14T08:00:00Z', agora)).toBe(false);
  });

  it('posição de mais de 3 dias está desatualizada', () => {
    expect(posicaoDesatualizada('2026-12-11T11:00:00Z', agora)).toBe(true);
  });

  it('sem importação não há aviso', () => {
    expect(posicaoDesatualizada(null, agora)).toBe(false);
  });
});
