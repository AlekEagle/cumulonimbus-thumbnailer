import exec from './exec.js';

// Test if file has a video stream or image stream
export async function hasVideo(file: string): Promise<boolean> {
  try {
    const { stdout } = await exec('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=codec_type',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      file,
    ]);
    return stdout.trim() === 'video';
  } catch {
    return false;
  }
}

// Test if file has an audio stream
export async function hasAudio(file: string): Promise<boolean> {
  try {
    const { stdout } = await exec('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'a:0',
      '-show_entries',
      'stream=codec_type',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      file,
    ]);
    return stdout.trim() === 'audio';
  } catch {
    return false;
  }
}
