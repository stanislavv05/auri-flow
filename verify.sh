#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p shots
for source in src/*.js; do node --check "$source"; done
node src/build.cjs
bash native/build.sh
mkdir -p native/.build
bash testing/eventkit.sh
bash native/build.sh --check
bash testing/relaunch.sh
bash testing/motion-check.sh
zsh testing/quality.sh | python3 -c 'import json,sys
data=[json.loads(line) for line in sys.stdin if line.strip()]
assert len(data)==2
for item in data:
 print(item)
 assert not item["failed"] and not item["errors"]'
swiftc -swift-version 6 testing/snapshot.swift -o testing/screens
ART=2 testing/screens 0,0,1340,826 0,1,1340,826 0,2,1340,826
FLOW_LANG=ru ART=2 testing/screens 1,0,1060,668 2,1,1060,668 2,2,1060,668
cmp Flow.html "Auri Flow.app/Contents/Resources/Flow.html"
codesign --verify --deep --strict "Auri Flow.app"
