#!/usr/bin/env bash
# Sign the extension as an unlisted AMO add-on, reading the API key straight
# from KeePassXC. Prompts once for the master password; prints no secrets.
# Entry: UserName = JWT issuer, Password = JWT secret.
set -uo pipefail
cd "$(dirname "$0")"

DB="${KEEPASSXC_DB:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/Passwords/PasswordsGeneric.kdbx}"
CLI="$(command -v keepassxc-cli || echo /Applications/KeePassXC.app/Contents/MacOS/keepassxc-cli)"
ENTRY="${AMO_ENTRY:-Dev/amo-api-key}"

echo "Reading $ENTRY from KeePassXC…" >&2
if ! creds="$("$CLI" show -s -a UserName -a Password "$DB" "$ENTRY")"; then
  echo "Could not read $ENTRY (wrong password, evicted file → run kpfetch, or entry missing)." >&2
  exit 1
fi
# Trim whitespace/CR: copying from the AMO page tends to drag along a trailing space or newline.
trim() { tr -d ' \t\r\n'; }
WEB_EXT_API_KEY="$(sed -n 1p <<<"$creds" | trim)"
WEB_EXT_API_SECRET="$(sed -n 2p <<<"$creds" | trim)"
echo "issuer: $WEB_EXT_API_KEY, secret: ${#WEB_EXT_API_SECRET} chars" >&2
unset creds
if [ -z "$WEB_EXT_API_KEY" ] || [ -z "$WEB_EXT_API_SECRET" ]; then
  echo "$ENTRY needs UserName (issuer) and Password (secret) set." >&2
  exit 1
fi
export WEB_EXT_API_KEY WEB_EXT_API_SECRET

version="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json | head -1)"
echo "Signing version $version (unlisted)…" >&2
npx -y web-ext@8 sign --channel=unlisted \
  --source-dir . --artifacts-dir web-ext-artifacts
  # ignored files: see web-ext-config.mjs
status=$?
unset WEB_EXT_API_KEY WEB_EXT_API_SECRET
[ $status -eq 0 ] && ls -1 web-ext-artifacts/*"$version"*.xpi 2>/dev/null
exit $status
