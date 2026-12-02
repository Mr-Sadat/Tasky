import {
  ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { Store } from './core/store.service';
import { AlarmService, LockService, OccasionsService, QuotesService } from './core/services';
import { AutoBackupService, UpdateService } from './core/system';
import { PersonalLetter } from './core/personal-letter';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // Hash URLs keep GitHub Pages + iOS Home Screen launches working without server rewrites.
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideAppInitializer(async () => {
      const store = inject(Store);
      const occ = inject(OccasionsService);
      const quotes = inject(QuotesService);
      const lock = inject(LockService);
      const alarm = inject(AlarmService);
      const updates = inject(UpdateService);
      const backups = inject(AutoBackupService);
      const letter = inject(PersonalLetter);
      await store.init();
      letter.init();
      lock.start();
      alarm.start();
      updates.start();
      backups.start();
      // Data files load in the background; cached copies are used offline.
      occ.load();
      quotes.load();
    }),
  ],
};
