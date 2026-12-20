import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { jobRadarHeaderInterceptor } from './job-radar-header.interceptor';
import { Zoom } from './zoom/zoom';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([jobRadarHeaderInterceptor])),
    provideAppInitializer(() => inject(Zoom).load()),
  ]
};
