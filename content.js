(function () {
  const STORAGE_KEY = "ytdcEnabled";
  const DISABLED_RULES_KEY = "ytdcDisabledRules";
  const STYLE_ID = "ytdc-generated-style";

  function scopePrefix(scope) {
    switch (scope) {
      case "watch":
        return "body.ytdc-enabled.ytdc-watch-mode";
      case "feed":
        return "body.ytdc-enabled.ytdc-feed-mode";
      case "search":
        return "body.ytdc-enabled.ytdc-search-mode";
      default:
        return "body.ytdc-enabled";
    }
  }

  // Turns rules.js's declarative list into plain CSS. Each rule becomes one
  // "selector, selector, selector { display: none !important }" block, so a
  // rule whose selectors have all gone stale just contributes a rule that
  // matches nothing — never a script error. A rule's "scope" can be a single
  // scope name or an array of them (e.g. a rule that applies on both the
  // feed and search results), in which case every scope's prefix is
  // combined with every selector.
  function buildCSS(rules) {
    return rules
      .map((rule) => {
        const scopes = Array.isArray(rule.scope) ? rule.scope : [rule.scope];
        const prefixes = scopes.map(scopePrefix);
        const combined = prefixes
          .flatMap((prefix) => rule.selectors.map((selector) => `${prefix} ${selector}`))
          .join(",\n");
        return `/* ${rule.label} */\n${combined} {\n  display: none !important;\n}`;
      })
      .join("\n\n");
  }

  // Rebuilt (not just injected once) because which rules are active can
  // change at runtime via the popup's per-feature toggles.
  function renderGeneratedStyles(disabledIds) {
    try {
      const allRules = typeof YTDC_RULES !== "undefined" ? YTDC_RULES : [];
      const activeRules = allRules.filter((rule) => !disabledIds.has(rule.id));
      let style = document.getElementById(STYLE_ID);
      if (!style) {
        style = document.createElement("style");
        style.id = STYLE_ID;
        (document.head || document.documentElement).appendChild(style);
      }
      style.textContent = buildCSS(activeRules);
    } catch (err) {
      console.debug("[ytdc] failed to render generated styles", err);
    }
  }

  // A handful of static layout fixes in styles.css only make sense when the
  // rule they patch around is actually hiding something (e.g. the
  // thumbnail-gutter reset only belongs once thumbnails are actually
  // hidden). Those fixes are gated in styles.css on "not(.ytdc-off-<id>)",
  // so every rule's disabled state is reflected as a body class regardless
  // of whether that particular rule has a layout fix depending on it.
  function applyDisabledRuleClasses(disabledIds) {
    const allRules = typeof YTDC_RULES !== "undefined" ? YTDC_RULES : [];
    for (const rule of allRules) {
      document.body.classList.toggle(`ytdc-off-${rule.id}`, disabledIds.has(rule.id));
    }
  }

  function isFeedPage() {
    const p = location.pathname;
    return p === "/" || p === "/feed/subscriptions";
  }

  function isWatchPage() {
    return location.pathname === "/watch";
  }

  function isSearchPage() {
    return location.pathname === "/results";
  }

  function applyModeClasses() {
    document.body.classList.toggle("ytdc-feed-mode", isFeedPage());
    document.body.classList.toggle("ytdc-watch-mode", isWatchPage());
    document.body.classList.toggle("ytdc-search-mode", isSearchPage());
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
    applyModeClasses();

    chrome.storage.local.get([STORAGE_KEY, DISABLED_RULES_KEY], (result) => {
      applyEnabledClass(result[STORAGE_KEY] !== false);
      const disabledIds = new Set(result[DISABLED_RULES_KEY] || []);
      applyDisabledRuleClasses(disabledIds);
      renderGeneratedStyles(disabledIds);
    });

    window.addEventListener("scroll", onFeedScroll, { passive: true });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (STORAGE_KEY in changes) {
      applyEnabledClass(changes[STORAGE_KEY].newValue !== false);
    }
    if (DISABLED_RULES_KEY in changes) {
      const disabledIds = new Set(changes[DISABLED_RULES_KEY].newValue || []);
      applyDisabledRuleClasses(disabledIds);
      renderGeneratedStyles(disabledIds);
    }
  });

  document.addEventListener("yt-navigate-finish", applyModeClasses);

  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
