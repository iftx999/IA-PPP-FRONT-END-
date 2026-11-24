import { temRascunho } from './protecao-dialogos';

describe('Proteção dos diálogos', () => {
  const raiz = (html: string) => {
    const e = document.createElement('div');
    e.innerHTML = html;
    return e;
  };

  it('só o que foi digitado conta como rascunho', () => {
    expect(temRascunho(null)).toBe(false);
    expect(temRascunho(raiz('<form class="ng-pristine"><input class="ng-pristine"></form>'))).toBe(
      false,
    );
    expect(temRascunho(raiz('<form class="ng-dirty"></form>'))).toBe(true);
    expect(temRascunho(raiz('<input class="ng-dirty">'))).toBe(true);
    expect(temRascunho(raiz('<div data-sem-rascunho><input class="ng-dirty"></div>'))).toBe(false);
  });
});
