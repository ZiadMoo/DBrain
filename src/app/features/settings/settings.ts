import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Preferences } from '../../core/preferences';
import { State } from '../../core/state';
import { Icon } from '../../shared/icon';

@Component({
  imports: [FormsModule, ReactiveFormsModule, RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="page-heading"><div><div class="page-eyebrow"><app-icon name="Settings" [size]="16" />{{ prefs.t('Settings') }}</div><h1>{{ prefs.t(company() ? 'Company Settings' : 'Personal Settings') }}</h1><p>{{ prefs.t(company() ? 'Manage the identity and defaults for your organization.' : 'Manage your profile and workspace preferences.') }}</p></div>
  @if (!company() && state.session()?.role === 'admin') { <a class="btn" routerLink="/company-settings"><app-icon name="Building2" [size]="16" />{{ prefs.t('Company Settings') }}</a> }</div>
  <section class="surface settings-card">
    <h2>{{ prefs.t(company() ? 'Company profile' : 'Profile information') }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <label>{{ prefs.t(company() ? 'Company name' : 'Full name') }}<input formControlName="name" /></label>
      @if (company()) {
        <label>{{ prefs.t('Industry') }}<input formControlName="industry" /></label>
        <label>{{ prefs.t('Brand initials') }}<input formControlName="branding" maxlength="4" /></label>
        <label>{{ prefs.t('Default language') }}<select formControlName="language"><option value="en">English</option><option value="ar">العربية</option></select></label>
      } @else {
        <label>{{ prefs.t('Work email') }}<input readonly [value]="state.session()?.email ?? ''" dir="ltr" /></label>
      }
      <div class="form-actions"><button class="btn primary" type="submit" [disabled]="form.invalid">{{ prefs.t('Save changes') }}</button></div>
    </form>
  </section>
  @if (!company()) {
    <section class="surface settings-card">
      <h2>{{ prefs.t('Preferences') }}</h2>
      <div class="form-grid">
        <label>{{ prefs.t('Language') }}<select [ngModel]="prefs.language()" (ngModelChange)="prefs.language.set($event)"><option value="en">English</option><option value="ar">العربية</option></select></label>
        <label>{{ prefs.t('Theme') }}<select [ngModel]="prefs.theme()" (ngModelChange)="prefs.theme.set($event)"><option value="system">{{ prefs.t('System') }}</option><option value="light">{{ prefs.t('Light') }}</option><option value="dark">{{ prefs.t('Dark') }}</option></select></label>
      </div>
      <label class="checkbox"><input type="checkbox" [ngModel]="prefs.notifications()" (ngModelChange)="prefs.notifications.set($event)" />{{ prefs.t('Show unread notification badges') }}</label>
    </section>
    <section class="surface settings-card"><h2>{{ prefs.t('Change password') }}</h2>
      <form [formGroup]="password" (ngSubmit)="changePassword()"><div class="form-grid">
        <label>{{ prefs.t('New password') }}<input type="password" formControlName="value" autocomplete="new-password" /></label>
        <label>{{ prefs.t('Confirm password') }}<input type="password" formControlName="confirm" autocomplete="new-password" /></label>
      </div>
      @if (error()) { <p class="form-error" role="alert">{{ prefs.t(error()) }}</p> }
      <div class="form-actions"><button type="submit" class="btn" [disabled]="password.invalid">{{ prefs.t('Update password') }}</button></div></form>
    </section>
  }
  </div>`,
})
export class SettingsPage {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  private readonly route = inject(ActivatedRoute);
  private readonly path = toSignal(this.route.data.pipe(map(data => data['nav'].path as string)));
  readonly company = computed(() => this.path() === 'company-settings');
  readonly error = signal('');
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    industry: new FormControl('', { nonNullable: true }), branding: new FormControl('', { nonNullable: true }),
    language: new FormControl<'en' | 'ar'>('en', { nonNullable: true }),
  });
  readonly password = new FormGroup({
    value: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  constructor() {
    effect(() => {
      const tenant = this.state.tenant();
      this.form.reset(this.company() ? { name: tenant.name, industry: tenant.industry, branding: tenant.initials, language: tenant.defaultLanguage ?? 'en' } : { name: this.state.session()?.name ?? '' });
    });
  }
  save() {
    const { name, industry, branding, language } = this.form.getRawValue();
    const session = this.state.session();
    if (!session || !name.trim()) return;
    if (this.company() && session.role === 'admin') this.state.tenants.update(tenants => tenants.map(tenant => tenant.id === session.tenant
      ? { ...tenant, name: name.trim(), industry: industry.trim(), initials: branding.trim().toUpperCase() || tenant.initials, defaultLanguage: language, profileComplete: true } : tenant));
    else this.state.changeSession({ ...session, name: name.trim() }, false);
    this.state.notify('Changes saved');
  }
  changePassword() {
    const { value, confirm } = this.password.getRawValue();
    if (value !== confirm) { this.error.set('Passwords do not match.'); return; }
    this.password.reset(); this.error.set(''); this.state.notify('Password change simulated');
  }
}