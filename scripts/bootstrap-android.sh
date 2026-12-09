#!/usr/bin/env bash
#
# Android SDK + emulator bootstrap for the QA technical test.
#
# Installs a self-contained SDK under $HOME/Android/Sdk so no sudo is
# required and the system-wide (broken) ANDROID_HOME is left untouched.
#
# Usage:  bash scripts/bootstrap-android.sh
#
set -euo pipefail

SDK_ROOT="${ANDROID_SDK_ROOT_OVERRIDE:-$HOME/Android/Sdk}"
CMDLINE_VERSION="17093898"
CMDLINE_URL="https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_VERSION}_latest.zip"
API_LEVEL="31"
BUILD_TOOLS_VERSION="31.0.0"
SYSTEM_IMAGE="system-images;android-${API_LEVEL};google_apis;x86_64"
AVD_NAME="qa_android_31"
DEVICE_PROFILE="pixel_5"

log() { printf '\n[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

log "SDK root: $SDK_ROOT"
mkdir -p "$SDK_ROOT/cmdline-tools"

# ---------------------------------------------------------------- cmdline-tools
if [ ! -x "$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" ]; then
  log "Downloading Android command-line tools ($CMDLINE_VERSION)..."
  tmp_dir="$(mktemp -d)"
  curl -fsSL "$CMDLINE_URL" -o "$tmp_dir/cmdline-tools.zip"
  unzip -q "$tmp_dir/cmdline-tools.zip" -d "$tmp_dir"
  rm -rf "$SDK_ROOT/cmdline-tools/latest"
  mv "$tmp_dir/cmdline-tools" "$SDK_ROOT/cmdline-tools/latest"
  rm -rf "$tmp_dir"
else
  log "Command-line tools already present, skipping download."
fi

export ANDROID_HOME="$SDK_ROOT"
export ANDROID_SDK_ROOT="$SDK_ROOT"
export PATH="$SDK_ROOT/cmdline-tools/latest/bin:$SDK_ROOT/platform-tools:$SDK_ROOT/emulator:$PATH"

SDKMANAGER="$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"
AVDMANAGER="$SDK_ROOT/cmdline-tools/latest/bin/avdmanager"

# --------------------------------------------------------------------- licenses
log "Accepting SDK licenses..."
yes | "$SDKMANAGER" --licenses > /dev/null 2>&1 || true

# ---------------------------------------------------------------------- packages
log "Installing platform-tools, emulator, platform, build-tools and system image..."
# build-tools is required: Appium uses `aapt2` from it to read the APK manifest.
"$SDKMANAGER" --install \
  "platform-tools" \
  "emulator" \
  "platforms;android-${API_LEVEL}" \
  "build-tools;${BUILD_TOOLS_VERSION}" \
  "$SYSTEM_IMAGE"

# --------------------------------------------------------------------------- avd
if "$AVDMANAGER" list avd 2>/dev/null | grep -q "Name: ${AVD_NAME}"; then
  log "AVD '${AVD_NAME}' already exists, skipping creation."
else
  log "Creating AVD '${AVD_NAME}'..."
  echo "no" | "$AVDMANAGER" create avd \
    --name "$AVD_NAME" \
    --package "$SYSTEM_IMAGE" \
    --device "$DEVICE_PROFILE" \
    --force
fi

# Keep the emulator inside this machine's memory budget.
CONFIG_INI="$HOME/.android/avd/${AVD_NAME}.avd/config.ini"
if [ -f "$CONFIG_INI" ]; then
  log "Tuning AVD memory settings..."
  sed -i '/^hw.ramSize=/d; /^vm.heapSize=/d; /^hw.keyboard=/d' "$CONFIG_INI"
  {
    echo "hw.ramSize=2048"
    echo "vm.heapSize=256"
    echo "hw.keyboard=yes"
  } >> "$CONFIG_INI"
fi

log "Done. SDK installed at: $SDK_ROOT"
log "AVD: $AVD_NAME"
log "Start it with: $SDK_ROOT/emulator/emulator -avd $AVD_NAME -no-snapshot -no-boot-anim"
