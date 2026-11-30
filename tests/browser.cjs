// Browser smoke suite: run against a production build (npm run build && npm start).
// PREVIEW_URL defaults to http://127.0.0.1:3000.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const BASE = process.env.PREVIEW_URL || "http://127.0.0.1:3000";
const at = (path) => new URL(path, BASE).href;
const share = (criteria, v = 2) =>
  encodeURIComponent(JSON.stringify({ v, criteria: { ...DEFAULTS, ...criteria } }));
const DEFAULTS = {
  geo: "K02000001", sex: "Males", min: 25, max: 39, relationship: "single", income: 0,
  orientation: "any", bmi: "any", education: "any", ethnicity: "any",
  heightMin: null, heightMax: null, spread: 7, children: "any",
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const optionSelect = (value) =>
      page.locator("select").filter({ has: page.locator(`option[value="${value}"]`) });

    // Criteria stay out of the address bar until a link is requested.
    await page.goto(at("/"));
    await page.locator("select").first().waitFor();
    const summary = (label) => page.locator(".disclosure > summary").filter({ hasText: label });
    assert.equal(await page.locator(".result-disclosures > details").count(), 4);
    assert.equal(await page.locator(".result-disclosures > details[open]").count(), 0);
    assert.ok(!(await optionSelect("100000").isVisible()), "optional filters should start collapsed");
    await summary("More filters").focus();
    await page.keyboard.press("Enter");
    for (const value of ["100000", "level4", "Black"]) await optionSelect(value).selectOption(value);
    await optionSelect("hhNone").selectOption("hhNone");
    assert.match(await summary("More filters").innerText(), /4 active/);
    await page.getByText("Men aged 25–39", { exact: false }).first().waitFor();
    assert.ok(!page.url().includes("c="), "criteria written to the URL without a request");
    await page.waitForFunction(() => document.querySelector("[aria-live=polite]")?.textContent?.includes("Estimated"));
    const incomeRange = page.getByText(/HMRC’s age and regional tables allow/);
    assert.ok(!(await incomeRange.isVisible()));
    await summary("Sources and assumptions").click();
    assert.ok(await incomeRange.isVisible());
    await summary("Sources and assumptions").click();
    await summary("Filter breakdown").click();
    assert.ok(await page.locator("details.funnel-unused summary").isVisible());
    const barWidths = await page.locator(".funnel-row .bar").evaluateAll(
      (bars) => bars.map((bar) => bar.clientWidth),
    );
    assert.ok(barWidths.length > 1 && new Set(barWidths).size === 1, "breakdown bars should share one scale");
    await summary("Filter breakdown").click();
    assert.equal(await page.locator(".result-disclosures > details[open]").count(), 0);

    // Share link: fragment only, restores every requirement in a fresh page.
    await page.getByRole("button", { name: "Copy share link" }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(link, /#c=/);
    assert.ok(!new URL(link).search, "share link should not use the query string");
    const fresh = await context.newPage();
    await fresh.goto(link);
    await fresh.waitForFunction(() =>
      Array.from(document.querySelectorAll("select")).some((s) => s.value === "hhNone"));
    for (const value of ["100000", "level4", "Black", "hhNone"])
      assert.ok(await fresh.locator(`select:has(option[value="${value}"])`).evaluate((s, v) => s.value === v, value));
    await fresh.setViewportSize({ width: 390, height: 844 });
    await fresh.getByRole("button", { name: "See your estimate" }).click();
    assert.equal(fresh.url(), link);
    assert.ok(await fresh.locator(".result-column").evaluate((el) => el === document.activeElement));
    assert.ok(await fresh.locator("select:has(option[value=hhNone])").evaluate((s) => s.value === "hhNone"));
    await fresh.close();

    // Download keeps v2 metadata, income range and source rows.
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download/i }).click();
    const payload = JSON.parse(fs.readFileSync(await (await downloaded).path(), "utf8"));
    assert.equal(payload.version, 2);
    assert.equal(payload.criteria.children, "hhNone");
    assert.ok(payload.incomeRange && payload.rows.length > 0 && payload.rows[0].refs.length > 0);
    const scaleShares = await page.locator(".population-scale .population-matches").evaluateAll(
      (bars) => bars.map((bar) => Number.parseFloat(bar.style.width) / 100),
    );
    assert.equal(scaleShares.length, 2);
    assert.ok(Math.abs(scaleShares[0] - payload.count / payload.cohort) < 1e-8);
    assert.ok(Math.abs(scaleShares[1] - payload.count / payload.base) < 1e-8);
    assert.equal(await page.getByText("90% CI", { exact: true }).count(), 0);

    // Feet and inches: clearing inches keeps feet; switching to cm keeps the value.
    await optionSelect("ft").selectOption("ft");
    await page.getByLabel("Minimum feet", { exact: true }).fill("6");
    await page.getByLabel("Minimum inches", { exact: true }).fill("0");
    await page.getByLabel("Minimum inches", { exact: true }).fill("");
    await page.getByLabel("Minimum inches", { exact: true }).fill("2");
    await optionSelect("cm").selectOption("cm");
    assert.ok(Math.abs(Number(await page.getByLabel("Minimum, cm", { exact: true }).inputValue()) - 187.96) < 1e-6);

    // Saved scenarios can still be made, loaded and removed inside the disclosure.
    await summary("Compare scenarios").click();
    const comparison = summary("Compare scenarios").locator("..");
    await comparison.getByRole("button", { name: "Save current result" }).click();
    assert.match(await summary("Compare scenarios").innerText(), /1 saved/);
    await page.getByRole("button", { name: "Reset criteria" }).click();
    await comparison.getByRole("button", { name: "Load scenario 1" }).click();
    assert.equal(await optionSelect("hhNone").inputValue(), "hhNone");
    await comparison.getByRole("button", { name: "Remove scenario 1" }).click();
    assert.equal(await comparison.locator(".scenario").count(), 0);

    // Malformed and legacy links.
    await page.goto(at("/#c=%7Bbroken"));
    const alert = page.getByRole("alert").filter({ hasText: "could not be restored" });
    await alert.waitFor();
    assert.match(await alert.innerText(), /default requirements are shown instead/);
    await alert.getByRole("button", { name: "Dismiss" }).click();
    assert.equal(await alert.count(), 0);
    assert.ok(!page.url().includes("c="));
    await page.goto(at("/?c=" + share({ geo: "E12000007", income: 50000 }, 1)));
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll("select")).some((s) => s.value === "E12000007"));

    // Explorer: every sex × age × status renders a table or a named unavailable state.
    await page.goto(at("/explorer"));
    const controls = page.locator(".explorer-filters select");
    for (const sex of ["Males", "Females", "Persons"])
      for (const age of ["all", "young", "core", "mid", "mature"])
        for (const rel of ["any", "partnered", "single", "divorced", "widowed"]) {
          await controls.nth(0).selectOption(sex);
          await controls.nth(1).selectOption(age);
          await controls.nth(2).selectOption(rel);
          const ok = await page.locator("#table-heading").count();
          const unavailable = await page.locator("#unavailable-heading").count();
          assert.ok(ok + unavailable === 1, `${sex} ${age} ${rel}`);
        }
    await controls.nth(2).selectOption("single");
    await controls.nth(1).selectOption("core");
    await page.locator(".segmented label", { hasText: "Local match rate" }).click();
    assert.ok(await page.getByRole("radio", { name: "Local match rate" }).isChecked());
    assert.ok(await page.getByText("Higher share of local adults").isVisible());
    const href = await page.getByRole("link", { name: /Launch calculator for/ }).getAttribute("href");
    assert.match(href, /^\/#c=/);

    // Release hygiene: build stamp, no private hostname, no PDF in the deploy.
    const html = await (await page.request.get(at("/"))).text();
    assert.ok(!/ts\.net/i.test(html));
    assert.match(await page.locator("footer").innerText(), /Build \S+ · Evidence 20\d\d-/);
    assert.equal((await page.request.get(at("/evidence/sources/ipsos-parenthood-2025.pdf"))).status(), 404);

    // Every page fits narrow screens.
    for (const width of [320, 390, 430, 768]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of ["/", "/sources", "/explorer", "/methodology"]) {
        await page.goto(at(route));
        assert.equal(await page.locator("h1").count(), 1);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          `Overflow ${route} @${width}`,
        );
      }
    }
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(at("/"));
      assert.ok(await page.locator("h1").isVisible());
      assert.equal(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme), "light");
    }
    const darkMode = page.getByRole("button", { name: "Switch to dark mode" });
    const lightMode = page.getByRole("button", { name: "Switch to light mode" });
    await darkMode.locator("svg > path").waitFor();
    await darkMode.click();
    await lightMode.locator("svg circle").waitFor();
    await page.reload();
    await lightMode.waitFor();
    assert.equal(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme), "dark");
    await lightMode.click();
    assert.equal(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme), "light");

    // A narrow shared range shows per-age totals. Selecting all adult ages uses one denominator.
    await page.goto(at("/#c=" + share({ min: 25, max: 29, income: 75000, heightMin: 182.88 })));
    await page.getByText("Men aged 25–29", { exact: false }).first().waitFor();
    assert.equal(await page.locator(".age-chart-plot li").count(), 5);
    await page.getByRole("button", { name: "Inspect age 29" }).hover();
    assert.match(await page.locator(".band-readout").innerText(), /Age 29/);
    await page.getByRole("button", { name: "Population", exact: true }).click();
    assert.equal(await page.locator(".band-bar.layered > span").count(), 5);
    await page.getByRole("button", { name: "Match rate", exact: true }).click();
    assert.equal(await page.locator(".rate-dot").count(), 5);
    await page.getByRole("button", { name: "Inspect age 25" }).focus();
    assert.match(await page.locator(".band-readout").innerText(), /Age 25/);
    await page.keyboard.press("ArrowRight");
    assert.match(await page.locator(".band-readout").innerText(), /Age 26/);
    await page.keyboard.press("Enter");
    assert.equal(await page.getByRole("button", { name: "Inspect age 26" }).getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: "Save baseline" }).click();
    await page.getByRole("combobox", { name: "Relationship status" }).selectOption("any");
    assert.equal(await page.locator(".baseline-mark").count(), 5);
    assert.match(await page.locator(".band-readout").innerText(), /Baseline/);
    assert.equal(await page.locator(".population-scale").count(), 2);
    await page.getByRole("spinbutton", { name: "Maximum age" }).fill("90");
    await page.getByRole("spinbutton", { name: "Minimum age" }).fill("18");
    await page.getByText("90+", { exact: true }).waitFor();
    assert.equal(await page.locator(".population-scale").count(), 1);
    await page.getByRole("button", { name: "Explore ages 18–32" }).click();
    assert.equal(await page.locator(".age-chart-plot li").count(), 15);
    assert.equal(await page.locator(".baseline-mark").count(), 5);
    await page.getByRole("button", { name: "All age bands" }).click();
    await page.setViewportSize({ width: 320, height: 750 });
    await summary("More filters").click();
    await optionSelect("ft").selectOption("ft");
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Expanded feet and inches controls overflow at 320px",
    );
    assert.deepEqual(errors, []);
    console.log("PASS: chart ratios and age bands, theme default and persistence, disclosures, scenarios, sharing, download, units, explorer, responsive layout, no page errors.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
