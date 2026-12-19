import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

interface PaginatedPayload {
  items: unknown[];
  pagination: unknown;
  [key: string]: unknown;
}

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((payload: unknown) => {
        if (
          payload &&
          typeof payload === 'object' &&
          Array.isArray((payload as PaginatedPayload).items) &&
          'pagination' in (payload as PaginatedPayload)
        ) {
          const { items, pagination, ...rest } = payload as PaginatedPayload;
          return {
            data: items,
            ...(Object.keys(rest).length > 0 ? { extra: rest } : {}),
            meta: { pagination },
          };
        }
        return { data: payload ?? null };
      }),
    );
  }
}
