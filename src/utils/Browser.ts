import type { HTTPRequest } from 'puppeteer';
import { join, basename, dirname, resolve } from 'path';

export const DEFAULT_BROWSER_ARGS = [
  '--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND',
];

if (!process.env.BASE_UPLOAD_PATH)
  throw new Error('BASE_UPLOAD_PATH environment variable is not set.');

export const APPROVED_WORK_DIRS = [
  resolve(process.env.BASE_UPLOAD_PATH),
  join(process.cwd(), 'render-templates'),
];

export const APPROVED_WORK_FILES = [
  // List of approved work files
  // This is for files that might live in a directory that shouldn't be fully accessible
  // by the browser, but should still be allowed if explicitly listed here.
];

export function BrowserRequestInterceptor(request: HTTPRequest) {
  const url = new URL(request.url());
  switch (url.protocol) {
    case 'file:':
      const normalizedDir = dirname(decodeURIComponent(url.pathname)),
        normalizedBase = basename(decodeURIComponent(url.pathname));
      if (APPROVED_WORK_DIRS.some((dir) => dir === normalizedDir)) {
        return request.continue();
      } else if (APPROVED_WORK_FILES.some((file) => file === normalizedBase)) {
        return request.continue();
      } else {
        return request.abort();
      }
    case 'data:':
      return request.continue();
    default:
      return request.abort();
  }
}
