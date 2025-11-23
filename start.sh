#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "Running lightweight checks..."
for test in tests/test_ap0*.sh; do
  if [ -x "$test" ]; then
    echo "- $test"
    "$test"
  fi
done

echo "Launching visualizer..."
python3 main.py
