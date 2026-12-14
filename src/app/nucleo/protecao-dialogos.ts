import { DOCUMENT, inject, provideAppInitializer } from '@angular/core';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { filter, merge } from 'rxjs';
import { confirmarDescarte } from './alteracoes';

/** Há algo digitado no diálogo? Buscas e prévias podem se marcar com data-sem-rascunho. */
export function temRascunho(raiz: Element | null): boolean {
  return (
    !!raiz && [...raiz.querySelectorAll('.ng-dirty')].some((e) => !e.closest('[data-sem-rascunho]'))
  );
}

/**
 * Esc e clique fora fecham o diálogo, como sempre, mas com algo digitado perguntam antes: um clique errado não apaga um
 * formulário. Os botões do próprio diálogo (Cancelar, Fechar) continuam fechando direto, porque são escolha explícita.
 * Diálogos que já pedem disableClose ficam como estão.
 */
export function provideProtecaoDosDialogos() {
  return provideAppInitializer(() => {
    const dialogos = inject(MatDialog);
    const documento = inject(DOCUMENT);
    let perguntando = false;
    dialogos.afterOpened.subscribe((ref: MatDialogRef<unknown>) => {
      if (ref.disableClose) {
        return;
      }
      ref.disableClose = true;
      const esc = ref
        .keydownEvents()
        .pipe(filter((e) => e.key === 'Escape' && !e.defaultPrevented));
      merge(esc, ref.backdropClick()).subscribe(async (evento) => {
        evento.preventDefault();
        if (!temRascunho(documento.getElementById(ref.id))) {
          ref.close();
          return;
        }
        if (perguntando) {
          return;
        }
        perguntando = true;
        const descartar = await confirmarDescarte(dialogos, {
          titulo: 'Fechar sem salvar?',
          texto: 'O que você preencheu aqui ainda não foi salvo e será perdido.',
          confirmar: 'Fechar sem salvar',
          voltar: 'Continuar preenchendo',
        });
        perguntando = false;
        if (descartar) {
          ref.close();
        }
      });
    });
  });
}
