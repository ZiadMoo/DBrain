import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';
import { Preferences } from '../core/preferences';

@Component({
  selector: 'app-modal', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog #dialog class="modal" [class.wide]="wide()" [attr.aria-label]="title()" (cancel)="$event.preventDefault(); closed.emit()" (click)="backdrop($event)">
    <div class="modal-inner">
      <header><h2>{{ title() }}</h2><button type="button" class="icon-btn" (click)="closed.emit()" [attr.aria-label]="prefs.t('Close')"><app-icon name="X" /></button></header>
      <ng-content />
    </div>
  </dialog>`,
})
export class Modal implements AfterViewInit {
  readonly title = input.required<string>();
  readonly wide = input(false);
  readonly closed = output<void>();
  readonly prefs = inject(Preferences);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  ngAfterViewInit() { this.dialog().nativeElement.showModal(); }
  backdrop(event: MouseEvent) { if (event.target === this.dialog().nativeElement) this.closed.emit(); }
}