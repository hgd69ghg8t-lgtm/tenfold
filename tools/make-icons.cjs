// Regenerates icons/ from the emblem in js/art.js: node tools/make-icons.cjs (needs Playwright).
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const { fan } = await import('../js/art.js');
  const dir = path.join(__dirname, '../icons');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#17494e"/><circle cx="50" cy="62" r="60" fill="#23605f"/>${fan(10, 10, { cx: 50, cy: 68, r: 37 })}<circle cx="50" cy="67" r="4.500" fill="#fbf3e0"/></svg>`;
  fs.writeFileSync(path.join(dir, 'icon.svg'), svg);
  const browser = await chromium.launch();
  for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${svg}`);
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
  }
  await browser.close();
})();
