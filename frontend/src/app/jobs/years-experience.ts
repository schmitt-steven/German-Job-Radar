import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { ProfileService } from '../settings/profile-service';

/** The profile's years. They only word the reason of a conflict, so without them everything still works. */
export function injectYearsExperience(): Signal<number | null> {
  return toSignal(
    inject(ProfileService)
      .getProfile()
      .pipe(
        map((profile) => profile.yearsExperience),
        catchError(() => of(null)),
      ),
    { initialValue: null },
  );
}
