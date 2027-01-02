#!/bin/sh
set -eu
cd "$(dirname "$0")"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/server/dottie-tunnel" "$stage/server/thingamajob"
cp package*.json "$stage/"
cp ./*.mjs "$stage/server/dottie-tunnel/"
cp ../thingamajob/dottie-*.mjs "$stage/server/thingamajob/"
(cd "$stage" && npm ci --ignore-scripts --no-audit --no-fund &&
  node --test server/dottie-tunnel/stdio.test.mjs server/thingamajob/dottie-health-mcp.test.mjs server/thingamajob/dottie-actions.test.mjs)
