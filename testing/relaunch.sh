#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
DST=$(mktemp -d "native/.build/launch-XXXXXXXX")
export DST
EX="$DST/Auri Flow Regression.app/Contents"
mkdir -p "$EX/Resources" "$EX/MacOS"
cp native/Info.plist "$EX/Info.plist"
plutil -replace CFBundleIdentifier -string io.github.stanislavv05.auriflow.regression "$EX/Info.plist"
cp Flow.html "$EX/Resources/Flow.html"
python3 - <<'PY'
import os
from pathlib import Path
src=Path('native/main.swift').read_text()
i=src.index('let check = """')
j=src.index('webView.callAsyncJavaScript(check,',i)
src=src[:i]+'let check = try! String(contentsOfFile:"testing/relaunch.js",encoding:.utf8)\n        '+src[j:]
Path(os.environ['DST'],'main.swift').write_text(src)
PY
xcrun swiftc -swift-version 6 -D FLOW_CHECK -warnings-as-errors "$DST/main.swift" native/Bridge.swift native/Storage.swift native/CheckReminders.swift -o "$EX/MacOS/Auri Flow"
codesign --force --sign - --timestamp=none "$DST/Auri Flow Regression.app"
"$EX/MacOS/Auri Flow"
"$EX/MacOS/Auri Flow"
python3 - <<'PY'
import os,json,stat
from pathlib import Path
d=Path(os.environ['DST'],'fixture-data')
for name in ['state.json','previous.json','status.json']:
 assert stat.S_IMODE((d/name).stat().st_mode)==0o600
state=json.loads((d/'state.json').read_text())
assert state['motif']==1 and state['lang']=='ru' and len(state['local'])==2
assert 'Never write me' not in (d/'state.json').read_text()
print("PASS: cold launch, relaunch, state and privacy")
PY
