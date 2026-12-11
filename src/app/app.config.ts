import { ApplicationConfig, provideAppInitializer, inject } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { routes } from './app.routes';
import { apiInterceptor } from './core/api';
import { ARABIC } from './core/ar';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideTransloco({ config: { availableLangs: ['en', 'ar'], defaultLang: 'en', reRenderOnLangChange: true, prodMode: true } }),
    provideAppInitializer(() => {
      const transloco = inject(TranslocoService);
      transloco.setTranslation({}, 'en');
      transloco.setTranslation(ARABIC, 'ar');
    }),
  ],
};