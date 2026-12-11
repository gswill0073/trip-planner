import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Renderer2,
} from '@angular/core';
import {
  RIPPLE_ANCHOR_CLASS,
  RIPPLE_CONTROL_SELECTOR,
  RIPPLE_DURATION_MS,
} from './press-ripple.constants';

@Directive({})
export class PressRipple {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);
  private readonly active = new WeakMap<HTMLElement, Animation>();

  constructor() {
    afterNextRender(() => {
      const view = this.host.ownerDocument.defaultView;
      if (!view) return;

      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      const stopListening = this.renderer.listen(
        this.host,
        'click',
        (event: MouseEvent) => {
          if (!motion?.matches) this.onClick(event);
        },
        { capture: true, passive: true },
      );
      this.destroyRef.onDestroy(stopListening);
    });
  }

  private onClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element) || event.button !== 0) return;
    // A label click already paints the visible radio control.
    if (target.matches('input[type="radio"]')) return;

    const control = target.closest<HTMLElement>(RIPPLE_CONTROL_SELECTOR);
    if (!control || control.closest(':disabled, [aria-disabled="true"]')) return;

    // The title button's hit area already fills the leg card.
    const surface = control.matches('.open-destination')
      ? control.closest<HTMLElement>('.leg-card')
      : control;
    if (surface) this.animate(surface, event);
  }

  private animate(surface: HTMLElement, event: MouseEvent): void {
    const { left, top, width, height } = surface.getBoundingClientRect();
    if (!width || !height || typeof surface.animate !== 'function') return;

    // Keyboard activation has no pointer position.
    const x = event.detail ? Math.max(0, Math.min(width, event.clientX - left)) : width / 2;
    const y = event.detail ? Math.max(0, Math.min(height, event.clientY - top)) : height / 2;
    const diameter = 2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

    this.active.get(surface)?.cancel();
    if (getComputedStyle(surface).position === 'static') {
      this.renderer.addClass(surface, RIPPLE_ANCHOR_CLASS);
    }

    const layer: HTMLSpanElement = this.renderer.createElement('span');
    const wave: HTMLSpanElement = this.renderer.createElement('span');
    this.renderer.addClass(layer, 'press-ripple-layer');
    this.renderer.setAttribute(layer, 'aria-hidden', 'true');
    this.renderer.addClass(wave, 'press-ripple-wave');
    this.renderer.setStyle(wave, 'left', x + 'px');
    this.renderer.setStyle(wave, 'top', y + 'px');
    this.renderer.setStyle(wave, 'width', diameter + 'px');
    this.renderer.setStyle(wave, 'height', diameter + 'px');
    this.renderer.appendChild(layer, wave);
    this.renderer.appendChild(surface, layer);

    const animation = wave.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.08)', opacity: 0.75 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
      ],
      { duration: RIPPLE_DURATION_MS, easing: 'ease-out' },
    );
    this.active.set(surface, animation);

    const cleanup = () => {
      if (layer.parentNode === surface) this.renderer.removeChild(surface, layer);
      if (this.active.get(surface) === animation) {
        this.active.delete(surface);
        this.renderer.removeClass(surface, RIPPLE_ANCHOR_CLASS);
      }
    };
    void animation.finished.then(cleanup, cleanup);
  }
}
