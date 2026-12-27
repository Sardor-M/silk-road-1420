import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import puppeteer from 'puppeteer-core';

export const SITE = process.env.BASE || 'http://localhost:5199';
export const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const FLAGS = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-audio-output'];
if (process.platform === 'darwin') FLAGS.push('--use-angle=metal');

/** Chrome without a window, drawing with the real graphics card. CHROME is its path, if it is not where it usually is. */
export const openBrowser = (options) =>
  puppeteer.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: FLAGS,
    ...options,
  });

/** Waits until the visitor sits in the saddle: the opening and the flight are over. */
export const untilRiding = (page) =>
  page.waitForFunction(() => !document.querySelector('.opening, .atlas') && window.__app && !window.__app.ctx.paused, {
    timeout: 60000,
  });

/** Makes the folder of a picture, because a fresh clone has no `shots/` yet. Returns the path. */
export function picturePath(path) {
  mkdirSync(dirname(path), { recursive: true });
  return path;
}

/** Puts what the page throws into `problems`. */
export const listen = (page, problems) => page.on('pageerror', (error) => problems.push(String(error).slice(0, 300)));
