import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { Icon } from '../../shared/icon';

@Component({
  imports: [RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="page-heading"><div><div class="page-eyebrow"><app-icon name="Check" [size]="16" />{{ prefs.t('Administration') }}</div><h1>{{ prefs.t('Set up your workspace') }}</h1><p>{{ prefs.t('Connect your data and get your team ready for its first analysis.') }}</p></div></div>
  <section class="surface onboarding-card"><div class="chart-toolbar"><h2>{{ state.tenant().name }}</h2><span class="status success">{{ completed() }} / {{ steps().length }} {{ prefs.t('complete') }}</span></div>
    <progress [value]="completed()" [max]="steps().length" [attr.aria-label]="prefs.t('Onboarding progress')"></progress>
    @for (item of steps(); track item.path) { <div class="onboarding-row"><span class="entity-icon" [class.selected]="item.done"><app-icon [name]="item.done ? 'Check' : item.icon" [size]="17" /></span><strong>{{ prefs.t(item.title) }}</strong><a class="btn" [routerLink]="['/', item.path]">{{ prefs.t(item.done ? 'Review' : 'Open') }}<app-icon name="ArrowRight" [size]="14" /></a></div> }
  </section></div>`,
})
export class OnboardingPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  readonly steps = computed(() => {
    const workspace = this.state.workspace().records;
    return [
      { title: 'Complete company profile', path: 'company-settings', icon: 'Building2', done: !!this.state.tenant().profileComplete || !this.state.tenant().id.startsWith('org-') },
      { title: 'Connect the first database', path: 'connections', icon: 'Database', done: !!workspace.connections.length },
      { title: 'Configure database access', path: 'roles', icon: 'Shield', done: workspace.roles.some(role => role.id !== 'administrator' && role.access?.some(key => workspace.connections.some(connection => key.startsWith(connection.id + '.')))) },
      { title: 'Define business rules', path: 'rules', icon: 'BookOpen', done: !!workspace.rules.length },
      { title: 'Invite employees', path: 'people', icon: 'Users', done: workspace.people.length > 1 },
      { title: 'Ask the first AI question', path: 'analytics', icon: 'Sparkles', done: this.state.conversations().some(item => item.queries.some(query => query.status === 'Success')) },
    ] as const;
  });
  readonly completed = computed(() => this.steps().filter(item => item.done).length);
}