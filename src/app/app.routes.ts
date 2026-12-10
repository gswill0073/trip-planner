import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'My trips · Waypoint',
    loadComponent: () => import('./trips/trip-list/trip-list').then((m) => m.TripList),
  },
  {
    path: 'explore/grand-teton/hiking',
    title: 'Grand Teton Hiking · Waypoint',
    loadComponent: () => import('./trips/hiking/hiking').then((m) => m.Hiking),
  },
  {
    path: 'explore',
    title: 'Explore trip ideas · Waypoint',
    loadComponent: () => import('./trips/trip-explore/trip-explore').then((m) => m.TripExplore),
  },
  {
    path: 'trips/:id',
    title: 'Trip planner · Waypoint',
    loadComponent: () =>
      import('./trips/trip-workspace/trip-workspace').then((m) => m.TripWorkspace),
  },
  { path: '**', redirectTo: '' },
];
