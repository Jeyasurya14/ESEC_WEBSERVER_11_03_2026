import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, firstValueFrom } from 'rxjs';

export function apiRequest<T>(response: Observable<T>, destroyRef: DestroyRef): Promise<T> {
  return firstValueFrom(response.pipe(takeUntilDestroyed(destroyRef)));
}
