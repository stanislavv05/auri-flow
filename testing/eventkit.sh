#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p native/.build
testdir=$(mktemp -d "native/.build/unit-XXXXXXXX")
cat native/Reminders.swift testing/eventkit/test > "$testdir/main.swift"
export TZ=Europe/Warsaw
xcrun swiftc -swift-version 6 "$testdir/main.swift" -o "$testdir/dates"
"$testdir/dates"
{ cat testing/eventkit/mock; grep -v '^import EventKit' native/Reminders.swift; cat testing/eventkit/mocktest; } > "$testdir/Mock.swift"
xcrun swiftc -swift-version 6 -parse-as-library "$testdir/Mock.swift" -o "$testdir/mock"
"$testdir/mock"
