#!/usr/bin/env bash
#
# Downloads the My Demo App APK from the official SauceLabs releases.
# The APK is git-ignored on purpose: binaries do not belong in a test repo.
#
set -euo pipefail

APP_VERSION="2.3.0-27"
APP_TAG="2.3.0"
REPO="saucelabs/my-demo-app-android"
FILE="mda-${APP_VERSION}.apk"
URL="https://github.com/${REPO}/releases/download/${APP_TAG}/${FILE}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APPS_DIR="$(dirname "$SCRIPT_DIR")/apps"
TARGET="${APPS_DIR}/${FILE}"

mkdir -p "$APPS_DIR"

if [ -f "$TARGET" ]; then
  echo "Already present: $TARGET"
  exit 0
fi

echo "Downloading ${FILE} from ${REPO} ..."
curl -fL --retry 3 --retry-delay 2 -o "$TARGET" "$URL"
echo "Saved to $TARGET"
