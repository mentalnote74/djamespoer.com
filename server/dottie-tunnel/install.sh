#!/bin/sh
# Run from the reviewed checkout. Installation deliberately leaves the service off.
set -eu
umask 022
cd "$(dirname "$0")"
test "$(id -u)" = 0
test -d /run/systemd/system
/usr/bin/node -e 'if (+process.versions.node.split(".")[0] < 22) process.exit(1)'
if systemctl is-active --quiet dottie-tunnel.service; then
  echo "Stop the service before replacing binaries." >&2
  exit 1
fi
case "$(uname -m)" in
  x86_64) arch=amd64; hash=efec9415c4a565f569d93cb535782428bf53d0ec9566afbb80a352e8525c192f ;;
  aarch64) arch=arm64; hash=eb2613d8d6dbcfdb6ed1babf9e7cedb031a4294e9ebddeead74b59621a06787a ;;
  *) exit 1 ;;
esac
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
curl --proto '=https' --proto-redir '=https' -fsSL "https://github.com/openai/tunnel-client/releases/download/v0.0.23/tunnel-client-v0.0.23-linux-$arch.zip" -o "$stage/client.zip"
printf '%s  %s\n' "$hash" "$stage/client.zip" | sha256sum -c -
unzip -q "$stage/client.zip" tunnel-client LICENSE NOTICE -d "$stage"
root=/opt/dottie
install -d -m 0755 "$root/server/dottie-tunnel" "$root/server/thingamajob"
install -d -m 0700 /etc/dottie
install -m 0755 "$stage/tunnel-client" "$root/"
install -m 0644 "$stage/LICENSE" "$stage/NOTICE" package.json package-lock.json "$root/"
install -m 0644 start.mjs credentials.mjs "$root/server/dottie-tunnel/"
install -m 0644 ../thingamajob/dottie-*.mjs "$root/server/thingamajob/"
(cd "$root" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
install -m 0644 dottie-tunnel.service /etc/systemd/system/
systemctl daemon-reload
