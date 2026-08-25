(function () {
  const STORAGE_KEY = "ytdcEnabled";
  const DISABLED_RULES_KEY = "ytdcDisabledRules";
  const ENABLED_RULES_KEY = "ytdcEnabledRules";

  // Mirrors content.js: settings live in storage.sync so they follow the
  // user between machines.
  const store = chrome.storage.sync;

  const masterToggle = document.getElementById("master-toggle");
  const ruleList = document.getElementById("rule-list");
  const searchInput = document.getElementById("rule-search");
  const statusEl = document.getElementById("rule-status");
  let query = "";
  let currentDisabledIds = new Set();
  let currentEnabledIds = new Set();
  const rules = typeof YTDC_RULES !== "undefined" ? YTDC_RULES : [];
  const rulesById = new Map(rules.map((rule) => [rule.id, rule]));

  const GROUP_ORDER = ["global", "feedsearch", "feed", "search", "watch", "catchall"];
  const GROUP_LABELS = {
    global: "Global",
    feedsearch: "Feed & search results",
    feed: "Feed",
    search: "Search results",
    watch: "Watch page",
    catchall: "Catch-all filters",
  };

  function groupKey(rule) {
    if (rule.generic) return "catchall";
    const scopes = Array.isArray(rule.scope) ? rule.scope : [rule.scope];
    const hasFeed = scopes.includes("feed");
    const hasSearch = scopes.includes("search");
    if (hasFeed && hasSearch) return "feedsearch";
    if (hasFeed) return "feed";
    if (hasSearch) return "search";
    if (scopes.includes("watch")) return "watch";
    return "global";
  }

  // Note shown under a toggle whose effect is masked by a currently-enabled
  // catch-all rule (see rules.js's "subsumedBy" doc comment) — the toggle
  // still reflects the user's stored preference, but re-enabling it won't
  // visibly bring anything back until the catch-all(s) named here are also
  // turned off.
  function isOn(rule) {
    return ytdcIsRuleEnabled(rule, currentDisabledIds, currentEnabledIds);
  }

  function subsumedNote(rule) {
    if (!rule.subsumedBy || !rule.subsumedBy.length) return null;
    const activeSubsumers = rule.subsumedBy
      .map((id) => rulesById.get(id))
      .filter((r) => r && isOn(r));
    if (!activeSubsumers.length) return null;
    const names = activeSubsumers.map((r) => `"${r.label}"`).join(" / ");
    return `No visible effect while ${names} is on — that catch-all already hides this by shape.`;
  }

  function matchesQuery(rule, key) {
    if (!query) return true;
    const haystack = `${rule.label} ${rule.note || ""} ${GROUP_LABELS[key]}`.toLowerCase();
    return haystack.includes(query);
  }

  function render() {
    ruleList.textContent = "";
    ruleList.classList.toggle("disabled", !masterToggle.checked);

    const groups = new Map();
    for (const rule of rules) {
      const key = groupKey(rule);
      if (!matchesQuery(rule, key)) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(rule);
    }

    if (!groups.size) {
      const empty = document.createElement("div");
      empty.className = "no-results";
      empty.textContent = "No matching settings";
      ruleList.appendChild(empty);
      return;
    }

    for (const key of GROUP_ORDER) {
      const groupRules = groups.get(key);
      if (!groupRules || !groupRules.length) continue;

      const title = document.createElement("div");
      title.className = "group-title";
      title.textContent = GROUP_LABELS[key];
      ruleList.appendChild(title);

      for (const rule of groupRules) {
        ruleList.appendChild(renderRuleRow(rule));
      }
    }
  }

  function renderRuleRow(rule) {
    const row = document.createElement("div");
    row.className = "rule-row";

    const top = document.createElement("div");
    top.className = "row";

    const label = document.createElement("label");
    label.setAttribute("for", `rule-${rule.id}`);
    label.textContent = rule.label;

    const switchWrap = document.createElement("label");
    switchWrap.className = "switch";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = `rule-${rule.id}`;
    input.checked = isOn(rule);
    input.addEventListener("change", () => {
      // Opt-in rules track the ids that are ON; everything else tracks the
      // ids that are OFF, so the same checkbox writes to a different key
      // with inverted membership depending on the rule.
      const optIn = !!rule.defaultOff;
      const key = optIn ? ENABLED_RULES_KEY : DISABLED_RULES_KEY;
      const next = new Set(optIn ? currentEnabledIds : currentDisabledIds);
      if (input.checked === optIn) {
        next.add(rule.id);
      } else {
        next.delete(rule.id);
      }
      store.set({ [key]: Array.from(next) });
    });
    const slider = document.createElement("span");
    slider.className = "slider";
    switchWrap.appendChild(input);
    switchWrap.appendChild(slider);

    top.appendChild(label);
    top.appendChild(switchWrap);
    row.appendChild(top);

    for (const note of [rule.note, subsumedNote(rule)]) {
      if (!note) continue;
      const noteEl = document.createElement("div");
      noteEl.className = "rule-note";
      noteEl.textContent = note;
      row.appendChild(noteEl);
    }

    return row;
  }

  store.get([STORAGE_KEY, DISABLED_RULES_KEY, ENABLED_RULES_KEY], (result) => {
    masterToggle.checked = result[STORAGE_KEY] !== false;
    currentDisabledIds = new Set(result[DISABLED_RULES_KEY] || []);
    currentEnabledIds = new Set(result[ENABLED_RULES_KEY] || []);
    render();
  });

  searchInput.addEventListener("input", () => {
    query = searchInput.value.trim().toLowerCase();
    render();
  });

  // Asks the content script what each active rule actually matched on the
  // page in front of the user. Rules matching nothing are almost always
  // YouTube having renamed a component out from under a selector — the
  // failure mode this whole architecture is otherwise silent about.
  function loadStaleness() {
    if (!statusEl) return;
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) return;

      chrome.tabs.sendMessage(tab.id, { type: "ytdc-staleness" }, (report) => {
        // No content script on this tab (not YouTube, or the page predates
        // the extension being reloaded) — say nothing rather than alarm.
        if (chrome.runtime.lastError || !report) return;

        if (!report.stale.length) {
          statusEl.textContent = `${report.checkedCount} rules active and matching on this page.`;
          statusEl.classList.remove("warn");
          return;
        }

        const names = report.stale.map((r) => r.label).join("\n• ");
        statusEl.textContent =
          `${report.stale.length} of ${report.checkedCount} rules matched nothing here — ` +
          `YouTube may have renamed something.`;
        statusEl.title = `Matched nothing:\n• ${names}`;
        statusEl.classList.add("warn");
      });
    });
  }

  loadStaleness();

  masterToggle.addEventListener("change", () => {
    store.set({ [STORAGE_KEY]: masterToggle.checked });
    ruleList.classList.toggle("disabled", !masterToggle.checked);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    if (STORAGE_KEY in changes) {
      masterToggle.checked = changes[STORAGE_KEY].newValue !== false;
      ruleList.classList.toggle("disabled", !masterToggle.checked);
    }
    if (DISABLED_RULES_KEY in changes || ENABLED_RULES_KEY in changes) {
      if (DISABLED_RULES_KEY in changes) {
        currentDisabledIds = new Set(changes[DISABLED_RULES_KEY].newValue || []);
      }
      if (ENABLED_RULES_KEY in changes) {
        currentEnabledIds = new Set(changes[ENABLED_RULES_KEY].newValue || []);
      }
      render();
    }
  });
})();
