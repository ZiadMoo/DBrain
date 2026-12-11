import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { Observable, concat, delay, of } from 'rxjs';
import { QueryEvent, Session, Tenant, Workspace } from './models';
import { makeQuery, seed, STAGES } from '../mocks/demo';

export interface QueryRequest {
  tenant: Tenant; session: Session; conversation: string; question: string; database: string;
  allowed: boolean; unavailable: boolean; trendContext?: boolean; dialect: string; rules: string[];
}
export interface AnalyticsApi {
  initialWorkspace(tenant: Tenant): Workspace;
  ask(request: QueryRequest): Observable<QueryEvent>;
  testConnection(database: string): Observable<boolean>;
  save<T>(value: T): Observable<T>;
}
@Injectable({ providedIn: 'root' })
export class MockAnalyticsApi implements AnalyticsApi {
  initialWorkspace(tenant: Tenant) { return seed(tenant); }
  ask(request: QueryRequest) {
    const { tenant, session, conversation, question, database, allowed, unavailable, trendContext, dialect, rules } = request;
    const status = !allowed || /payroll|password|رواتب|كلمات المرور/i.test(question) ? 'Unauthorized'
      : unavailable || /unavailable|غير متوفر/i.test(question) ? 'Unavailable'
      : /exhaust|retry fail|نفاد/i.test(question) ? 'Failed'
      : /empty|no rows|فارغ/i.test(question) ? 'Empty' : 'Success';
    const result = makeQuery(tenant, session, conversation, question, database, { status, trendContext, dialect, rules });
    let stages = [...STAGES];
    if (status === 'Unauthorized') stages = stages.slice(0, 2);
    else if (status === 'Unavailable') stages = stages.slice(0, 3);
    else if (result.retries) {
      stages.splice(6, 0, ...Array.from({ length: result.retries }, (_, index) => `Repairing query · ${index + 1}/2`), 'Validating repaired query');
      if (status === 'Failed') stages = stages.slice(0, -2);
    }
    const words = result.answer.split(' ');
    const preview = status === 'Success' ? [0.35, 0.7, 1].map(ratio => of<QueryEvent>({
      preview: words.slice(0, Math.ceil(words.length * ratio)).join(' '),
    }).pipe(delay(95))) : [];
    return concat(
      ...stages.map((stage, index) => of<QueryEvent>({ stage }).pipe(delay(index ? 185 : 0))),
      ...preview,
      of<QueryEvent>({ result }).pipe(delay(preview.length ? 110 : 250)),
    );
  }
  testConnection(database: string) { return of(!/offline|fail/i.test(database)).pipe(delay(650)); }
  save<T>(value: T) { return of(value).pipe(delay(260)); }
}
export const ANALYTICS_API = new InjectionToken<AnalyticsApi>('Analytics API', {
  providedIn: 'root', factory: () => inject(MockAnalyticsApi),
});
export const apiInterceptor: HttpInterceptorFn = (request, next) =>
  next(request.url.startsWith('/api/') ? request.clone({ setHeaders: { Accept: 'application/json' } }) : request);