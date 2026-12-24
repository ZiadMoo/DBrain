import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { Chart } from '../../shared/chart';
import { Icon } from '../../shared/icon';

@Component({
  imports: [FormsModule, RouterLink, Icon, Chart], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page" [class.workspace-overview]="!platform()"><div class="page-heading"><div><div class="page-eyebrow"><app-icon name="LayoutDashboard" [size]="16" />{{ prefs.t(platform() ? 'Platform' : 'Workspace') }}</div>
    <h1>{{ prefs.t(platform() ? 'Platform Overview' : 'Workspace Overview') }}</h1><p>{{ prefs.t(platform() ? 'Simulated usage, registration, and service health across organizations.' : 'Monitor adoption, data sources, and analytics activity in your workspace.') }}</p></div>
    <div class="actions"><label class="inline-label">{{ prefs.t('Date range') }}<select [ngModel]="range()" (ngModelChange)="range.set(+$event)"><option value="3">{{ prefs.t('Last 3 months') }}</option><option value="6">{{ prefs.t('Last 6 months') }}</option><option value="12">{{ prefs.t('Last 12 months') }}</option></select></label></div></div>
    <div class="dashboard-metrics">@for (item of metrics(); track item.label) { <div class="kpi"><span>{{ prefs.t(item.label) }}</span><strong>{{ item.value }}</strong><small>{{ prefs.t('Simulated data') }}</small></div> }</div>
    <div class="dashboard-grid">
      <section class="surface dashboard-chart"><app-chart [title]="platform() ? 'Platform usage' : 'Analytics usage'" [subtitle]="'Queries per month'" [rows]="usage()" [currency]="false" /></section>
      <section class="surface dashboard-chart"><app-chart [title]="platform() ? 'Company registrations' : 'Most queried data sources'" [subtitle]="platform() ? 'Organizations in the demo' : 'Queries by data source'" [rows]="secondary()" [breakdown]="true" [initial]="'Bar'" [currency]="false" /></section>
      @if (platform()) {
        <section class="surface dashboard-chart"><app-chart [title]="'Query outcomes'" [subtitle]="'Simulated successful and failed queries'" [rows]="outcomes()" [breakdown]="true" [initial]="'Donut'" [currency]="false" /></section>
        <section class="surface dashboard-chart"><app-chart [title]="'Most active companies'" [subtitle]="'Simulated queries by organization'" [rows]="companyUsage()" [breakdown]="true" [initial]="'Horizontal bar'" [currency]="false" /></section>
        <section class="surface dashboard-chart"><app-chart [title]="'Platform health'" [subtitle]="'Simulated service availability (%)'" [rows]="health()" [currency]="false" /></section>
      }
      <section class="surface activity-card"><h2>{{ prefs.t('Recent activity') }}</h2><div class="stack">
        @if (platform()) { @for (item of state.workspace().records.monitoring; track item.id) { <a class="activity-row" routerLink="/monitoring"><span class="entity-icon"><app-icon name="Activity" [size]="16" /></span><span><strong>{{ prefs.t(item.name) }}</strong><small>{{ prefs.t(item.detail) }}</small></span></a> } }
        @else { @for (query of recent(); track query.id) { <a class="activity-row" routerLink="/analytics" [queryParams]="{c: query.conversation, q: query.id}"><span class="entity-icon"><app-icon name="Sparkles" [size]="16" /></span><span><strong>{{ prefs.t(query.question) }}</strong><small>{{ prefs.date(query.timestamp) }}</small></span></a> } @empty { <p class="muted">{{ prefs.t('No queries found') }}</p> } }
      </div></section>
      <section class="surface activity-card"><h2>{{ prefs.t('Quick actions') }}</h2><div class="quick-actions">
        @if (platform()) {
          <a class="btn" routerLink="/companies"><app-icon name="Building2" [size]="16" />{{ prefs.t('Company Directory') }}</a><a class="btn" routerLink="/monitoring"><app-icon name="Activity" [size]="16" />{{ prefs.t('Platform Monitoring') }}</a>
        } @else {
          <a class="btn" routerLink="/people"><app-icon name="Users" [size]="16" />{{ prefs.t('Invite employee') }}</a><a class="btn" routerLink="/connections"><app-icon name="Database" [size]="16" />{{ prefs.t('Add connection') }}</a><a class="btn" routerLink="/roles"><app-icon name="Shield" [size]="16" />{{ prefs.t('Roles & Permissions') }}</a><a class="btn" routerLink="/rules"><app-icon name="BookOpen" [size]="16" />{{ prefs.t('Business Rules') }}</a><a class="btn primary" routerLink="/analytics"><app-icon name="Sparkles" [size]="16" />{{ prefs.t('AI Workspace') }}</a>
        }
      </div></section>
    </div></div>`,
})
export class DashboardPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  readonly range = signal(6);
  readonly platform = computed(() => this.state.session()?.role === 'platform');
  readonly recent = computed(() => this.state.conversations().flatMap(item => item.queries).sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 5));
  readonly usage = computed(() => {
    const platform = this.platform();
    const shop = [82, 94, 110, 103, 125, 146, 142, 158, 168, 181, 194, 211];
    const tenants = this.state.tenants().length;
    const factor = platform ? tenants * 18 : this.state.tenant().factor;
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((period, index) => ({
      period, revenue: Math.round(shop[index] * factor), previous: Math.round(shop[index] * factor * 0.82), orders: 0,
    })).slice(-this.range());
  });
  readonly secondary = computed(() => this.platform()
    ? ['Apr', 'May', 'Jun'].map((period, index) => ({ period, revenue: index + 1, previous: index, orders: 0 }))
    : this.state.workspace().records.connections.map((item, index) => ({ period: item.name, revenue: index ? 5 : this.usage().at(-1)?.revenue ?? 0, previous: index ? 3 : this.usage().at(-1)?.previous ?? 0, orders: 0 })));
  readonly outcomes = computed(() => {
    const volume = this.usage().reduce((sum, row) => sum + row.revenue, 0);
    const failed = Math.round(volume * 0.016);
    return [{ period: 'Success', revenue: volume - failed, previous: 0, orders: 0 }, { period: 'Failed', revenue: failed, previous: 0, orders: 0 }];
  });
  readonly companyUsage = computed(() => this.state.tenants().map((tenant, index) => ({ period: tenant.name, revenue: Math.round((this.usage().at(-1)?.revenue ?? 0) / (2 + index)), previous: Math.round((this.usage().at(-1)?.previous ?? 0) / (2 + index)), orders: 0 })));
  readonly health = computed(() => this.usage().map((row, index) => ({ period: row.period, revenue: index === 2 ? 99.94 : 99.98, previous: index === 1 ? 99.88 : 99.92, orders: 0 })));
  readonly metrics = computed(() => {
    const value = (number: number) => this.prefs.number(number);
    const volume = this.usage().reduce((sum, row) => sum + row.revenue, 0);
    const records = this.state.workspace().records;
    const labels = this.platform() ? [
      ['Registered companies', value(this.state.tenants().length)], ['Active companies', value(2)], ['Platform users', value(this.state.tenants().length * 3)], ['Database connections', value(this.state.tenants().length * 2)],
      ['AI queries', value(volume)], ['Query success rate', '98.4%'], ['Average response time', '1.24 s'],
    ] : [
      ['Employees', value(records.people.length)], ['Active users', value(records.people.filter(item => item.status === 'Active').length)],
      ['Database connections', value(records.connections.length)], ['Executed queries', value(volume)], ['Query success rate', '98.4%'], ['Saved reports', value(records.reports.length)],
    ];
    return labels.map(([label, metric]) => ({ label, value: metric }));
  });
}
