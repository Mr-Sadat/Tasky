import { Routes, CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Store } from './core/store.service';

const needsProfile: CanActivateFn = () => {
  const s = inject(Store);
  return s.profile()?.onboarded ? true : inject(Router).parseUrl('/welcome');
};

const femaleOnly: CanActivateFn = () => {
  const s = inject(Store);
  if (!s.profile()?.onboarded) return inject(Router).parseUrl('/welcome');
  return s.isFemale() ? true : inject(Router).parseUrl('/today');
};

/** Welcome is only for new users; after onboarding (or a restore) go home. */
const welcomeOnly: CanActivateFn = () => {
  const s = inject(Store);
  if (!s.profile()?.onboarded) return true;
  return inject(Router).parseUrl(s.mode() === 'period' ? '/period' : '/today');
};

const home: CanActivateFn = () => {
  const s = inject(Store);
  const r = inject(Router);
  if (!s.profile()?.onboarded) return r.parseUrl('/welcome');
  return r.parseUrl(s.mode() === 'period' ? '/period' : '/today');
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [home], children: [] },
  { path: 'welcome', canActivate: [welcomeOnly], loadComponent: () => import('./pages/onboarding.component').then((m) => m.OnboardingComponent) },
  { path: 'today', canActivate: [needsProfile], loadComponent: () => import('./pages/today.component').then((m) => m.TodayComponent) },
  { path: 'calendar', canActivate: [needsProfile], loadComponent: () => import('./pages/calendar.component').then((m) => m.CalendarComponent) },
  { path: 'dashboard', canActivate: [needsProfile], loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent) },
  { path: 'profile', canActivate: [needsProfile], loadComponent: () => import('./pages/profile.component').then((m) => m.ProfileComponent) },
  { path: 'share-tasks', canActivate: [needsProfile], loadComponent: () => import('./pages/share-tasks.component').then((m) => m.ShareTasksComponent) },
  { path: 'help', canActivate: [needsProfile], loadComponent: () => import('./pages/help.component').then((m) => m.HelpComponent) },
  { path: 'share', canActivate: [needsProfile], loadComponent: () => import('./pages/share.component').then((m) => m.ShareComponent) },
  { path: 'period', canActivate: [femaleOnly], loadComponent: () => import('./pages/period-home.component').then((m) => m.PeriodHomeComponent) },
  { path: 'period/checkin', canActivate: [femaleOnly], loadComponent: () => import('./pages/period-checkin.component').then((m) => m.PeriodCheckinComponent) },
  { path: 'period/calendar', canActivate: [femaleOnly], loadComponent: () => import('./pages/period-calendar.component').then((m) => m.PeriodCalendarComponent) },
  { path: 'period/reports', canActivate: [femaleOnly], loadComponent: () => import('./pages/period-reports.component').then((m) => m.PeriodReportsComponent) },
  { path: 'period/report', canActivate: [femaleOnly], loadComponent: () => import('./pages/period-report-print.component').then((m) => m.PeriodReportPrintComponent) },
  { path: '**', redirectTo: '' },
];
