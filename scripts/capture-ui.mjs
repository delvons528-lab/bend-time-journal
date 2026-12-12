import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = (process.env.UI_CAPTURE_URL || "http://localhost:3000").replace(/\/$/, "");
const outputRoot = path.resolve(process.argv[2] || "screenshots/current");
const email = process.env.UI_CAPTURE_EMAIL;
const password = process.env.UI_CAPTURE_PASSWORD;
const edgePath = process.env.UI_CAPTURE_BROWSER || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const viewports = [
  { name: "desktop-1440", width: 1440, height: 1000 },
  { name: "mobile-390", width: 390, height: 844 },
];
const themes = ["dark", "light"];
const publicPages = [
  ["landing", "/"],
  ["login", "/login"],
  ["register", "/register"],
  ["forgot-password", "/forgot-password"],
  ["terms", "/terms"],
  ["privacy", "/privacy"],
];
const appPages = [
  ["dashboard", "/app/dashboard?account=all&range=month"],
  ["trades", "/app/trades?account=all&range=month"],
  ["new-trade", "/app/trades/new?account=all&range=month"],
  ["calendar", "/app/calendar?account=all&range=month"],
  ["analytics", "/app/analytics?account=all&range=month"],
  ["playbook", "/app/playbook?account=all&range=month"],
  ["accounts", "/app/accounts?account=all&range=month"],
  ["import", "/app/import?account=all&range=month"],
  ["profile", "/app/profile?account=all&range=month"],
  ["settings", "/app/settings?account=all&range=month"],
  ["help", "/app/help?account=all&range=month"],
];

if (!email || !password) {
  throw new Error("Set UI_CAPTURE_EMAIL and UI_CAPTURE_PASSWORD in the environment before capturing authenticated pages.");
}

const browser = await chromium.launch({ headless: true, executablePath: edgePath });
let saved = 0;

async function capture(page, modeDir, label, route) {
  let response;
  try {
    response = await page.goto(new URL(route, baseUrl).toString(), { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.locator("body").waitFor({ state: "visible", timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(async () => {
      const step = Math.max(560, window.innerHeight * 0.75);
      for (let top = 0; top < document.documentElement.scrollHeight; top += step) {
        window.scrollTo(0, top);
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    const file = path.join(modeDir, `${label}.png`);
    await page.screenshot({
      path: file,
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      style: `#nextjs-portal { display: none !important; } [style*="opacity"] { opacity: 1 !important; transform: none !important; }`,
    });
    saved += 1;
    if (response && response.status() >= 400) console.warn(`HTTP ${response.status()} at ${route}`);
    return page.url();
  } catch (error) {
    console.warn(`Could not capture ${route}: ${error instanceof Error ? error.message : String(error)}`);
    return page.url();
  }
}

async function findFirst(page, pattern, omit = []) {
  const hrefs = await page.locator("a[href]").evaluateAll((links) => links.map((link) => link.getAttribute("href")).filter(Boolean));
  for (const href of hrefs) {
    const url = new URL(href, baseUrl);
    if (pattern.test(url.pathname) && !omit.some((part) => url.pathname.includes(part))) return `${url.pathname}${url.search}`;
  }
  return null;
}

try {
  for (const viewport of viewports) {
    for (const theme of themes) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, colorScheme: theme, reducedMotion: "no-preference" });
      const page = await context.newPage();
      const modeDir = path.join(outputRoot, theme, viewport.name);
      await mkdir(modeDir, { recursive: true });
      await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded" });
      await page.evaluate((selectedTheme) => {
        localStorage.setItem("btj-theme", selectedTheme);
        document.documentElement.dataset.theme = selectedTheme;
      }, theme);
      await page.reload({ waitUntil: "domcontentloaded" });

      for (const [name, route] of publicPages) await capture(page, modeDir, name, route);

      await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded" });
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(password);
      await page.getByRole("button", { name: /sign in/i }).click();
      await page.waitForURL(/\/app\//, { timeout: 20000 });

      const dynamic = new Map();
      for (const [name, route] of appPages) {
        await capture(page, modeDir, name, route);
        if (name === "trades") {
          const detail = await findFirst(page, /^\/app\/trades\/[^/]+$/, ["/new"]);
          if (detail) dynamic.set("trade-case-study", detail);
          if (detail) dynamic.set("trade-edit", `${detail.replace(/\?.*$/, "")}/edit`);
        }
        if (name === "accounts") {
          const detail = await findFirst(page, /^\/app\/accounts\/[^/]+$/);
          if (detail) dynamic.set("account-detail", detail);
        }
        if (name === "playbook") {
          const detail = await findFirst(page, /^\/app\/playbook\/[^/]+$/);
          if (detail) dynamic.set("setup-detail", detail);
        }
      }
      for (const [name, route] of dynamic) await capture(page, modeDir, name, route);
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`Saved ${saved} screenshots under ${outputRoot}`);
