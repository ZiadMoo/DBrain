import { IconName } from '../shared/icon';
import { Permission, Role } from './models';

export interface Nav {
  path: string; label: string; icon: IconName; group: string; roles?: Role[]; permission?: Permission;
}
export const NAV: Nav[] = [
  { path: 'analytics', label: 'AI Workspace', icon: 'Sparkles', group: 'Workspace', roles: ['admin', 'analyst'], permission: 'ask' },
  { path: 'overview', label: 'Overview', icon: 'LayoutDashboard', group: 'Workspace', roles: ['admin'] },
  { path: 'history', label: 'Query History', icon: 'History', group: 'Workspace', roles: ['admin', 'analyst'], permission: 'history' },
  { path: 'reports', label: 'Reports', icon: 'FileChartColumn', group: 'Workspace', roles: ['admin', 'analyst'], permission: 'reports' },
  { path: 'insights', label: 'Insights', icon: 'Activity', group: 'Workspace', roles: ['admin', 'analyst'], permission: 'insights' },
  { path: 'alerts', label: 'Alerts', icon: 'Bell', group: 'Workspace', roles: ['admin', 'analyst'], permission: 'alerts' },
  { path: 'connections', label: 'Data Connections', icon: 'Database', group: 'Administration', roles: ['admin'] },
  { path: 'schema', label: 'Schema Explorer', icon: 'GitFork', group: 'Administration', roles: ['admin'] },
  { path: 'people', label: 'Employees', icon: 'Users', group: 'Administration', roles: ['admin'] },
  { path: 'roles', label: 'Roles & Permissions', icon: 'Shield', group: 'Administration', roles: ['admin'] },
  { path: 'rules', label: 'Business Rules', icon: 'BookOpen', group: 'Administration', roles: ['admin'] },
  { path: 'semantic', label: 'Semantic Layer', icon: 'Workflow', group: 'Administration', roles: ['admin'] },
  { path: 'onboarding', label: 'Onboarding', icon: 'Check', group: 'Administration', roles: ['admin'] },
  { path: 'platform', label: 'Platform Overview', icon: 'LayoutDashboard', group: 'Platform', roles: ['platform'] },
  { path: 'companies', label: 'Company Directory', icon: 'Building2', group: 'Platform', roles: ['platform'] },
  { path: 'monitoring', label: 'Platform Monitoring', icon: 'Activity', group: 'Platform', roles: ['platform'] },
  { path: 'company-settings', label: 'Company Settings', icon: 'Building2', group: 'Settings', roles: ['admin'] },
  { path: 'settings', label: 'Settings', icon: 'Settings', group: 'Settings' },
];