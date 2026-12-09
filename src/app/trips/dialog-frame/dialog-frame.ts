import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TripStore } from '../data/trip-store';

@Component({
  selector: 'app-dialog-frame',
  templateUrl: './dialog-frame.html',
  styleUrl: './dialog-frame.scss',
})
export class DialogFrame {
  readonly heading = input.required<string>();
  readonly dismissed = output<void>();
  protected readonly storageError = inject(TripStore).storageError;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    const lifecycle = inject(DestroyRef);
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      const document = dialog.ownerDocument;
      const opener = document.activeElement;
      dialog.showModal();
      lifecycle.onDestroy(() => {
        if (dialog.open) dialog.close();
        queueMicrotask(() => {
          if (
            document.activeElement === document.body &&
            opener instanceof HTMLElement &&
            opener.isConnected
          ) {
            opener.focus({ preventScroll: true });
          }
        });
      });
    });
  }
}
