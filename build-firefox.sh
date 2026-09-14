#!/usr/bin/env bash
# Packs the Firefox variant into dist/youtube-declutter.xpi for permanent
# install via about:addons -> Install Add-on From File (requires
# xpinstall.signatures.required=false, or a signed build for release).
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

cp content.js rules.js styles.css popup.html popup.js "$BUILD_DIR"/
cp -r icons "$BUILD_DIR"/
cp manifest.firefox.json "$BUILD_DIR"/manifest.json

mkdir -p dist
rm -f dist/youtube-declutter.xpi
(cd "$BUILD_DIR" && zip -r -X -q "$OLDPWD/dist/youtube-declutter.xpi" .)

echo "Built dist/youtube-declutter.xpi"
