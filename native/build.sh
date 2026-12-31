#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
build=native/.build
mkdir -p "$build"
policy="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'"
compiler=(xcrun swiftc -swift-version 6 -target arm64-apple-macos14.0 -warnings-as-errors)
case "$#" in
  1)
    if [[ "$1" != --check ]]; then echo "bash native/build.sh [--check]" >&2; exit 2; fi
    build=$(mktemp -d "$build/check-XXXXXXXX")
    app="$build/Flow Check.app"
    html="$build/check.html"
    echo "<!doctype html><meta charset=utf-8><meta http-equiv=\"Content-Security-Policy\" content=\"$policy\"><title>Offline self-test</title><script>window.startup = window.webkit.messageHandlers.flow.postMessage({op:'snapshot'});</script>" > "$html"
    sources=(-D FLOW_CHECK native/CheckReminders.swift)
    ;;
  0)
    app="./Auri Flow.app"
    html=./Flow.html
    if [[ ! -s "$html" ]]; then
      echo "Нужен готовый Flow.html в корне. Для отдельной проверки выполни bash native/build.sh --check." >&2
      exit 1
    fi
    sources=(-O native/Reminders.swift)
    ;;
  *) echo "bash native/build.sh [--check]" >&2; exit 2 ;;
esac
if ! LC_ALL=C grep -Fq "<meta http-equiv=\"Content-Security-Policy\" content=\"$policy\">" "$html"; then
    echo "Проверь локальную политику Content-Security-Policy в $html" >&2
    exit 1
fi

plutil -lint native/Info.plist native/{en,ru}.lproj/InfoPlist.strings
"${compiler[@]}" native/main.swift native/Bridge.swift native/Storage.swift "${sources[@]}" -o "$build/Flow"
mkdir -p "$build/Flow.iconset"
xcrun swift native/icon.swift "$build/Flow.iconset"
iconutil -c icns "$build/Flow.iconset" -o "$build/Flow.icns"

contents="$app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources"
install -m 755 "$build/Flow" "$contents/MacOS/Auri Flow"
install -m 644 native/Info.plist "$contents/Info.plist"
for lang in en ru; do
  mkdir -p "$contents/Resources/$lang.lproj"
  install -m 644 "native/$lang.lproj/InfoPlist.strings" "$contents/Resources/$lang.lproj/InfoPlist.strings"
done
install -m 644 "$build/Flow.icns" "$contents/Resources/Flow.icns"
install -m 644 "$html" "$contents/Resources/Flow.html"
if [[ $# -eq 1 ]]; then
  plutil -replace CFBundleIdentifier -string io.github.stanislavv05.auriflow.fixture "$contents/Info.plist"
  plutil -replace CFBundleName -string FlowCheck "$contents/Info.plist"
fi
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict --verbose=2 "$app"
cmp "$html" "$contents/Resources/Flow.html"

if [[ $# -eq 1 ]]; then
  "${compiler[@]}" -D FLOW_CHECK native/Storage.swift native/CheckStorage.swift -o "$build/test-storage"
  "$build/test-storage" "$build/recovery"
  "$contents/MacOS/Auri Flow"
  python3 - "$build/fixture-data/status.json" <<'PY'
import os, json, stat, sys
assert stat.S_IMODE(os.stat(sys.argv[1]).st_mode) == 0o600
with open(sys.argv[1]) as f: assert json.load(f)=={'status':'authorized','tasks':1,'lists':1}
with open(os.path.join(os.path.dirname(sys.argv[1]),'state.json')) as f: assert json.load(f)=={'onClose':True}
print('Diagnostics & save-on-close OK')
PY
fi
echo "Готово: $app"
