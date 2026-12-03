import '../utils/Env.js';
import worker from 'node:worker_threads';
import {
  DEFAULT_BROWSER_ARGS,
  BrowserRequestInterceptor,
} from '../utils/Browser.js';
import { chmod } from 'fs/promises';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import restartTimeout from '../utils/Timeout.js';

if (worker.isMainThread)
  throw new Error(
    "This is the Font renderer, it can't be run as the main thread.",
  );

// Top-level await 9000, I choose you!
(async function () {
  const inputPath = worker.workerData.inputPath;
  const outputPath = worker.workerData.outputPath;
  try {
    const browser = await puppeteer.launch({
        args: DEFAULT_BROWSER_ARGS,
      }),
      page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', BrowserRequestInterceptor);
    page.setViewport({ width: 256, height: 256 });
    restartTimeout(browser);
    await page.goto(
      `file://${join(process.cwd(), 'render-templates', 'font-renderer.html')}?font=${encodeURIComponent(
        inputPath,
      )}`,
      {
        waitUntil: 'networkidle2',
      },
    );
    await page.screenshot({
      path: outputPath,
    });
    restartTimeout(browser);
    await browser.close();
    await chmod(outputPath, 0o666);
    worker.parentPort!.postMessage(200);
    process.exit(0);
  } catch (error) {
    worker.parentPort!.postMessage(500);
    console.error(error);
    process.exit(1);
  }
})();
