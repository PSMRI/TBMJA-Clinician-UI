import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Verifies the session with the server on every guarded navigation (as MMU-UI's AuthGuard does). */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toLogin = router.createUrlTree(['/login']);

  if (!auth.token) return toLogin;
  // A failed check must also drop the local session. Otherwise /login still sees a token, bounces
  // back to /home, the check fails again, and the browser loops between the two forever.
  const reject = () => {
    auth.clearSession();
    return toLogin;
  };
  return auth.validateSession().pipe(
    map((ok) => (ok ? true : reject())),
    catchError(() => of(reject())),
  );
};

/** Keeps signed-in doctors out of /login. */
export const loginRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).createUrlTree(['/home']) : true;
};
