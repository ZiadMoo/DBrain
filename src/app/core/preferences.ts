import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { readLocal, writeLocal } from './state';

@Injectable({ providedIn: 'root' })
export class Preferences {
  private readonly english: Record<string, string> = {
    'permission.ask': 'Ask AI questions', 'permission.answers': 'View answers', 'permission.history': 'View query history',
    'permission.sql': 'View generated SQL', 'permission.details': 'View execution details', 'permission.insights': 'View anomalies and insights',
    'permission.lineage': 'View SQL lineage', 'permission.export': 'Export data', 'permission.reports': 'Create reports',
    'permission.schedule': 'Schedule reports', 'permission.alerts': 'Manage alerts',
    'field.role': 'Role', 'field.team': 'Department', 'field.host': 'Host or account', 'field.database': 'Database',
    'field.port': 'Port', 'field.table': 'Table', 'field.column': 'Column', 'field.category': 'Category',
    'field.synonyms': 'Synonyms', 'field.frequency': 'Frequency', 'field.time': 'Time', 'field.timezone': 'Time zone',
    'field.recipients': 'Recipients', 'field.metric': 'Metric', 'field.condition': 'Condition', 'field.threshold': 'Threshold',
    'field.notification': 'Notification preference', 'field.registered': 'Registered', 'field.users': 'Users',
    'field.connections': 'Connections', 'field.sync': 'Last synchronized', 'field.invited': 'Invitation refreshed',
    'field.lastSimulation': 'Last simulation', 'field.simulationResult': 'Simulation result', 'field.observedValue': 'Observed value',
  };
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  readonly language = signal<'en' | 'ar'>(readLocal('language', 'en'));
  readonly theme = signal<'light' | 'dark' | 'system'>(readLocal('theme', 'dark'));
  readonly dark = signal(false);
  readonly notifications = signal(readLocal('preferences.notifications', true));
  constructor() {
    const media = this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)');
    const system = signal(!!media?.matches);
    media?.addEventListener('change', event => system.set(event.matches));
    effect(() => {
      const language = this.language();
      this.transloco.setActiveLang(language);
      this.document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
      this.document.documentElement.lang = language;
      writeLocal('language', language);
    });
    effect(() => {
      const theme = this.theme();
      const dark = theme === 'dark' || (theme === 'system' && system());
      this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
      this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B1220' : '#F8FAFC');
      this.dark.set(dark);
      writeLocal('theme', theme);
    });
    effect(() => writeLocal('preferences.notifications', this.notifications()));
  }
  t(key: string) {
    const language = this.language();
    const english = this.english[key] ?? key;
    return language === 'ar' ? this.transloco.getTranslation('ar')[key] as string || english : english;
  }
  date(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat(this.language(), { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(date);
  }
  number(value: number, digits = 0) {
    return new Intl.NumberFormat(this.language(), { maximumFractionDigits: digits }).format(value);
  }
}