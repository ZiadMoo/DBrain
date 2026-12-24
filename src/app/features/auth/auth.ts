import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { Preferences } from '../../core/preferences';
import { readLocal, State, writeLocal } from '../../core/state';
import { Role } from '../../core/models';
import { BRAND, TENANTS } from '../../mocks/demo';
import { Icon } from '../../shared/icon';
import { LoginIllustration } from './login-illustration';

const titles: Record<string, string> = { signin: 'Sign in to your workspace', register: 'Register your company', invite: 'Accept your invitation', forgot: 'Reset your password', reset: 'Choose a new password', registration: 'Registration status' };
@Component({
  imports: [ReactiveFormsModule, RouterLink, Icon, LoginIllustration], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './auth.html',
})
export class AuthPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  readonly mode = toSignal(this.route.data.pipe(map(data => String(data['mode']))), { initialValue: 'signin' });
  readonly title = computed(() => titles[this.mode()]);
  private readonly rememberedEmail = readLocal('login.email', '');
  readonly showPassword = signal(false);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly resetEmail = signal('');
  readonly brand = BRAND;
  readonly form = new FormGroup({
    company: new FormControl('', { nonNullable: true }), industry: new FormControl('', { nonNullable: true }),
    size: new FormControl('', { nonNullable: true }), name: new FormControl('', { nonNullable: true }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.email] }),
    remember: new FormControl(false, { nonNullable: true }),
    password: new FormControl('', { nonNullable: true }), confirm: new FormControl('', { nonNullable: true }),
  });
  constructor() {
    if (this.mode() === 'signin') this.form.patchValue({ email: this.rememberedEmail, remember: !!this.rememberedEmail });
    const invitation = this.route.snapshot.queryParamMap.get('invitation');
    const tenant = this.route.snapshot.queryParamMap.get('tenant');
    if (invitation && tenant) {
      const person = this.state.workspaceFor(tenant)?.records.people.find(item => item.id === invitation && item.status === 'Invited');
      if (person) this.form.patchValue({ email: person.detail, name: person.name });
    }
    if (this.mode() === 'registration') this.state.resolveRegistration();
    interval(350).pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.mode() === 'registration') this.state.resolveRegistration();
    });
  }
  demo(role: Role) { this.state.demo(role, 'meridian'); }
  activate() {
    const registration = this.state.registration();
    if (registration?.status !== 'Approved') return;
    this.state.changeSession({ role: 'admin', tenant: registration.id, email: registration.email, name: registration.name }, false);
    void this.router.navigateByUrl('/onboarding');
  }
  submit() {
    if (this.busy()) return;
    this.error.set('');
    const mode = this.mode();
    const { company, industry, size, name, password, confirm, remember } = this.form.getRawValue();
    const email = this.form.controls.email.value.trim().toLowerCase();
    if (mode !== 'reset' && (!email || this.form.controls.email.invalid)) { this.error.set('Enter a valid work email.'); return; }
    if (mode !== 'forgot' && password.length < 8) { this.error.set('Use at least 8 characters.'); return; }
    if (mode === 'register' && !(company.trim() && industry && size && name.trim())) { this.error.set('Complete all required fields.'); return; }
    if (mode === 'reset' && password !== confirm) { this.error.set('Passwords do not match.'); return; }
    this.busy.set(true);
    this.state.api.save(true).pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      this.busy.set(false);
      this.form.controls.password.reset(); this.form.controls.confirm.reset();
      if (mode === 'register') {
        this.state.register(company.trim(), industry, name.trim(), email);
        void this.router.navigateByUrl('/registration');
      } else if (mode === 'forgot') {
        this.resetEmail.set(email); this.state.notify('Demo reset link is ready');
      } else if (mode === 'reset') {
        this.state.notify('Password reset simulated'); void this.router.navigateByUrl('/signin');
      } else if (mode === 'invite') {
        const invitation = this.route.snapshot.queryParamMap.get('invitation');
        const tenant = this.route.snapshot.queryParamMap.get('tenant') ?? this.state.tenant().id;
        const person = this.state.workspaceFor(tenant)?.records.people.find(item => item.id === invitation && item.detail.toLowerCase() === email && item.status === 'Invited');
        if (!person) { this.error.set('This invitation is unavailable.'); return; }
        this.state.saveRecord('people', { ...person, status: 'Active', name: name.trim() || person.name }, tenant);
        this.state.changeSession({ role: 'analyst', tenant, name: name.trim() || person.name, email });
      } else {
        const registered = this.state.registration();
        const tenant = TENANTS.find(item => email === `alex@${item.id}.demo` || email === `jordan@${item.id}.demo`);
        if (email === 'taylor@platform.demo') this.state.demo('platform');
        else if (tenant) this.state.demo(email.startsWith('alex@') ? 'admin' : 'analyst', tenant.id);
        else if (registered?.email === email && registered.status === 'Approved') this.activate();
        else {
          const organization = this.state.tenants().find(item =>
            this.state.workspaceFor(item.id)?.records.people.some(person => person.detail.toLowerCase() === email && person.status === 'Active'));
          const person = organization && this.state.workspaceFor(organization.id)?.records.people.find(item => item.detail.toLowerCase() === email);
          if (organization && person) this.state.changeSession({ role: person.fields?.['role'] === 'administrator' ? 'admin' : 'analyst', tenant: organization.id, email, name: person.name });
          else { this.error.set('Use a listed demo account or register your company.'); return; }
        }
        writeLocal('login.email', remember ? email : '');
      }
    });
  }
}