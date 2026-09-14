# YouTube Declutter

A Chrome extension that strips YouTube's feed, search results, and watch page
down to reduce algorithmic pull. It hides the machinery built to keep you
scrolling — recommendation shelves, Shorts, promo banners, thumbnails, view
counts — and leaves the videos.

Everything is a toggle. There are 24 rules, all on by default except the
opt-in ones, plus a master switch.

## Install

Unpacked, from source:

### Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this directory.
3. Open YouTube. Click the extension icon for the settings popup.

### Firefox

The extension source is shared between browsers; only the manifest differs
(`manifest.firefox.json` instead of `manifest.json`), so it needs a
`manifest.json` in place to load.

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `manifest.firefox.json` in this
   directory.
3. Open YouTube. Click the extension icon for the settings popup.

Temporary add-ons are removed when Firefox closes — reload them each session.
For a permanent install, [sign the extension through
AMO](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
using `manifest.firefox.json`, after replacing the placeholder
`browser_specific_settings.gecko.id` with your own.

There's no build step — the files ship as they are.

## What it hides

Rules are grouped in the popup by where they apply:

| Group | Examples |
| --- | --- |
| **Global** | Left sidebar, Shorts (nav entry, shelves, and the `/shorts` player), survey popups |
| **Feed & search results** | Thumbnails, channel avatars, view counts, playlists and Mixes, hover-autoplay previews, LIVE badges, the `⋯` menu |
| **Feed** | Category chip bar, "Explore more topics", Premium/membership promo shelves, full-width promo banners, loading-skeleton ghosts |
| **Watch page** | Related-videos sidebar, comments, the "Ask" AI panel, endscreen suggestion overlay, Super Thanks button |
| **Catch-all filters** | Anything on the feed or search results that isn't a plain video entry |

Search the settings list to find a specific toggle.

### Opt-in rules

Most rules remove clutter, so they're on out of the box. Rules that remove
real content are off until you turn them on:

- **Open Subscriptions instead of the home feed** — redirects `youtube.com`
  to `/feed/subscriptions`, so the algorithmic home grid never loads. Every
  other rule still applies there.

## How it works

`rules.js` is the single source of truth: a list of features, each with a
human-readable label and a set of candidate CSS selectors. `content.js`
compiles the enabled ones into a single stylesheet and injects it, scoped to
the current page type via body classes (`ytdc-feed-mode`, `ytdc-watch-mode`,
`ytdc-search-mode`).

Selectors are listed with fallbacks on purpose. YouTube renames its internal
component names without notice, and a CSS selector that matches nothing is
simply ignored by the browser — no errors, nothing to catch. So adding a
selector is always safe, and a stale one just means that line quietly stops
doing anything.

### The catch-all

Named rules are whack-a-mole: someone has to notice each new promo shelf,
inspect it, and add it. YouTube ships them faster than that loop can keep up.

So two rules work structurally instead. On the feed, every *actual video* is
a `ytd-rich-item-renderer` sitting directly in the grid's `#contents` and
linking to a real `/watch` URL. Anything else at that level — banners, chip
shelves, ads, surveys, whatever ships next — is wrapped in something else, and
gets hidden by shape rather than by name. `search-non-standard-entries` does
the same for search results.

These run *alongside* the named rules, not instead of them, so each category
still gets its own label in the popup. When a catch-all already covers a named
rule, the named rule carries a `subsumedBy` field and the popup notes that
re-enabling it won't visibly bring anything back on its own.

### Staleness check

The failure mode of a selector-based extension is silence: YouTube renames a
component, one rule stops working, and nothing tells you.

So the popup asks the content script what each active rule actually matched on
the page in front of you, and reports the ones matching nothing — "3 of 18
rules matched nothing here", with the rule names in the tooltip. Only rules
whose scope covers the current page are counted; a watch-page rule matching
nothing on the feed is correct, not broken.

## Adding a rule

Append an entry to `YTDC_RULES` in `rules.js`:

```js
{
  id: "some-new-shelf",
  label: "The thing you'll see in the popup",
  scope: "feed",              // "global" | "feed" | "watch" | "search", or an array
  selectors: ["ytd-some-new-shelf-renderer"],
}
```

That's the whole change — the popup entry, the generated CSS, and the body
classes all follow from it. Optional fields:

- `generic: true` — a structural catch-all rather than one named offender;
  the popup groups these last.
- `subsumedBy: ["other-rule-id"]` — informational; the popup explains that a
  catch-all already covers this one.
- `defaultOff: true` — opt-in. Stored as an id in `ytdcEnabledRules` (listed
  = on) rather than `ytdcDisabledRules` (listed = off).
- `js: true` — can't be expressed as CSS; carries no selectors and is
  implemented by hand in `content.js`, keyed off the rule id. Use sparingly.
- `note: "…"` — an extra line under the toggle in the popup.

When a rule needs a layout fix (e.g. closing the gutter left by a hidden
thumbnail), put it in `styles.css` gated on `:not(.ytdc-off-<id>)` so it only
applies while that rule is actually hiding something.

### Verifying a selector

Don't guess at YouTube's markup — inspect it. Open the element in DevTools,
copy the outer HTML, and write the selector against what's actually there.
Prefer semantic anchors over positional ones: `span[role="text"]:not([aria-label])`
survives a row being reordered; `:nth-of-type(2)` does not.

## Settings storage

Settings live in `chrome.storage.sync`, so they follow you between machines:

- `ytdcEnabled` — the master toggle.
- `ytdcDisabledRules` — ids of default-on rules you've turned **off**.
- `ytdcEnabledRules` — ids of `defaultOff` rules you've turned **on**.

Settings previously lived in `storage.local`; `content.js` migrates them once
on first run.

## Tests

```
npm test
```

Covers the shape of the rule list — unique ids, valid scopes, `subsumedBy`
pointing at real rules, the js-xor-selectors invariant, the opt-in storage
inversion, and that generated CSS is well-formed.

The tests deliberately don't check selectors against real YouTube markup —
nothing offline can know that. The staleness check is what catches it.

## Files

| File | Role |
| --- | --- |
| `rules.js` | The rule list, plus CSS generation and the enabled/disabled logic |
| `content.js` | Injects generated styles, applies page-type classes, runs `js` rules, answers staleness queries |
| `styles.css` | Static layout fixes that patch around what the rules hide |
| `popup.html` / `popup.js` | Settings UI — master toggle, per-rule switches, search, staleness line |
| `manifest.json` | MV3 manifest |
