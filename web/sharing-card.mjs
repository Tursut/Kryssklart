// Regenerate the static link preview from the app's local artwork and font.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
);
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const html = await readFile('web/public/index.html', 'utf8');
  const font = await readFile('web/public/dmsans.woff2', 'base64');
  const svg = name => html.match(new RegExp('<svg[^>]*class="' + name + '"[^>]*>[\\s\\S]*?</svg>'))[0];
  await page.setContent(`<!doctype html><html lang="sv"><meta charset="utf-8">
    <style>
      @font-face { font-family: DM; font-weight: 400 800; src: url(data:font/woff2;base64,${font}) }
      body { margin: 0; background: #dcf2ff; color: #105c83; font: 600 42px/1.26 DM }
      main { position: absolute; left: 86px; top: 204px; letter-spacing: -1.2px }
      h1 { display: flex; align-items: center; margin: 0 0 22px; font: 800 94px/1 DM; letter-spacing: -5px }
      .logo { width: 87px; height: 87px; margin-right: 22px }
      .logo rect:is(:nth-child(3), :nth-child(4), :nth-child(6)) { fill: #23ae91 }
      .logo rect:last-child, h1 span { color: #f4932b; fill: #f4932b }
      .cloud { position: absolute; fill: white }
      .near { width: 216px; top: 62px; left: 368px; opacity: .63 }
      .middle { width: 155px; top: 485px; left: 95px; opacity: .83 }
      .far { width: 127px; top: 86px; right: 46px; opacity: .64 }
      .sun { position: absolute; width: 326px; bottom: 279px; right: 137px }
      aside { position: absolute; top: 340px; right: 85px; display: flex; gap: 12px }
      b { display: grid; place-items: center; width: 135px; height: 135px; background: white;
          border-radius: 23px; font: 800 86px DM; box-shadow: 0 8px #b9dbed }
      b:nth-child(2) { background: #007f90; color: white; box-shadow: 0 8px #105c83 }
    </style>
    ${svg('cloud near')}${svg('cloud middle')}${svg('cloud far')}
    <main><h1>${svg('logo')}Kryssklart<span>.</span></h1>
      Korsordshjälp med ledtrådar<br>och kända bokstäver
    </main>
    ${svg('sun')}<aside><b>S</b><b>O</b><b>L</b></aside></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'web/public/kryssklart.png' });
} finally {
  await browser.close();
}
