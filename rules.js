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
    id: "chips-bar",
    label: "Category filter chips row on the feed",
    scope: "feed",
    selectors: ["ytd-feed-filter-chip-bar-renderer", "#chips-wrapper"],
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
    label: "Video thumbnail images on the feed",
    scope: "feed",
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
    id: "shorts",
    label: "YouTube Shorts (shelves, nav entry, tiles, watch page)",
    scope: "global",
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
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = { YTDC_RULES };
}
