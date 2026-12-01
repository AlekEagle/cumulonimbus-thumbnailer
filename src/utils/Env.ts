import { config } from 'dotenv';

(() => {
  // Set the default environment to production
  if (!process.env.ENV) {
    console.log('WARNING: No environment specified, defaulting to production.');
    process.env.ENV = 'production';
  }

  // Check if the environment is valid
  if (process.env.ENV !== 'development' && process.env.ENV !== 'production') {
    console.log('WARNING: Invalid environment specified. Exiting...');
    process.exit(1);
  }

  // Load environment variables from .env file
  config({ path: `./${process.env.ENV}.env` });

  // Test for required environment variables
  const requiredEnvVars = [
    'BASE_UPLOAD_PATH',
    'OUTPUT_PATH',
    'MAX_AGGREGATE_WORKERS',
    'MAX_FFMPEG_WORKERS',
    'MAX_PDF_WORKERS',
    'MAX_BROWSER_WORKERS',
  ];

  let missingEnvVars = [];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missingEnvVars.push(envVar);
    }
  }

  if (missingEnvVars.length > 0) {
    console.error(
      `ERROR: Missing required environment variables: ${missingEnvVars.join(', ')}`,
    );
    process.exit(1);
  }
})();
