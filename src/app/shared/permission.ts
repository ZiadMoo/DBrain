import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { Permission } from '../core/models';
import { State } from '../core/state';

@Directive({ selector: '[appPermit]' })
export class Permit {
  readonly appPermit = input.required<Permission>();
  constructor() {
    const state = inject(State);
    const template = inject(TemplateRef);
    const container = inject(ViewContainerRef);
    effect(() => {
      const allowed = state.can(this.appPermit());
      if (allowed && !container.length) container.createEmbeddedView(template);
      if (!allowed && container.length) container.clear();
    });
  }
}