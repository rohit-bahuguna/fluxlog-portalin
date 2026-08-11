import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideFluxLog } from '@fluxlog/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    ...provideFluxLog()
  ]
};
