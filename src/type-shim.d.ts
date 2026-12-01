// Woah! Type definitions for global modules!
export {};
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      ENV: 'development' | 'production';
      BASE_UPLOAD_PATH: string;
      OUTPUT_PATH: string;
      MAX_AGGREGATE_WORKERS: string;
      MAX_FFMPEG_WORKERS: string;
      MAX_PDF_WORKERS: string;
      MAX_BROWSER_WORKERS: string;
      HOST?: string;
      PORT?: string;
    }
  }
}
