# myyt

A Chrome and Firefox extension that hides YouTube's recommendations, Shorts and other distractions.

- Hides recommendation shelves, Shorts, promo banners, thumbnails, view counts and comments
- 24 rules, each with its own toggle in the popup, and a master switch
- Catch-all rules that hide anything on the feed or in search that isn't a plain video
- Optional redirect from the home feed to Subscriptions
- Shows which rules matched nothing on the current page, for when YouTube changes its layout
- Settings sync between your browsers through your Chrome or Firefox account

It shows up in the browser as YouTube Declutter.

## Install

### Chrome

1. Open `chrome://extensions` and turn on Developer mode.
2. Click Load unpacked and choose this folder.

### Firefox

1. Run `./build-firefox.sh`, which packs the extension into `dist/youtube-declutter.xpi`.
2. Open `about:debugging#/runtime/this-firefox`, click Load Temporary Add-on and choose that file.

Firefox removes temporary add-ons when it closes. A permanent install needs the extension signed
through [addons.mozilla.org](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/),
with your own id in place of `browser_specific_settings.gecko.id` in `manifest.firefox.json`.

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

The popup entry and the CSS are made from it. Optional fields:

| Field | Use |
|---|---|
| `defaultOff: true` | Off until the user turns it on |
| `generic: true` | A catch-all rule, listed last in the popup |
| `subsumedBy: ["rule-id"]` | Notes in the popup that a catch-all already covers it |
| `js: true` | Written by hand in `content.js` instead of as selectors |
| `note: "..."` | An extra line under the toggle |

Layout fixes for a rule go in `styles.css`, behind `:not(.ytdc-off-<id>)`.

## Tests

`npm test` checks the rule list and the generated CSS. It needs Node.
