import '../utils/Env.js';
import worker from 'node:worker_threads';
import exec from '../utils/exec.js';
import restartTimeout from '../utils/Timeout.js';
import { chmod } from 'node:fs/promises';

if (worker.isMainThread)
  throw new Error(
    "This is the Audio renderer, it can't be run as the main thread.",
  );

// Top-level await 9000, I choose you!
(async function () {
  const inputPath = worker.workerData.inputPath;
  const outputPath = worker.workerData.outputPath;
  try {
    restartTimeout(null);
    await exec(
      'ffmpeg',
      [
        '-i',
        inputPath,
        '-filter_complex',
        'showwavespic=256x256',
        '-frames:v',
        '1',
        outputPath,
      ],
      15000,
    );
    await chmod(outputPath, 0o666);
    worker.parentPort!.postMessage(200);
    process.exit(0);
  } catch (error) {
    worker.parentPort!.postMessage(500);
    console.error(error);
    process.exit(1);
  }
})();
