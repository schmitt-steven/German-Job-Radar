import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./jobs/jobs-page').then((m) => m.JobsPage) },
  {
    path: 'settings',
    loadComponent: () => import('./settings/settings-page').then((m) => m.SettingsPage),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profil' },
      {
        path: 'profil',
        loadComponent: () => import('./settings/profile-panel').then((m) => m.ProfilePanel),
      },
      {
        path: 'praeferenzen',
        loadComponent: () => import('./settings/preferences-panel').then((m) => m.PreferencesPanel),
      },
      {
        path: 'sonstiges',
        loadComponent: () => import('./settings/other-panel').then((m) => m.OtherPanel),
      },
      { path: '**', redirectTo: 'profil' },
    ],
  },
  { path: '**', redirectTo: '' },
];
