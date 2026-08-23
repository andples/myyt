/**
 * Single source of truth for what YouTube Declutter hides.
 *
 * Each entry is a "feature": a human-readable label plus a list of
 * candidate CSS selectors for it. Selectors are intentionally listed with
 * fallbacks because YouTube renames its internal component/class names
 * without notice. CSS selectors that don't match anything are simply
 * ignored by the browser — no errors, nothing to catch — so adding a
 * selector here is always safe, and a selector going stale just means
 * that one line quietly stops doing anything until it's updated.
 *
 * scope:
 *   "global" - applies everywhere the extension is enabled
 *   "feed"   - only on the home feed / subscriptions feed
 *   "watch"  - only on a video watch page
 *   "search" - only on the search results page
 *   Can also be an array of the above (e.g. ["feed", "search"]) when a rule
 *   applies to more than one but not all page types.
 *
 * generic (optional, default false):
 *   Marks a rule as a structural catch-all (matches by shape, e.g. "not a
 *   plain video card", rather than by naming a specific component) instead
 *   of a targeted fix for one named offender. The popup UI groups these
 *   separately/last, since "id" and "label" here describe a category of
 *   interloper rather than one specific known one.
 *
 * subsumedBy (optional):
 *   Array of rule ids of *other* rules whose selectors already structurally
 *   cover this one (typically a "generic" catch-all). When one of those is
 *   enabled, toggling this rule back on has no visible effect, because the
 *   catch-all hides the same element by shape rather than by name. The
 *   popup surfaces this as a note next to the toggle instead of leaving it
 *   silently inert. This is informational only — it does not change what
 *   CSS gets generated.
 */
const YTDC_RULES = [
  {
    id: "guide-sidebar",
    label: "Left sidebar (guide + subscriptions list)",
    scope: "global",
    selectors: [
      "ytd-mini-guide-renderer",
      "tp-yt-app-drawer#guide",
      "#guide",
      "ytd-guide-renderer",
    ],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-19):
    // #frosted-glass is a decorative blur backdrop behind the masthead,
    // sized/positioned assuming the chips bar above it is present. Hiding
    // the chips bar without also hiding frosted-glass makes it overlap the
    // first row of feed items, so the two are merged into a single toggle
    // rather than exposed separately — there's no useful state where you'd
    // want exactly one of them hidden.
    id: "chips-bar",
    label: "Category filter chips row on the feed",
    scope: "feed",
    selectors: ["ytd-feed-filter-chip-bar-renderer", "#chips-wrapper", "#frosted-glass"],
  },
  {
    id: "related-videos",
    label: "Related videos sidebar",
    scope: "watch",
    selectors: ["#secondary", "#related"],
  },
  {
    id: "comments",
    label: "Comments section",
    scope: "watch",
    selectors: [
      "#comments",
      "ytd-comments#comments",
      "ytd-comments-header-renderer",
    ],
  },
  {
    id: "ask-ai",
    label: "'Ask' AI panel and its entry point button",
    scope: "watch",
    selectors: [
      "ytd-ask-panel-renderer",
      "ytd-conversation-bar-renderer",
      "#ask-button",
      "[aria-label='Ask']",
      "[aria-label^='Ask ' i]",
    ],
  },
  {
    id: "endscreen-overlay",
    label: "In-player endscreen suggestion overlay",
    scope: "watch",
    selectors: [".ytp-ce-element", ".ytp-endscreen-content"],
  },
  {
    id: "thanks-button",
    label: "'Thanks' (Super Thanks) button",
    scope: "watch",
    selectors: [
      "[aria-label='Thanks']",
      "[aria-label^='Thanks ' i]",
      "ytd-super-thanks-button-renderer",
    ],
  },
  {
    id: "feed-thumbnails",
    label: "Video thumbnail images on the feed and search results",
    scope: ["feed", "search"],
    selectors: [
      "ytd-thumbnail",
      "yt-thumbnail-view-model",
      "#thumbnail",
      "a#thumbnail",
      "#thumbnail img",
      "ytd-thumbnail img",
      "yt-image#thumbnail",
      "yt-image.ytd-thumbnail",
      "ytd-playlist-thumbnail",
      "ytd-rich-grid-media #thumbnail",
      "ytd-video-renderer #thumbnail",
    ],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-19):
    // a playlist/Mix/radio feed item is a normal ytd-rich-item-renderer
    // whose thumbnail link carries a "list=" query param (radio mixes
    // additionally have "start_radio=1" and a "Now playing" badge). Feed
    // should render only single videos, so anything with "list=" in its
    // link is a playlist and gets hidden, plus the dedicated
    // playlist/radio renderer components for older markup.
    id: "feed-playlists",
    label: "Playlists, Mixes, and radio entries on the feed and search results",
    scope: ["feed", "search"],
    selectors: [
      "ytd-rich-item-renderer:has(a[href*='&list='])",
      "ytd-video-renderer:has(a[href*='&list='])",
      "ytd-playlist-renderer",
      "ytd-radio-renderer",
      "ytd-compact-playlist-renderer",
      "ytd-compact-radio-renderer",
    ],
  },
  {
    id: "shorts",
    label: "YouTube Shorts (shelves, nav entry, tiles, watch page)",
    scope: "global",
    // The sidebar nav entry and the /shorts player page are only hidden by
    // this rule. But a Shorts tile sitting in the feed/search results grid
    // has no "/watch" link, so it also matches the generic catch-alls below
    // by shape — turning this rule off does not bring those grid tiles back
    // while a catch-all is on.
    subsumedBy: ["feed-non-standard-entries", "search-non-standard-entries"],
    selectors: [
      "ytd-reel-shelf-renderer",
      "ytd-rich-shelf-renderer[is-shorts]",
      "ytd-reel-item-renderer",
      "ytd-shorts",
      "ytd-guide-entry-renderer a[href^='/shorts']",
      "ytd-mini-guide-entry-renderer a[href^='/shorts']",
      "a[title='Shorts']",
      "[aria-label='Shorts']",
      "ytd-video-renderer:has(a[href^='/shorts'])",
      "ytd-rich-item-renderer:has(a[href^='/shorts'])",
    ],
  },
  {
    id: "touch-feedback-ripples",
    label: "Invisible ripple/touch-feedback overlay shapes left behind by hidden buttons",
    scope: "global",
    selectors: ["yt-touch-feedback-shape"],
  },
  {
    id: "feed-hover-preview",
    label: "Autoplay hover-preview 'shell' that pops up over a feed/search item while scrolling/hovering",
    scope: ["feed", "search"],
    selectors: [
      "ytd-video-preview",
      "#preview",
      "#mouseover-overlay",
      "ytd-moving-thumbnail-renderer",
    ],
  },
  {
    id: "feed-live-badges",
    label: "'LIVE' badges on feed and search result items",
    scope: ["feed", "search"],
    selectors: [
      "ytd-thumbnail-overlay-time-status-renderer[overlay-style='LIVE']",
      ".badge-style-type-live-now",
    ],
  },
  {
    // Two generations of YouTube's feed markup are covered here: the older
    // ytd-video-meta-block/ytd-channel-name structure, and the newer
    // yt-lockup-metadata-view-model / ytLockupViewModel* structure
    // (confirmed against user-supplied DOM 2026-08-19).
    id: "feed-icons",
    label: "Channel avatar, verified checkmark, and other icons in feed/search item metadata (text stays)",
    scope: ["feed", "search"],
    selectors: [
      "ytd-rich-item-renderer #avatar-link",
      "ytd-rich-item-renderer ytd-channel-name yt-icon",
      "ytd-rich-item-renderer badge-shape",
      "ytd-video-renderer #avatar-link",
      "ytd-video-renderer ytd-channel-name yt-icon",
      "ytd-video-renderer badge-shape",
      ".ytLockupMetadataViewModelAvatar",
      "yt-decorated-avatar-view-model",
    ],
  },
  {
    // Fixed: the old-markup view-count <span> is not actually the first
    // *child* of #metadata-line (a hidden badge/separator precede it), so
    // ":first-child" never matched. ":first-of-type" matches the first
    // span.inline-metadata-item specifically, skipping those non-span
    // siblings, which is what actually selects "25K views" and not
    // "8 hours ago".
    // New-markup case (confirmed against user-supplied DOM 2026-08-19):
    // views/time live in the *second* .ytContentMetadataViewModelMetadataRow
    // (the first row is just the channel name), and there the view-count
    // span genuinely is that row's first child.
    id: "feed-view-count",
    label: "View count text on feed/search items (upload time is kept, see styles.css for folding it onto the channel-name line)",
    scope: ["feed", "search"],
    selectors: [
      "#metadata-line span.inline-metadata-item:first-of-type",
      "ytd-video-meta-block #metadata-line span.inline-metadata-item:first-of-type",
      ".ytContentMetadataViewModelMetadataRow:nth-of-type(2) span:first-child",
    ],
  },
  {
    // TODO: this is a blanket hide for now. Should become a toggleable
    // per-feature setting (like the overall on/off toggle in popup.js) once
    // the popup UI grows beyond a single switch, since some users may want
    // quick access to "not interested" / "don't recommend" from this menu.
    id: "feed-item-menu-button",
    label: "'...' / 'More actions' overflow menu button on feed/search items",
    scope: ["feed", "search"],
    selectors: [
      "ytd-rich-item-renderer ytd-menu-renderer",
      "ytd-video-renderer ytd-menu-renderer",
      "button[aria-label='Action menu']",
      ".ytLockupMetadataViewModelMenuButton",
      "button[aria-label='More actions']",
    ],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-19):
    // the "Explore more topics" shelf is a ytd-chips-shelf-with-video-shelf-renderer.
    // Older guesses kept as fallbacks in case YouTube also renders this via
    // one of those older shelf components elsewhere.
    id: "explore-topics-shelf",
    label: "'Explore more topics' chip shelf on the feed",
    scope: "feed",
    // Wrapped in a ytd-rich-section-renderer, which the feed catch-all
    // already hides by shape.
    subsumedBy: ["feed-non-standard-entries"],
    selectors: [
      "ytd-chips-shelf-with-video-shelf-renderer",
      "ytd-horizontal-card-list-renderer",
      "ytd-rich-section-renderer:has(ytd-horizontal-card-list-renderer)",
    ],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied): the
    // "What did you think of this video?" rating survey.
    id: "inline-survey-popup",
    label: "'What did you think of this video?' rating survey popup",
    scope: "global",
    selectors: ["ytd-inline-survey-renderer"],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-19):
    // ytd-brand-video-shelf-renderer is reused for multiple promos, e.g.
    // "Listen in the background with YouTube Premium" and "Get more from
    // memberships".
    id: "premium-promo-shelf",
    label: "YouTube Premium/memberships promo shelf on the feed",
    scope: "feed",
    // Wrapped in a ytd-rich-section-renderer, which the feed catch-all
    // already hides by shape.
    subsumedBy: ["feed-non-standard-entries"],
    selectors: ["ytd-brand-video-shelf-renderer"],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-23):
    // large "statement banner" promo (e.g. "Enjoy a month of Premium Lite
    // – on us") rendered as a full-width ytd-rich-section-renderer at the
    // top of the feed. Also caught generically by "feed-non-standard-entries"
    // below; kept as its own named rule so it shows up under its own label
    // rather than the generic one.
    id: "statement-banner-promo",
    label: "Full-width promo banner on the feed (e.g. Premium Lite offer)",
    scope: "feed",
    // Also caught generically by the feed catch-all (see its own comment) —
    // kept as a named rule only so it shows its own label in the popup.
    subsumedBy: ["feed-non-standard-entries"],
    selectors: [
      "ytd-statement-banner-renderer",
      "ytd-rich-section-renderer:has(ytd-statement-banner-renderer)",
    ],
  },
  {
    // THE CATCH-ALL / SAFETY NET.
    //
    // Every rule above this one targets one specific kind of interloper
    // (a promo shelf, a survey popup, a loading skeleton, ...) that someone
    // had to notice, inspect, and add by hand. YouTube adds new shelf/promo
    // component types faster than that whack-a-mole loop can keep up, and
    // each one slips through until it's individually caught.
    //
    // The home/subscriptions feed grid (ytd-rich-grid-renderer) has a
    // reliable shape: every *actual video* on the feed is rendered as
    // "ytd-rich-item-renderer" directly inside the grid's "#contents"
    // container, and that item's card links to a real "/watch" URL.
    // Everything else that YouTube injects at that same top level —
    // full-bleed banners, "explore topics" chip shelves, brand/membership
    // promo shelves, in-feed ads, surveys, continuation skeletons that
    // failed to clean themselves up, and whatever YouTube ships next — is
    // wrapped in something other than a plain video-carrying
    // ytd-rich-item-renderer.
    //
    // So instead of only hiding known offenders by name, this rule hides
    // *anything* sitting at that top level that does NOT look like a
    // regular video entry:
    //   - any "ytd-rich-section-renderer" (YouTube's generic wrapper for
    //     shelves/banners/interstitials of all kinds — never a single video)
    //   - any "ytd-rich-item-renderer" whose card has no "/watch" link at all
    //     (an ad slot, a promo tile, or a shelf misrendered as an item)
    // "ytd-continuation-item-renderer" (the infinite-scroll loading
    // trigger) is explicitly excluded so pagination keeps working.
    //
    // This is intentionally broad and is meant to run ALONGSIDE the named
    // rules above, not replace them: named rules stay so each one gets its
    // own human-readable label (useful for a future popup UI that lists
    // what's being blocked and lets someone re-enable a specific category);
    // this rule is the fallback for whatever hasn't been named yet.
    id: "feed-non-standard-entries",
    label: "Catch-all: anything on the feed that isn't a plain video entry (safety net for new/unrecognized promos, shelves, and ads)",
    generic: true,
    scope: "feed",
    selectors: [
      "ytd-rich-grid-renderer #contents.ytd-rich-grid-renderer > ytd-rich-section-renderer",
      "ytd-rich-grid-renderer #contents.ytd-rich-grid-renderer > ytd-rich-item-renderer:not(:has(a[href^='/watch']))",
    ],
  },
  {
    // Search-results counterpart to "feed-non-standard-entries" above, same
    // rationale: every *actual video* result is a plain "ytd-video-renderer"
    // sitting directly inside a "ytd-item-section-renderer"'s "#contents".
    // Ads (ytd-promoted-sparkles-web-renderer, ytd-promoted-video-renderer,
    // ytd-in-feed-ad-layout-renderer, ...), shelves ("People also search
    // for", related searches, shorts shelves), channel results, and any
    // other non-video result type YouTube injects are all wrapped in
    // something other than a plain ytd-video-renderer, so hiding anything
    // else at that level keeps the results list to actual videos only.
    id: "search-non-standard-entries",
    label: "Catch-all: anything on search results that isn't a plain video entry (ads, shelves, channel/playlist results, etc.)",
    generic: true,
    scope: "search",
    selectors: [
      "ytd-item-section-renderer #contents.ytd-item-section-renderer > *:not(ytd-video-renderer):not(ytd-continuation-item-renderer)",
    ],
  },
  {
    // Confirmed against actual YouTube markup (user-supplied 2026-08-19):
    // ytd-ghost-grid-renderer is YouTube's own loading-skeleton grid,
    // rendered while new rows of feed items are still loading in. It's
    // supposed to disappear once real content replaces it, but it was
    // observed lingering/overlapping with loaded items while scrolling
    // (visible as gray placeholder bars over real video titles) — a
    // jarring "ghost thumbnail" flicker. Hiding it outright is safe: it
    // carries no real content, just placeholder shapes.
    id: "ghost-grid-skeleton",
    label: "Loading-skeleton placeholder grid that can linger over real feed items while scrolling",
    scope: "feed",
    selectors: ["ytd-ghost-grid-renderer"],
  },
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = { YTDC_RULES };
}
