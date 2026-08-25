const test = require("node:test");
const assert = require("node:assert");

const { YTDC_RULES, ytdcIsRuleEnabled, ytdcBuildCSS } = require("../rules.js");

// These tests deliberately do NOT try to verify that selectors still match
// real YouTube markup — nothing offline can know that, and it's what the
// popup's staleness check is for. What they do cover is the shape of the
// rule list itself: malformed entries that would silently do nothing, or
// break CSS generation, at runtime.

test("rule ids are unique", () => {
  const seen = new Set();
  for (const rule of YTDC_RULES) {
    assert.ok(!seen.has(rule.id), `duplicate rule id: ${rule.id}`);
    seen.add(rule.id);
  }
});

test("every rule has an id, a label, and a scope", () => {
  for (const rule of YTDC_RULES) {
    assert.ok(rule.id, "rule is missing an id");
    assert.ok(rule.label, `rule ${rule.id} is missing a label`);
    assert.ok(rule.scope, `rule ${rule.id} is missing a scope`);
  }
});

test("scopes are ones the CSS generator understands", () => {
  const valid = new Set(["global", "feed", "watch", "search"]);
  for (const rule of YTDC_RULES) {
    const scopes = Array.isArray(rule.scope) ? rule.scope : [rule.scope];
    for (const scope of scopes) {
      assert.ok(valid.has(scope), `rule ${rule.id} has unknown scope: ${scope}`);
    }
  }
});

test("a rule is either CSS-driven or js, never both or neither", () => {
  for (const rule of YTDC_RULES) {
    const hasSelectors = Array.isArray(rule.selectors) && rule.selectors.length > 0;
    if (rule.js) {
      assert.ok(!hasSelectors, `js rule ${rule.id} should not carry selectors`);
    } else {
      assert.ok(hasSelectors, `rule ${rule.id} has no selectors and is not marked js`);
    }
  }
});

test("subsumedBy points at rules that exist and aren't the rule itself", () => {
  const ids = new Set(YTDC_RULES.map((r) => r.id));
  for (const rule of YTDC_RULES) {
    if (!rule.subsumedBy) continue;
    for (const id of rule.subsumedBy) {
      assert.ok(ids.has(id), `rule ${rule.id} is subsumedBy unknown rule: ${id}`);
      assert.notStrictEqual(id, rule.id, `rule ${rule.id} is subsumedBy itself`);
    }
  }
});

test("ytdcIsRuleEnabled inverts storage for opt-in rules", () => {
  const optOut = { id: "a" };
  const optIn = { id: "b", defaultOff: true };
  const empty = new Set();

  // Default state: opt-out rules are on, opt-in rules are off.
  assert.strictEqual(ytdcIsRuleEnabled(optOut, empty, empty), true);
  assert.strictEqual(ytdcIsRuleEnabled(optIn, empty, empty), false);

  // Listed: opt-out rules go off, opt-in rules come on.
  assert.strictEqual(ytdcIsRuleEnabled(optOut, new Set(["a"]), empty), false);
  assert.strictEqual(ytdcIsRuleEnabled(optIn, empty, new Set(["b"])), true);
});

test("buildCSS skips js rules and scopes every selector", () => {
  const css = ytdcBuildCSS([
    { id: "x", label: "X", scope: "feed", selectors: [".a", ".b"] },
    { id: "y", label: "Y", scope: "global", js: true },
  ]);

  assert.match(css, /body\.ytdc-enabled\.ytdc-feed-mode \.a/);
  assert.match(css, /body\.ytdc-enabled\.ytdc-feed-mode \.b/);
  assert.doesNotMatch(css, /Y/);
});

test("buildCSS combines every scope with every selector for multi-scope rules", () => {
  const css = ytdcBuildCSS([
    { id: "x", label: "X", scope: ["feed", "search"], selectors: [".a"] },
  ]);

  assert.match(css, /body\.ytdc-enabled\.ytdc-feed-mode \.a/);
  assert.match(css, /body\.ytdc-enabled\.ytdc-search-mode \.a/);
});

test("generated CSS is balanced and every block hides something", () => {
  const css = ytdcBuildCSS(YTDC_RULES);
  const opens = (css.match(/{/g) || []).length;
  const closes = (css.match(/}/g) || []).length;

  assert.strictEqual(opens, closes, "unbalanced braces in generated CSS");
  assert.strictEqual(
    opens,
    (css.match(/display: none !important;/g) || []).length,
    "a generated block is missing its display:none"
  );
});

test("no selector is left empty or whitespace-only", () => {
  for (const rule of YTDC_RULES) {
    for (const selector of rule.selectors || []) {
      assert.ok(selector.trim(), `rule ${rule.id} has an empty selector`);
    }
  }
});
