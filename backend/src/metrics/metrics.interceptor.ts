import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const start = process.hrtime.bigint();
    const route = req.route?.path || req.path || 'unknown';

    // Do not skew metrics with Prometheus scrape calls
    if (route === '/api/metrics' || route === '/metrics') {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        next: () => {
          const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
          const status = String(res.statusCode || 200);
          this.metrics.httpRequestsTotal.inc({ method: req.method, route, status });
          this.metrics.httpRequestDuration.observe(
            { method: req.method, route, status },
            durationSec,
          );
        },
        error: (err) => {
          const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
          const status = String(err?.status || res.statusCode || 500);
          this.metrics.httpRequestsTotal.inc({ method: req.method, route, status });
          this.metrics.httpRequestDuration.observe(
            { method: req.method, route, status },
            durationSec,
          );
        },
      }),
    );
  }
}
