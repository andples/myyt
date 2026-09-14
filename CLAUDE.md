# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Manifest V3 extension ("YouTube Declutter") that hides YouTube's
algorithmic surfaces — recommendation shelves, Shorts, thumbnails, view
counts, comments. No build step: the source files in this directory are the
extension. Load via `chrome://extensions` → Developer mode → Load unpacked.

Ships two manifests sharing one source tree: `manifest.json` (Chrome) and
`manifest.firefox.json` (Firefox — adds `browser_specific_settings`). All
`.js`/`.css` sources are identical across both; nothing here uses `browser.*`
or a polyfill because Firefox's WebExtensions implementation aliases the
callback-style `chrome.*` APIs this codebase already uses (`storage`, `tabs`,
`runtime`) — no branching needed. If a future change needs an API Firefox
doesn't alias this way, revisit that assumption rather than assuming
`chrome.*` still works untested.

**Keep Chrome and Firefox in sync.** `rules.js`, `content.js`, `popup.js`,
`popup.html`, and `styles.css` are shared verbatim between both manifests —
there is no per-browser branch anywhere in them. A selector fix, a new rule,
or a bug fix therefore always applies to both browsers at once; never patch
one manifest's behavior by forking a shared source file. Only
`manifest.json` / `manifest.firefox.json` are allowed to diverge, and only
for genuinely browser-specific manifest keys (e.g.
`browser_specific_settings`). After changing shared source, rebuild the
Firefox package with `./build-firefox.sh` and reload the unpacked Chrome
extension so both are verified against the same change before committing.

## Commands

```bash
npm test                       # all tests
node --test test/rules.test.js # a single file
```

Note `node --test test/` (a bare directory) fails on Node 26 — always pass a
file or a glob.

There is no linter, bundler, or transpiler. After editing, reload the
extension in `chrome://extensions` and hard-reload the YouTube tab.

## Architecture

`rules.js` is the single source of truth. Everything else derives from it: the
popup's checkbox list, the injected CSS, and the body classes. Adding an entry
to `YTDC_RULES` is normally the entire change for a new feature.

A rule is `{ id, label, scope, selectors }` plus optional
`generic` / `subsumedBy` / `defaultOff` / `js` / `note`. `rules.js` also owns
`ytdcBuildCSS`, `ytdcScopePrefix`, and `ytdcIsRuleEnabled`, and is loaded
three ways — as a content script alongside `content.js` (shared file scope, so
top-level `const`/`function` are just visible to it), as a `<script>` in
`popup.html`, and via `module.exports` in tests.

`content.js` runs at `document_start`. It stamps page-type classes on `<body>`
(`ytdc-enabled`, `ytdc-feed-mode`, `ytdc-watch-mode`, `ytdc-search-mode`) plus
`ytdc-off-<id>` / `ytdc-on-<id>` per rule, compiles the enabled rules into one
injected `<style>`, hand-implements the `js` rules, and answers the popup's
staleness query over `chrome.runtime.onMessage`.

`styles.css` is static and always injected. It holds *layout* fixes that patch
around what the rules hide (e.g. closing the gutter left by a removed
thumbnail), each gated on `:not(.ytdc-off-<id>)` so turning a rule back on
restores YouTube's own layout.

### Two things that are easy to get wrong

**Opt-in rules invert storage.** Default-on rules are stored by *absence*:
their ids appear in `ytdcDisabledRules` only when turned off. `defaultOff`
rules are the reverse — ids in `ytdcEnabledRules` mean on. Always go through
`ytdcIsRuleEnabled(rule, disabledIds, enabledIds)` rather than testing set
membership directly. The three sync keys are `ytdcEnabled` (master),
`ytdcDisabledRules`, `ytdcEnabledRules`; `content.js` migrates them once from
the old `storage.local` location.

**Stale selectors fail silently.** A CSS selector matching nothing is ignored
by the browser — no error. So listing several fallback selectors per rule is
free and intended, and the tests deliberately do *not* validate selectors
against real markup (nothing offline can). The runtime staleness check is what
covers that: the popup asks the content script what each in-scope rule matched
on the current page and shows "N of M rules matched nothing here".

### Catch-all rules

`feed-non-standard-entries` and `search-non-standard-entries` (`generic: true`)
hide by *shape* rather than by component name: on the feed, a real video is a
`ytd-rich-item-renderer` directly in the grid's `#contents` linking to
`/watch`; anything else at that level is clutter. This survives YouTube
shipping new shelf types. They run alongside the named rules, which keep their
own popup labels; a named rule a catch-all already covers carries `subsumedBy`
so the popup can say so.

## Working on selectors

Do not guess at YouTube's markup. Ask the user to inspect the element in
DevTools and paste the outer HTML, then write the selector against what's
actually there. Prefer semantic anchors over positional ones —
`span[role="text"]:not([aria-label])` survives a row reorder, `:nth-of-type(2)`
does not.

Prefer CSS over `js: true`. The one `js` rule
(`home-redirect-subscriptions`) exists because a redirect can't be expressed
as a selector. An earlier attempt to filter the home feed by scraping the
subscription sidebar was removed: it misread the sidebar and couldn't classify
multi-creator collab videos at all (their lockups carry no channel `<a href>`).
Redirecting to the page YouTube already builds correctly beat re-deriving it.
