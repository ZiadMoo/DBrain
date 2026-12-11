import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { NAV, Nav } from './core/navigation';
import { State } from './core/state';

const signedIn: CanActivateFn = () => inject(State).session() ? true : inject(Router).parseUrl('/signin');
const authorized = (nav: Nav): CanActivateFn => () => {
  const state = inject(State);
  const role = state.session()?.role;
  return !!role && (!nav.roles || nav.roles.includes(role)) && (!nav.permission || state.can(nav.permission))
    ? true : inject(Router).parseUrl(role === 'platform' ? '/platform' : '/settings');
};
const home: CanActivateFn = () => {
  const state = inject(State);
  return inject(Router).parseUrl(state.session()?.role === 'platform' ? '/platform' : state.can('ask') ? '/analytics' : '/settings');
};
const records = () => import('./features/records/records').then(module => module.RecordsPage);
const settings = () => import('./features/settings/settings').then(module => module.SettingsPage);
const dashboard = () => import('./features/dashboard/dashboard').then(module => module.DashboardPage);
const features = {
  analytics: () => import('./features/analytics/analytics').then(module => module.AnalyticsPage),
  history: () => import('./features/history/history').then(module => module.HistoryPage),
  schema: () => import('./features/schema/schema').then(module => module.SchemaPage),
  settings, 'company-settings': settings,
  onboarding: () => import('./features/onboarding/onboarding').then(module => module.OnboardingPage),
  overview: dashboard, platform: dashboard,
  people: records, roles: records, connections: records, rules: records, semantic: records,
  reports: records, alerts: records, insights: records, companies: records, monitoring: records,
};
const auth = () => import('./features/auth/auth').then(module => module.AuthPage);
export const routes: Routes = [
  ...['signin', 'register', 'invite', 'forgot', 'reset', 'registration'].map(path => ({ path, loadComponent: auth, data: { mode: path } })),
  {
    path: '', canActivate: [signedIn], loadComponent: () => import('./layouts/shell').then(module => module.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [home], loadComponent: features.analytics },
      ...NAV.map(nav => ({ path: nav.path, data: { nav }, canActivate: [authorized(nav)], loadComponent: features[nav.path as keyof typeof features] })),
    ],
  },
  { path: '**', redirectTo: '' },
];