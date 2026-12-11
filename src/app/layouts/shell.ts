import { ChangeDetectionStrategy, Component, computed, DestroyRef, HostListener, inject, isDevMode, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatTooltip } from '@angular/material/tooltip';
import { filter } from 'rxjs';
import { BRAND } from '../mocks/demo';
import { NAV } from '../core/navigation';
import { Role } from '../core/models';
import { State, readLocal, writeLocal } from '../core/state';
import { Preferences } from '../core/preferences';
import { Icon } from '../shared/icon';
import { Modal } from '../shared/modal';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, Icon, Modal, MatTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './shell.html',
})
export class Shell {
  readonly state = inject(State);
  readonly prefs = inject(Preferences);
  private readonly router = inject(Router);
  readonly brand = BRAND;
  readonly development = isDevMode();
  readonly url = signal(this.router.url);
  readonly compact = signal(readLocal('compact', false));
  readonly mobile = signal(false);
  readonly overlay = signal<'search' | 'notifications' | 'account' | 'workspace' | null>(null);
  readonly search = signal('');
  readonly current = computed(() => NAV.find(item => '/' + item.path === this.url().split('?')[0]));
  readonly initials = computed(() => this.state.session()?.name.split(' ').slice(0, 2).map(word => word[0]).join('') ?? 'MA');
  readonly visible = computed(() => NAV.filter(item => {
    const role = this.state.session()?.role;
    return !!role && (!item.roles || item.roles.includes(role)) && (!item.permission || this.state.can(item.permission));
  }));
  readonly groups = computed(() => [...new Set(this.visible().map(item => item.group))]);
  readonly found = computed(() => this.visible().filter(item => this.prefs.t(item.label).toLowerCase().includes(this.search().toLowerCase())));
  readonly foundConversations = computed(() => this.state.can('history') ? this.state.conversations().filter(item => item.title.toLowerCase().includes(this.search().toLowerCase())) : []);
  readonly notifications = computed(() => this.state.session()?.role === 'platform'
    ? [{ id: 'platform-incident', title: 'Warehouse synchronization delay', detail: 'An archive connection is under investigation.', route: '/monitoring' }]
    : [
      ...(this.state.can('insights') ? this.state.workspace().records.insights.slice(0, 3).map(item => ({ id: item.id, title: item.name, detail: item.detail, route: '/insights' })) : []),
      ...(this.state.can('reports') ? this.state.workspace().records.reports
        .filter(item => this.state.session()?.role === 'admin' || item.fields?.['owner'] === this.state.session()?.email).slice(0, 3)
        .map(item => ({ id: item.id + (item.fields?.['lastSimulation'] ?? ''), title: item.fields?.['lastSimulation'] ? 'Report simulation completed' : 'Report simulation available', detail: item.name, route: '/reports' })) : []),
      ...(this.state.can('alerts') ? this.state.workspace().records.alerts.filter(item => item.fields?.['lastSimulation']).slice(0, 3)
        .map(item => ({ id: item.id + item.fields!['lastSimulation'], title: 'Alert evaluation simulated', detail: item.name, route: '/alerts' })) : []),
      ...(this.state.session()?.role === 'admin' ? [{ id: 'connection-warning', title: 'Archive connection needs attention', detail: 'The last schema synchronization was delayed.', route: '/connections' }] : []),
    ]);
  readonly unread = computed(() => this.prefs.notifications() && this.notifications().some(item => !this.state.notificationRead()[this.notificationId(item.id)]));
  constructor() {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed()).subscribe(event => {
      this.url.set(event.urlAfterRedirects); this.mobile.set(false); this.overlay.set(null);
    });
  }
  @HostListener('document:keydown', ['$event'])
  keyboard(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); this.open('search');
    }
  }
  open(kind: NonNullable<ReturnType<typeof this.overlay>>) {
    this.search.set('');
    this.overlay.set(kind);
  }
  toggle() {
    this.compact.update(value => !value);
    writeLocal('compact', this.compact());
  }
  switchRole(role: Role, tenant = this.state.tenant().id) {
    this.overlay.set(null);
    this.state.demo(role, tenant);
  }
  notificationId(id: string) { return `${this.state.session()?.email}:${id}`; }
  markAll() {
    const entries = this.notifications().map(item => [this.notificationId(item.id), true]);
    this.state.notificationRead.update(old => ({ ...old, ...Object.fromEntries(entries) }));
  }
}