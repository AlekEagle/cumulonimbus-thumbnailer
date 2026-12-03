import './utils/Env.js';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import worker, { Worker } from 'node:worker_threads';
import Express from 'express';
import Logger, { Level } from './utils/Logger.js';
import compression, { filter as _filter } from 'compression';
import DevelopmentCORS from './utils/DevelopmentCORS.js';
import { join, resolve, dirname } from 'node:path';
import probeFile, { THUMBNAIL_TYPE } from './utils/Probe.js';
const packageJSON = JSON.parse(readFileSync('./package.json', 'utf8'));

const SAFE_NAME = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)*$/;

if (!worker.isMainThread) throw new Error('No fuck you.');

global.console = new Logger(
  process.env.ENV === 'development' ? Level.DEBUG : Level.INFO,
) as any;

function shouldCompress(req: Express.Request, res: Express.Response): boolean {
  if (req.headers['x-no-compression']) {
    return false;
  }
  return _filter(req, res);
}

enum WorkerType {
  FFMPEG = 'ffmpeg',
  PDF = 'pdf',
  BROWSER = 'browser',
}

const workerTypes: Record<
  THUMBNAIL_TYPE,
  { type: WorkerType; path: string } | null
> = {
  [THUMBNAIL_TYPE.VIDEO]: {
    type: WorkerType.FFMPEG,
    path: './dist/workers/videoRenderer.js',
  },
  [THUMBNAIL_TYPE.PDF]: {
    type: WorkerType.PDF,
    path: './dist/workers/pdfRenderer.js',
  },
  [THUMBNAIL_TYPE.AUDIO]: {
    type: WorkerType.FFMPEG,
    path: './dist/workers/audioRenderer.js',
  },
  [THUMBNAIL_TYPE.FONT]: {
    type: WorkerType.BROWSER,
    path: './dist/workers/fontRenderer.js',
  },
  [THUMBNAIL_TYPE.HTML]: {
    type: WorkerType.BROWSER,
    path: './dist/workers/htmlRenderer.js',
  },
  [THUMBNAIL_TYPE.SVG]: {
    type: WorkerType.BROWSER,
    path: './dist/workers/svgRenderer.js',
  },
  [THUMBNAIL_TYPE.NOT_SUPPORTED]: null,
};

const activeWorkers: Map<WorkerType, Set<Worker>> = new Map([
  [WorkerType.FFMPEG, new Set()],
  [WorkerType.PDF, new Set()],
  [WorkerType.BROWSER, new Set()],
]);

function isOverworked(workerType?: WorkerType): boolean {
  if (!workerType)
    return (
      Array.from(activeWorkers.values()).reduce(
        (acc, set) => acc + set.size,
        0,
      ) >= Number(process.env.MAX_AGGREGATE_WORKERS)
    );
  switch (workerType) {
    case WorkerType.FFMPEG:
      return (
        activeWorkers.get(WorkerType.FFMPEG)!.size >=
        Number(process.env.MAX_FFMPEG_WORKERS)
      );
    case WorkerType.PDF:
      return (
        activeWorkers.get(WorkerType.PDF)!.size >=
        Number(process.env.MAX_PDF_WORKERS)
      );
    case WorkerType.BROWSER:
      return (
        activeWorkers.get(WorkerType.BROWSER)!.size >=
        Number(process.env.MAX_BROWSER_WORKERS)
      );
    default:
      return false;
  }
}

function enqueueWork(
  type: THUMBNAIL_TYPE,
  inputPath: string,
  outputPath: string,
): Worker {
  const workerType = workerTypes[type];
  if (!workerType) throw new Error(`No worker available for type: ${type}`);
  const thumbWorker = new Worker(workerType.path, {
    workerData: {
      inputPath,
      outputPath,
    },
  });
  if (!activeWorkers.has(workerType.type))
    activeWorkers.set(workerType.type, new Set());
  activeWorkers.get(workerType.type)!.add(thumbWorker);
  thumbWorker.on('online', () => {
    console.debug(`Generating preview for ${inputPath}...`);
  });
  thumbWorker.on('exit', (code) => {
    activeWorkers.get(workerType.type)!.delete(thumbWorker);
    if (code === 0) console.debug(`Done generating preview for ${inputPath}.`);
    else console.debug(`Unable to generate preview for ${inputPath}`);
  });
  return thumbWorker;
}

const port: number =
  8100 + (!process.env.INSTANCE ? 0 : Number(process.env.INSTANCE));
const app = Express();

app.use(compression({ filter: shouldCompress }));

if (process.env.ENV === 'development') {
  app.use(DevelopmentCORS());
}

// No one needs to know we're powered by Express
app.disable('x-powered-by');

if (!existsSync(process.env.OUTPUT_PATH!)) mkdirSync(process.env.OUTPUT_PATH!);

app.all('/', async (_, res) => {
  res.status(200).json({ hello: 'world', version: packageJSON.version });
});

const base = resolve(process.env.BASE_UPLOAD_PATH!);

app.get('/:file', async (req, res) => {
  // Validate the requested file name and construct input/output paths
  const inputPath = join(base, req.params.file);
  if (!SAFE_NAME.test(req.params.file) || dirname(inputPath) !== base) {
    res.status(400).end();
    return;
  }
  const outputPath = join(process.env.OUTPUT_PATH!, `${req.params.file}.webp`);
  // If the output file already exists, serve it directly without generating a new preview
  if (existsSync(outputPath)) {
    console.debug(
      `Preview cached for ${req.params.file}, not generating another.`,
    );
    res.append('Content-Type', 'image/webp').status(200).sendFile(outputPath);
    return;
  }
  if (!existsSync(inputPath)) {
    console.debug('File does not exist. File: %s', req.params.file);
    res.status(404).end();
    return;
  }

  if (isOverworked()) {
    res.status(429).end();
    return;
  }

  const type = await probeFile(inputPath);
  if (type === THUMBNAIL_TYPE.NOT_SUPPORTED) {
    res.status(415).end();
    return;
  }

  if (isOverworked(workerTypes[type]!.type)) {
    res.status(429).end();
    return;
  }

  const worker = enqueueWork(type, inputPath, outputPath);

  worker.on('message', (status: number) => {
    if (status !== 200) {
      res.status(status).end();
    } else {
      res.append('Content-Type', 'image/webp').status(201).sendFile(outputPath);
    }
  });
});

// Catch all unhandled routes and errors
app.use((_, res) => {
  res.status(404).end('No.');
});

app.use(
  (
    err: any,
    _: Express.Request,
    res: Express.Response,
    __: Express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).end('Erm.. So that just happened! ☝️🤓');
  },
);

app.listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Listening on port ${port}.`);
});
