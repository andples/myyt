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

  // YouTube's feed loads more videos via its own IntersectionObserver on a
  // sentinel element near the bottom of the loaded list, firing a network
  // request for the next batch. That request's latency is what causes the
  // brief empty-shell gap while scrolling — it's not something a passive
  // content script can eliminate without reverse-engineering YouTube's
  // private continuation API, which would be fragile and out of scope here.
  //
  // This is a best-effort nudge, not a fix: on fast scrolling, some
  // scroll-position-driven logic on the page can be debounced/throttled and
  // only act on the *trailing* edge of a burst of scroll events. Replaying
  // a scroll event shortly after the real one settles makes sure any such
  // trailing-edge handler gets a chance to run with the latest position,
  // which can shave a little off that gap. It's a harmless no-op if
  // YouTube doesn't need it — it doesn't move the page or fetch anything
  // itself, so it can't make anything worse if it does nothing useful.
  let scrollNudgeTimer = null;
  function scheduleScrollNudge() {
    if (scrollNudgeTimer) return;
    scrollNudgeTimer = setTimeout(() => {
      scrollNudgeTimer = null;
      try {
        window.dispatchEvent(new Event("scroll"));
      } catch (err) {
        console.debug("[ytdc] scroll nudge skipped", err);
      }
    }, 120);
  }

  function onFeedScroll() {
    if (!isFeedPage()) return;
    scheduleScrollNudge();
  }

  function init() {
    injectGeneratedStyles();
    applyModeClasses();

    chrome.storage.local.get([STORAGE_KEY], (result) => {
      applyEnabledClass(result[STORAGE_KEY] !== false);
    });

    window.addEventListener("scroll", onFeedScroll, { passive: true });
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
