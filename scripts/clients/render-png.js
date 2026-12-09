/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, uses the globally installed Playwright */
// Renders SVG logos to transparent PNGs (email apps don't show SVG).
//   node scripts/clients/render-png.js public/clients/niki-tom/seal.svg 800
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
(async () => {
  const [svgPath, size = "800"] = process.argv.slice(2);
  const px = Number(size);
  const svg = fs.readFileSync(svgPath, "utf8").replace(/width="\d+" height="\d+"/, `width="${px}" height="${px}"`);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: px, height: px } });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const out = svgPath.replace(/\.svg$/, ".png");
  await page.locator("svg").screenshot({ path: out, omitBackground: true });
  await browser.close();
  console.log("wrote", path.relative(process.cwd(), out));
})();
