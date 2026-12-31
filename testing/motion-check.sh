#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
swiftc -swift-version 6 testing/motion-check.swift -o testing/motion-check
testing/motion-check 1340 826
testing/motion-check 1060 668 --reduce
testing/motion-check 1340 826 --settings
testing/motion-check 1060 668 --reduce --settings
