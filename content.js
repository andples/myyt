(function () {
  const STORAGE_KEY = "ytdcEnabled";
  const STYLE_ID = "ytdc-generated-style";

  function scopePrefix(scope) {
    switch (scope) {
      case "watch":
        return "body.ytdc-enabled.ytdc-watch-mode";
      case "feed":
        return "body.ytdc-enabled.ytdc-feed-mode";
      default:
        return "body.ytdc-enabled";
    }
  }

  // Turns rules.js's declarative list into plain CSS. Each rule becomes one
  // "selector, selector, selector { display: none !important }" block, so a
  // rule whose selectors have all gone stale just contributes a rule that
  // matches nothing — never a script error.
  function buildCSS(rules) {
    return rules
      .map((rule) => {
        const prefix = scopePrefix(rule.scope);
        const combined = rule.selectors
          .map((selector) => `${prefix} ${selector}`)
          .join(",\n");
        return `/* ${rule.label} */\n${combined} {\n  display: none !important;\n}`;
      })
      .join("\n\n");
  }

  function injectGeneratedStyles() {
    if (document.getElementById(STYLE_ID)) return;
    try {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = buildCSS(typeof YTDC_RULES !== "undefined" ? YTDC_RULES : []);
      (document.head || document.documentElement).appendChild(style);
    } catch (err) {
      console.debug("[ytdc] failed to inject generated styles", err);
    }
  }

  function isFeedPage() {
    const p = location.pathname;
    return p === "/" || p === "/feed/subscriptions";
  }

  function isWatchPage() {
    return location.pathname === "/watch";
  }

  function applyModeClasses() {
    document.body.classList.toggle("ytdc-feed-mode", isFeedPage());
    document.body.classList.toggle("ytdc-watch-mode", isWatchPage());
  }

  function applyEnabledClass(enabled) {
    document.body.classList.toggle("ytdc-enabled", enabled);
    document.documentElement.classList.toggle("ytdc-enabled", enabled);
  }

  function init() {
    injectGeneratedStyles();
    applyModeClasses();

    chrome.storage.local.get([STORAGE_KEY], (result) => {
      applyEnabledClass(result[STORAGE_KEY] !== false);
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && STORAGE_KEY in changes) {
      applyEnabledClass(changes[STORAGE_KEY].newValue !== false);
    }
  });

  document.addEventListener("yt-navigate-finish", applyModeClasses);

  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
