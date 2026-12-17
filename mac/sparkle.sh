#!/bin/sh
# Fetch the binary distribution (framework + release tools). Never install globally.
set -eu
root=$(CDPATH='' cd -P "$(dirname "$0")/.." && pwd)
version=2.11.0
sha=34940e60a4f8a0b1c3bcbb8a6ecc15a0708b55d0b667e9a3bfc732df354bb89e
cache="$root/artifacts/vendor"
mkdir -p "$cache"
archive="$cache/Sparkle-$version.tar.xz"
verify() { printf '%s  %s\n' "$sha" "$1" | shasum -a 256 -c - >/dev/null; }
if [ ! -f "$archive" ]; then
  download=$(mktemp "$cache/.sparkle.XXXXXXXX")
  trap 'rm -f "$download"' EXIT
  curl --fail --silent --show-error --location --proto '=https' --retry 3 --max-time 150 \
    "https://github.com/sparkle-project/Sparkle/releases/download/$version/Sparkle-$version.tar.xz" -o "$download"
  verify "$download"
  mv "$download" "$archive"
fi
verify "$archive"
test "$#" = 1 && test -d "$1" || { echo 'Specify an empty extraction directory.' >&2; exit 1; }
tar -xJf "$archive" -C "$1"
