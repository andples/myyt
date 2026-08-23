(function () {
  const STORAGE_KEY = "ytdcEnabled";
  const DISABLED_RULES_KEY = "ytdcDisabledRules";

  const masterToggle = document.getElementById("master-toggle");
  const ruleList = document.getElementById("rule-list");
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
  function subsumedNote(rule, disabledIds) {
    if (!rule.subsumedBy || !rule.subsumedBy.length) return null;
    const activeSubsumers = rule.subsumedBy
      .map((id) => rulesById.get(id))
      .filter((r) => r && !disabledIds.has(r.id));
    if (!activeSubsumers.length) return null;
    const names = activeSubsumers.map((r) => `"${r.label}"`).join(" / ");
    return `No visible effect while ${names} is on — that catch-all already hides this by shape.`;
  }

  function render(disabledIds) {
    ruleList.textContent = "";
    ruleList.classList.toggle("disabled", !masterToggle.checked);

    const groups = new Map();
    for (const rule of rules) {
      const key = groupKey(rule);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(rule);
    }

    for (const key of GROUP_ORDER) {
      const groupRules = groups.get(key);
      if (!groupRules || !groupRules.length) continue;

      const title = document.createElement("div");
      title.className = "group-title";
      title.textContent = GROUP_LABELS[key];
      ruleList.appendChild(title);

      for (const rule of groupRules) {
        ruleList.appendChild(renderRuleRow(rule, disabledIds));
      }
    }
  }

  function renderRuleRow(rule, disabledIds) {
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
    input.checked = !disabledIds.has(rule.id);
    input.addEventListener("change", () => {
      const next = new Set(disabledIds);
      if (input.checked) {
        next.delete(rule.id);
      } else {
        next.add(rule.id);
      }
      chrome.storage.local.set({ [DISABLED_RULES_KEY]: Array.from(next) });
    });
    const slider = document.createElement("span");
    slider.className = "slider";
    switchWrap.appendChild(input);
    switchWrap.appendChild(slider);

    top.appendChild(label);
    top.appendChild(switchWrap);
    row.appendChild(top);

    const note = subsumedNote(rule, disabledIds);
    if (note) {
      const noteEl = document.createElement("div");
      noteEl.className = "rule-note";
      noteEl.textContent = note;
      row.appendChild(noteEl);
    }

    return row;
  }

  chrome.storage.local.get([STORAGE_KEY, DISABLED_RULES_KEY], (result) => {
    masterToggle.checked = result[STORAGE_KEY] !== false;
    const disabledIds = new Set(result[DISABLED_RULES_KEY] || []);
    render(disabledIds);
  });

  masterToggle.addEventListener("change", () => {
    chrome.storage.local.set({ [STORAGE_KEY]: masterToggle.checked });
    ruleList.classList.toggle("disabled", !masterToggle.checked);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (STORAGE_KEY in changes) {
      masterToggle.checked = changes[STORAGE_KEY].newValue !== false;
      ruleList.classList.toggle("disabled", !masterToggle.checked);
    }
    if (DISABLED_RULES_KEY in changes) {
      const disabledIds = new Set(changes[DISABLED_RULES_KEY].newValue || []);
      render(disabledIds);
    }
  });
})();
