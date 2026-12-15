/**
 * Browser audit for Phase 5. Run against a production build using fixtures/phase5.mjs.
 * QA_TOOLS_DIR is an external directory containing playwright-core and axe-core.
 * OUT_DIR receives the report and optional screenshots (QA_SCREENSHOTS=1).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(resolve(process.env.QA_TOOLS_DIR ?? ".", "package.json"));
const { chromium } = require("playwright-core");
const axe = require.resolve("axe-core/axe.min.js");
const output = resolve(process.env.OUT_DIR ?? "./frontend-qa");
const origin = process.env.FRONTEND_URL ?? "http://localhost:4356";
const designOrigin = process.env.DESIGN_URL;
const apiOrigin = process.env.API_URL ?? "http://localhost:4357";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
mkdirSync(output, { recursive: true });

const pages = [
  ["home", "/", "#hero"],
  ["leaderboard", "/leaderboard", "#board-coder-1", "benchmark"],
  ["platform-ranks", "/leaderboard?tab=leetcode", "#board-coder-1", "benchmark"],
  ["daily-ranks", "/leaderboard?tab=daily", "#board-coder-1", "benchmark"],
  ["groups", "/leaderboard?tab=groups", "#group-name", "benchmark"],
  ["group-invite", "/leaderboard?tab=groups&invite=ALGO2026", "text=You have a group invite"],
  ["profile", "/profile", "#platforms-title", "benchmark"],
  ["public-profile", "/user/1", "#public-handles"],
  ["missing-profile", "/user/999", "text=Public profile unavailable"],
  ["login", "/login?error=oauth", "#auth-title"],
  ["signup", "/signup", "#auth-title"],
  ["oauth-exchange", "/oauth-success?code=qa-fixture", "main img"],
  ["onboarding-basics", "/onboarding", "#setup-title", "onboarding-0"],
  ["onboarding-platforms", "/onboarding", "#setup-title", "onboarding-1"],
  ["onboarding-group", "/onboarding", "#setup-title", "onboarding-2"],
  ["onboarding-finish", "/onboarding", "#setup-title", "onboarding-3"],
  ["design", "/design", designOrigin ? "#primitives" : "main h1"],
  ["not-found", "/does-not-exist", "text=Page not found"],
];

const widths = [375, 768, 1280, 1440];
const themes = ["light", "dark"];
const report = { pages: [], keyboard: [], contrast: [], assetChecks: [] };

async function newPage(theme, width, session) {
  const context = await browser.newContext({
    colorScheme: theme, reducedMotion: "reduce", viewport: { width, height: 900 },
  });
  if (session) {
    await context.route(`${apiOrigin}/users/me`, (route) =>
      route.request().method() === "GET"
        ? route.continue({ headers: { ...route.request().headers(), "x-upsprint-fixture": session } })
        : route.continue());
  }
  const page = await context.newPage();
  return { context, page };
}

async function audit(page, selector = "html") {
  await page.addScriptTag({ path: axe });
  return page.evaluate(async (context) => {
    const { violations, incomplete } = await window.axe.run(context, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return {
      violations: violations.map(({ id, nodes }) => ({
        rule: id,
        nodes: nodes.map(({ target, failureSummary }) => ({ target, details: failureSummary })),
      })),
      manualReview: incomplete.flatMap(({ id, nodes }) =>
        id === "color-contrast" ? nodes.map(({ target }) => ({ rule: id, target })) : []),
    };
  }, selector);
}

async function capture(key, pathname, ready, session, theme, width) {
  const { context, page } = await newPage(theme, width, session);
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  try {
    if (key === "oauth-exchange") await page.route(`${apiOrigin}/auth/exchange`, () => {});
    await page.goto((key === "design" && designOrigin ? designOrigin : origin) + pathname);
    await page.locator(ready).first().waitFor({ timeout: 6500 });
    if (key === "groups") await page.getByText("Admin", { exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const result = await audit(page);
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      renderedTheme: document.documentElement.classList.contains("dark") ? "dark" : "light",
      infiniteAnimations: document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations === Infinity).length,
    }));
    report.pages.push({ key, pathname, theme, width, ...layout, ...result, failures });
    if (process.env.QA_SCREENSHOTS === "1") await page.screenshot({ path: resolve(output, `${key}-${theme}-${width}.jpg`), type: "jpeg", quality: 75 });
  } catch (error) {
    report.pages.push({ key, pathname, theme, width, failures: [...failures, String(error)] });
  } finally {
    await context.close();
  }
}

async function verifyContrast() {
  for (const theme of themes) {
    const { context, page } = await newPage(theme, 375);
    try {
      await page.goto(origin + "/login");
      const pairs = await page.evaluate(() => {
        const probe = document.createElement("span");
        document.body.append(probe);
        function luminance(token) {
          probe.style.color = `var(${token})`;
          const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)
            .map((value) => Number(value) / 255)
            .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }

        return [
          ["--foreground", "--card-bg", 4.5],
          ["--foreground", "--action-soft", 4.5],
          ["--muted", "--card-bg", 4.5],
          ["--muted", "--panel-hover", 4.5],
          ["--action-text", "--action", 4.5],
          ["--action", "--card-bg", 4.5],
          ["--action", "--action-soft", 4.5],
          ["--danger", "--danger-soft", 4.5],
          ["--warning", "--warning-soft", 4.5],
          ["--success", "--success-soft", 4.5],
          ["--control-border", "--card-bg", 3],
          ["--control-border", "--background", 3],
        ].map(([foreground, background, threshold]) => {
          const values = [luminance(foreground), luminance(background)].sort((a, b) => a - b);
          const ratio = (values[1] + 0.05) / (values[0] + 0.05);
          return { foreground, background, threshold, ratio: Number(ratio.toFixed(2)), pass: ratio >= threshold };
        });
      });
      report.contrast.push({ theme, pairs });
    } finally {
      await context.close();
    }
  }
}

async function keyboardAudit() {
  const { context, page } = await newPage("light", 375, "benchmark");
  try {
    await page.goto(origin + "/leaderboard");
    await page.locator("#board-coder-1").waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Skip to content");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
    report.keyboard.push("Skip link moves focus to main");

    await page.getByRole("button", { name: "Search UpSprint" }).focus();
    await page.keyboard.press("Enter");
    const command = page.getByRole("dialog", { name: "Command menu" });
    await command.getByRole("combobox").waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("role")), "combobox");
    await page.keyboard.type("Ananya");
    await command.getByRole("option", { name: /Ananya/ }).waitFor();
    const commandAxe = await audit(page, "[role=dialog]");
    report.keyboard.push({ name: "Command menu", ...commandAxe });
    await page.keyboard.press("Escape");
    await command.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement.getAttribute("aria-label") === "Search UpSprint");
    report.keyboard.push("Command dialog restores keyboard focus");

    const theme = page.getByRole("button", { name: "Change color theme" });
    await theme.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitemradio", { name: "Dark" }).waitFor();
    await page.keyboard.press("d");
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Dark", null, { timeout: 5000 });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"), null, { timeout: 5000 });
    report.keyboard.push("Appearance menu keyboard selection");

    const nav = page.getByRole("button", { name: "Open navigation menu" });
    await nav.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Your workspace" });
    await drawer.waitFor();
    report.keyboard.push({ name: "Mobile navigation", ...await audit(page, "[role=dialog]") });
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement.getAttribute("aria-label") === "Open navigation menu");

    const globalTab = page.getByRole("tab", { name: "Global", exact: true });
    await globalTab.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForURL("**/leaderboard?tab=leetcode");
    await page.getByRole("tab", { name: "LeetCode", exact: true, selected: true }).waitFor();
    const jump = page.getByRole("button", { name: "Jump to my rank" });
    await jump.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement.id === "board-coder-5");
    report.keyboard.push("Leaderboard tabs and jump-to-rank work via keyboard");

    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(origin + "/leaderboard");
      await page.locator("#board-coder-1").focus();
      for (let rank = 2; rank <= 20; rank++) {
        await page.keyboard.press("Tab");
        const visible = await page.evaluate((id) => {
          const target = document.activeElement;
          if (target?.id !== id) return false;
          const box = target.getBoundingClientRect();
          const element = document.elementFromPoint(box.left + Math.min(25, box.width / 2), box.top + box.height / 2);
          return target.contains(element);
        }, `board-coder-${rank}`);
        assert.ok(visible, `Rank ${rank} has visible keyboard focus at ${width}px`);
      }
    }
    report.keyboard.push("Sticky controls leave focused rank rows visible at all four widths");
    await page.setViewportSize({ width: 375, height: 900 });

    await page.goto(origin + "/profile");
    const disconnect = page.getByRole("button", { name: "Disconnect LeetCode", exact: true });
    await disconnect.focus();
    await page.keyboard.press("Enter");
    const confirm = page.getByRole("alertdialog");
    await confirm.waitFor();
    report.keyboard.push({ name: "Disconnect confirmation", ...await audit(page, "[role=alertdialog]") });
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Cancel");
    await page.keyboard.press("Escape");
    await confirm.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement.getAttribute("aria-label") === "Disconnect LeetCode");
    report.keyboard.push("Destructive confirmation focuses cancel and restores focus");

    await page.goto(origin);
    const college = page.getByRole("button", { name: "Bring UpSprint to your college" });
    await college.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor();
    report.keyboard.push({ name: "College interest form", ...await audit(page, "[role=dialog]") });
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    const faq = page.getByRole("button", { name: "Is UpSprint free?" });
    await faq.focus();
    await page.keyboard.press("Enter");
    await page.getByText("Yes. You can create an account and use the current features for free.").waitFor();
    report.keyboard.push("College dialog and FAQ work via keyboard");
  } catch (error) {
    report.keyboard.push({ failure: String(error) });
  } finally {
    await context.close();
  }
}

try {
  const scanWidths = process.env.QA_FAST === "1" ? [375] : widths;
  for (const theme of themes) {
    for (const width of scanWidths) {
      for (const [key, route, ready, session] of pages) await capture(key, route, ready, session, theme, width);
    }
  }
  await keyboardAudit();
  await verifyContrast();
  for (const [asset, mime] of [["/opengraph-image", "image/png"], ["/twitter-image", "image/png"], ["/apple-icon.png", "image/png"], ["/robots.txt", "text/plain"], ["/sitemap.xml", "xml"]]) {
    const response = await fetch(origin + asset);
    report.assetChecks.push({ asset, status: response.status, mime: response.headers.get("content-type"), pass: response.ok && response.headers.get("content-type")?.includes(mime) });
  }
} finally {
  await browser.close();
  writeFileSync(resolve(output, "audit.json"), JSON.stringify(report, null, 2));
}
const issues = report.pages.filter((entry) =>
  entry.overflow > 0 || entry.renderedTheme !== entry.theme || entry.infiniteAnimations > 0 || entry.violations?.length || entry.failures.length);
const keyboardIssues = report.keyboard.filter((entry) => entry.failure || entry.violations?.length);
const contrastIssues = report.contrast.flatMap(({ theme, pairs }) => pairs.filter(({ pass }) => !pass).map((pair) => ({ theme, ...pair })));
console.log(JSON.stringify({ states: report.pages.length, issues, keyboardIssues, contrastIssues, assets: report.assetChecks }, null, 2));
if (issues.length || keyboardIssues.length || contrastIssues.length || report.assetChecks.some(({ pass }) => !pass)) process.exitCode = 1;
