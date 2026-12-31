#!/bin/zsh
set -eu
cd "$(dirname "$0")/.."
swiftc -swift-version 6 testing/quality.swift -o testing/quality
testing/quality 1340 826
testing/quality 1060 680
