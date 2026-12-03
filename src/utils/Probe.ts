import { fileTypeFromFile } from 'file-type';
import { readFile } from 'fs/promises';
import exec from './exec.js';

export enum THUMBNAIL_TYPE {
  VIDEO = 'VIDEO', // Content that has a visual component (videos, images, etc.) that should be handled by ffmpeg
  AUDIO = 'AUDIO', // Content that is purely audio, should be handled by ffmpeg's audio pipeline
  FONT = 'FONT', // Content that represents a font, should be handled by the font rendering pipeline
  HTML = 'HTML', // Content that represents an HTML document, should be handled by the HTML rendering pipeline
  PDF = 'PDF', // Content that represents a PDF document, should be handled by the PDF rendering pipeline
  SVG = 'SVG', // Content that represents an SVG document, should be handled by the SVG rendering pipeline
  NOT_SUPPORTED = 'NOT_SUPPORTED', // Everything else that is not supported for thumbnail generation
}

// Test if file has a video stream or image stream
async function hasVideo(file: string): Promise<boolean> {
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
async function hasAudio(file: string): Promise<boolean> {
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

function looksLikeHtml(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, 512)
    .toString('utf8')
    .replace(/^\uFEFF/, '');
  const first = head.search(/(^<\!doctype html|<html)/im);
  return first !== -1;
}

function looksLikeSvg(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, 512)
    .toString('utf8')
    .replace(/^\uFEFF/, '');
  // SVG files might start with an XML declaration, we'll hunt for '<svg' specifically.
  const first = head.search(/^<svg/im);
  return first !== -1;
}

export default async function probeFile(file: string): Promise<THUMBNAIL_TYPE> {
  const buffer = await readFile(file);
  // FFMPEG identifies an SVG as a video stream, but can't actually generate a thumbnail for it, so we need to check for SVG first
  if (looksLikeSvg(buffer)) {
    return THUMBNAIL_TYPE.SVG;
  }
  if (await hasVideo(file)) {
    return THUMBNAIL_TYPE.VIDEO;
  }
  if (await hasAudio(file)) {
    return THUMBNAIL_TYPE.AUDIO;
  }
  if (looksLikeHtml(buffer)) {
    return THUMBNAIL_TYPE.HTML;
  }
  const type = await fileTypeFromFile(file);
  if (!type) return THUMBNAIL_TYPE.NOT_SUPPORTED;
  if (type.mime === 'application/pdf') {
    return THUMBNAIL_TYPE.PDF;
  }
  if (type.mime.startsWith('font/')) {
    return THUMBNAIL_TYPE.FONT;
  }
  return THUMBNAIL_TYPE.NOT_SUPPORTED;
}
