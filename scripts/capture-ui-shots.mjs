import fs from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright";

const baseUrl = process.argv[2] ?? "http://127.0.0.1:5174";
const mode = process.argv[3] ?? "desktop";
const isTablet = mode === "tablet";
const language = process.argv[4] ?? "en";
const outDir = path.resolve(isTablet ? "public/remotion-captures-tablet" : "public/remotion-captures");

const targets = [
  {name: "home", route: "/"},
  {name: "service-call", route: "/appel-service"},
  {name: "orders", route: "/commandes"},
  {name: "quotes", route: "/soumission"},
  {name: "tracking", route: "/suivi"},
  {name: "project", route: "/tickets"}
];

const run = async () => {
  await fs.mkdir(outDir, {recursive: true});

  const browser = await chromium.launch({headless: true});
  const context = await browser.newContext({
    viewport: isTablet ? {width: 1366, height: 1024} : {width: 1920, height: 1080},
    deviceScaleFactor: 2
  });

  const page = await context.newPage();
  await page.addInitScript((lang) => {
    window.localStorage.setItem("portal-language", lang);
  }, language);

  for (const target of targets) {
    const url = `${baseUrl}${target.route}`;
    await page.goto(url, {waitUntil: "networkidle", timeout: 30000});
    await page.waitForTimeout(1000);
    const output = path.join(outDir, `${target.name}.png`);
    await page.screenshot({path: output, fullPage: false});
    // eslint-disable-next-line no-console
    console.log(`Captured ${url} -> ${output}`);
  }

  await context.close();
  await browser.close();
};

run().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
