import { atraso, desde, diferenca, duracao, porcentagem, tempoPadrao } from './textos';

describe('operação do dia: textos', () => {
  it('atraso estimado vira selo com tolerância de 10 min', () => {
    expect(atraso(null)).toEqual({ texto: 'Sem estimativa', tom: 'neutro' });
    expect(atraso(8)).toEqual({ texto: 'No horário', tom: 'ok' });
    expect(atraso(-40)).toEqual({ texto: 'Adiantada 40 min', tom: 'ok' });
    expect(atraso(20)).toEqual({ texto: 'Atraso de 20 min', tom: 'atencao' });
    expect(atraso(95)).toEqual({ texto: 'Atraso de 1 h 35 min', tom: 'perigo' });
  });

  it('duração em horas e minutos', () => {
    expect(duracao(45)).toBe('45 min');
    expect(duracao(60)).toBe('1 h');
    expect(duracao(130)).toBe('2 h 10 min');
  });

  it('última posição relativa a agora', () => {
    const agora = new Date('2026-11-21T12:00:00Z');
    expect(desde(null, agora)).toBe('sem posição');
    expect(desde('2026-11-21T11:59:40Z', agora)).toBe('agora');
    expect(desde('2026-11-21T11:48:00Z', agora)).toBe('há 12 min');
    expect(desde('2026-11-21T09:00:00Z', agora)).toMatch(/^às \d\d:\d\d$/);
  });

  it('tempo padrão por OS ou por unidade e diferença do real', () => {
    expect(tempoPadrao(20, false, 'UN')).toBe('20 min');
    expect(tempoPadrao(2.5, true, 'M')).toBe('2,5 min/m');
    expect(diferenca(0.5)).toEqual({ texto: '50% mais rápido', tom: 'neutro' });
    expect(diferenca(1.3)).toEqual({ texto: '30% mais lento', tom: 'atencao' });
    expect(diferenca(1.05).tom).toBe('ok');
    expect(porcentagem(1, 4)).toBe('25%');
    expect(porcentagem(0, 0)).toBe('—');
  });
});
