import '../utils/Env.js';
import worker from 'node:worker_threads';
import { chmod, unlink } from 'node:fs/promises';
import restartTimeout from '../utils/Timeout.js';
import { basename, join } from 'node:path';
import exec from '../utils/exec.js';

if (worker.isMainThread)
  throw new Error(
    "This is the PDF renderer, it can't be run as the main thread.",
  );

// Top-level await 9000, I choose you!
(async function () {
  const inputPath = worker.workerData.inputPath;
  const file = basename(worker.workerData.inputPath);
  const outputPath = worker.workerData.outputPath;
  try {
    restartTimeout(null);
    await exec(
      'pdftoppm',
      [
        '-singlefile',
        '-png',
        '-x',
        '0',
        '-y',
        '0',
        '-W',
        '256',
        '-H',
        '256',
        '-scale-to',
        '256',
        inputPath,
        `/tmp/${file}`,
      ],
      15e3,
    );
    restartTimeout(null);
    await exec(
      'ffmpeg',
      [
        '-i',
        join('/tmp', `${file}.png`),
        '-vf',
        'scale=256:256:force_original_aspect_ratio=1,format=rgba,pad=256:256:(ow-iw)/2:(oh-ih)/2:color=#00000000',
        '-vframes',
        '1',
        outputPath,
      ],
      15000,
    );
    await chmod(outputPath, 0o666);
    await unlink(join('/tmp', `${file}.png`));
    worker.parentPort!.postMessage(200);
    process.exit(0);
  } catch (error) {
    worker.parentPort!.postMessage(500);
    console.error(error);
    process.exit(1);
  }
})();
