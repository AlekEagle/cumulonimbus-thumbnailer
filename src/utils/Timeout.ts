import type { Browser } from 'puppeteer';
import worker from 'node:worker_threads';

let timeout: ReturnType<typeof setTimeout> | null = null;

export default function restartTimeout(browser: Browser | null) {
  if (timeout !== null) clearTimeout(timeout);
  timeout = setTimeout(() => {
    if (browser !== null) browser.close();
    worker.parentPort!.postMessage(408);
    process.exit(1);
  }, 15e3);
}
