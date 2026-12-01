import type { HTTPRequest } from 'puppeteer';
import { join } from 'path';

export const DEFAULT_BROWSER_ARGS = [
  '--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND',
];

export function BrowserRequestInterceptor(approvedWorkingDir: string) {
  return function (request: HTTPRequest) {
    const url = new URL(request.url());
    switch (url.protocol) {
      case 'file:':
        if (url.pathname.startsWith(approvedWorkingDir)) {
          return request.continue();
        } else if (url.pathname === join(process.cwd(), 'font-renderer.html')) {
          return request.continue();
        } else {
          return request.abort();
        }
      case 'data:':
        return request.continue();
      default:
        return request.abort();
    }
  };
}
