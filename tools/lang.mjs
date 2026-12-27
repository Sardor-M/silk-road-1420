/**
 * First screen, menu and credits in each language, and what a Russian browser gets.
 *   BASE=http://localhost:5199 node tools/lang.mjs [out.jpg]
 */
import { execFileSync } from 'node:child_process';
import { listen, openBrowser, pause, picturePath, SITE, untilRiding } from './browser.mjs';

const RUSSIAN = 'ru-browser';
const out = picturePath(process.argv[2] || 'shots/lang.jpg'),
  files = [],
  problems = [];

/** A visitor whose browser asks for Russian, with that choice still stored from an earlier visit. */
function pretendRussian() {
  Object.defineProperty(navigator, 'languages', { get: () => ['ru-RU', 'ru'] });
  try {
    localStorage.setItem('samarkand.language', '"ru"');
  } catch {
    /* pages without storage have nothing to remember */
  }
}

const hasCyrillic = () => /[\u0400-\u04FF]/.test(document.body.innerText);

function languagesInMenu() {
  const labels = [...document.querySelectorAll('#ui .menu [name="language"]')].map((input) => input.closest('label') || input);
  labels[0]?.scrollIntoView({ block: 'center' });
  return labels.map((label) => label.textContent.trim());
}

const languagesInCredits = () => ({
  page: document.documentElement.lang,
  offered: [...document.querySelectorAll('.languages button')].map((button) => button.textContent),
});

async function visit(browser, lang) {
  const context = await browser.createBrowserContext(),
    page = await context.newPage();
  listen(page, problems);
  if (lang === RUSSIAN) await page.evaluateOnNewDocument(pretendRussian);
  const asked = lang === RUSSIAN ? '' : `lang=${lang}`;
  const shot = async (name) => {
    const file = out.replace(/\.\w+$/, `-${lang}-${name}.png`);
    await page.screenshot({ path: file });
    files.push(file);
    if (await page.evaluate(hasCyrillic)) problems.push(`${lang} ${name}: Russian text`);
  };

  await page.goto(`${SITE}/?place=tashkent&quality=low&${asked}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.opening.ready .tile-button:not([hidden])', { timeout: 60000 });
  await pause(3.5);
  await shot('first');
  await page.evaluate(() => document.querySelector('.opening .tile-button').click());
  await untilRiding(page);
  await pause(1.5);
  await page.keyboard.press('Escape');
  await pause(1.2);
  const menu = await page.evaluate(languagesInMenu);
  await shot('menu');

  await page.goto(`${SITE}/credits.html?${asked}`, { waitUntil: 'networkidle0' });
  await shot('credits');
  const credits = await page.evaluate(languagesInCredits);
  console.log(lang, 'menu offers', menu, '| page language', credits.page, '| credits offers', credits.offered);
  await context.close();
}

const browser = await openBrowser({ defaultViewport: { width: 1280, height: 900 } });
try {
  for (const lang of ['en', 'uz', RUSSIAN]) await visit(browser, lang);
} catch (error) {
  problems.push(error.message);
} finally {
  await browser.close();
}
console.log('problems:', JSON.stringify(problems));
if (problems.length) process.exitCode = 1;
if (files.length) execFileSync('node', ['tools/sheet.mjs', out, '3', ...files], { stdio: 'inherit' });
