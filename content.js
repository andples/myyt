(function () {
  const STORAGE_KEY = "ytdcEnabled";
  const DISABLED_RULES_KEY = "ytdcDisabledRules";
  const ENABLED_RULES_KEY = "ytdcEnabledRules";
  const STYLE_ID = "ytdc-generated-style";

  // Settings live in storage.sync so they follow the user between machines;
  // there is nothing device-specific about which rules are on. storage.sync
  // needs no permission beyond the "storage" one already declared.
  const store = chrome.storage.sync;

  let disabledIds = new Set();
  let enabledIds = new Set();

  function allRules() {
    return typeof YTDC_RULES !== "undefined" ? YTDC_RULES : [];
  }

  function isEnabled(ruleId) {
    const rule = allRules().find((r) => r.id === ruleId);
    if (!rule) return false;
    return ytdcIsRuleEnabled(rule, disabledIds, enabledIds);
  }

  function activeRules() {
    return allRules().filter((rule) => ytdcIsRuleEnabled(rule, disabledIds, enabledIds));
  }

  // Rebuilt (not just injected once) because which rules are active can
  // change at runtime via the popup's per-feature toggles.
  function renderGeneratedStyles() {
    try {
      let style = document.getElementById(STYLE_ID);
      if (!style) {
        style = document.createElement("style");
        style.id = STYLE_ID;
        (document.head || document.documentElement).appendChild(style);
      }
      style.textContent = ytdcBuildCSS(activeRules());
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
  function applyDisabledRuleClasses() {
    for (const rule of allRules()) {
      const on = ytdcIsRuleEnabled(rule, disabledIds, enabledIds);
      document.body.classList.toggle(`ytdc-off-${rule.id}`, !on);
      document.body.classList.toggle(`ytdc-on-${rule.id}`, on);
    }
  }

  function isHomePage() {
    return location.pathname === "/";
  }

  function isFeedPage() {
    const p = location.pathname;
    return p === "/" || p === YTDC_SUBSCRIPTIONS_PATH;
  }

  function isWatchPage() {
    return location.pathname === "/watch";
  }

  function isSearchPage() {
    return location.pathname === "/results";
  }

  function scopesForCurrentPage() {
    const scopes = ["global"];
    if (isFeedPage()) scopes.push("feed");
    if (isWatchPage()) scopes.push("watch");
    if (isSearchPage()) scopes.push("search");
    return scopes;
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

  // ---------------------------------------------------------------------
  // "home-redirect-subscriptions" (see rules.js) — the one rule needing JS.
  // ---------------------------------------------------------------------

  // location.replace rather than assign so the home feed doesn't sit in
  // history as a page the back button returns to (which would bounce
  // straight back here and trap the user).
  function redirectHomeIfEnabled() {
    if (!isHomePage()) return;
    // The master toggle wins: turning the extension off must give back a
    // plain YouTube, redirect included.
    if (!document.documentElement.classList.contains("ytdc-enabled")) return;
    if (!isEnabled("home-redirect-subscriptions")) return;
    location.replace(YTDC_SUBSCRIPTIONS_PATH);
  }

  // ---------------------------------------------------------------------
  // Staleness check.
  //
  // Every rule here targets YouTube's internal component names, which get
  // renamed without notice. A stale selector matches nothing and fails
  // silently by design — safe, but invisible, so a rule can quietly stop
  // working for months. This counts what each active rule actually matches
  // on the current page and reports the ones matching nothing at all, which
  // the popup surfaces. Only rules whose scope covers the current page are
  // considered: a watch-page rule matching nothing on the feed is correct,
  // not stale.
  // ---------------------------------------------------------------------
  function stalenessReport() {
    const scopes = scopesForCurrentPage();
    const checked = [];
    const stale = [];

    for (const rule of activeRules()) {
      if (rule.js || !rule.selectors || !rule.selectors.length) continue;
      const ruleScopes = Array.isArray(rule.scope) ? rule.scope : [rule.scope];
      if (!ruleScopes.some((scope) => scopes.includes(scope))) continue;

      let matches = 0;
      for (const selector of rule.selectors) {
        try {
          matches += document.querySelectorAll(selector).length;
        } catch (err) {
          // An invalid selector (e.g. ":has()" on an old browser) is itself
          // a defect worth surfacing, so treat it as matching nothing.
          console.debug("[ytdc] bad selector", selector, err);
        }
      }
      checked.push(rule.id);
      if (matches === 0) stale.push({ id: rule.id, label: rule.label });
    }

    return { page: location.pathname, checkedCount: checked.length, stale };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.type === "ytdc-staleness") {
      sendResponse(stalenessReport());
    }
    return false;
  });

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

  function applyAll() {
    applyDisabledRuleClasses();
    renderGeneratedStyles();
    redirectHomeIfEnabled();
  }

  const KEYS = [STORAGE_KEY, DISABLED_RULES_KEY, ENABLED_RULES_KEY];

  // Settings used to live in storage.local. Without this, upgrading would
  // silently reset every toggle back to defaults. Copies the old values over
  // once, only when sync holds nothing yet, then leaves the local copy alone
  // (harmless, and a downgrade still finds it).
  function loadSettings(done) {
    store.get(KEYS, (synced) => {
      const hasSynced = KEYS.some((key) => key in synced);
      if (hasSynced) return done(synced);

      chrome.storage.local.get(KEYS, (local) => {
        if (!KEYS.some((key) => key in local)) return done(synced);
        store.set(local, () => done(local));
      });
    });
  }

  function init() {
    applyModeClasses();

    loadSettings((result) => {
      applyEnabledClass(result[STORAGE_KEY] !== false);
      disabledIds = new Set(result[DISABLED_RULES_KEY] || []);
      enabledIds = new Set(result[ENABLED_RULES_KEY] || []);
      applyAll();
    });

    window.addEventListener("scroll", onFeedScroll, { passive: true });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    if (STORAGE_KEY in changes) {
      applyEnabledClass(changes[STORAGE_KEY].newValue !== false);
    }
    if (DISABLED_RULES_KEY in changes || ENABLED_RULES_KEY in changes) {
      if (DISABLED_RULES_KEY in changes) {
        disabledIds = new Set(changes[DISABLED_RULES_KEY].newValue || []);
      }
      if (ENABLED_RULES_KEY in changes) {
        enabledIds = new Set(changes[ENABLED_RULES_KEY].newValue || []);
      }
      applyAll();
    }
  });

  document.addEventListener("yt-navigate-finish", () => {
    applyModeClasses();
    redirectHomeIfEnabled();
  });

  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
