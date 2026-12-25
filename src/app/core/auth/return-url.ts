import { Router, UrlTree } from '@angular/router';

/** Query param of /login holding the page to open after signing in. */
export const RETURN_URL = 'returnUrl';

/** /login, remembering `url` unless it is where login goes anyway. */
export function loginUrlTree(router: Router, url: string | undefined): UrlTree {
  const skip = !url || url === '/' || url === '/home' || url.startsWith('/login');
  return router.createUrlTree(['/login'], { queryParams: skip ? {} : { [RETURN_URL]: url } });
}
