# Artifact Invite Groups

A tiny Firefox extension that keeps groups of email addresses and adds a whole
group to a claude.ai artifact's share dialog in one click, including the role
(Editor / Commenter / Viewer). It never presses **Send invite** for you.

Not affiliated with Anthropic.

## Install

Download `artifact-invite-groups.xpi` from the
[latest release](https://github.com/sanderlegit/artifact-invite-groups/releases/latest)
and open it in Firefox (or drag it onto a Firefox window).

## Use

1. Click the toolbar icon (or ✎ in the share dialog) and add groups, one per line:
   ```
   team: alice@example.com, bob@example.com
   family [commenter]: mom@example.com, dad@example.com
   ```
   Role defaults to `editor`; override with `[viewer]`, `[commenter]`, `[editor]`
   or `[keep]` (leave whatever the dialog has). Save refuses invalid lines and
   tells you which. ⌘S saves.
2. Open an artifact's share dialog. Pick a group, click **Add group**, review,
   then press **Send invite** yourself.

Groups are stored in `storage.sync`, so they follow your Firefox account.

## Groups from Nix / enterprise policy

Groups can also come from Firefox policy (`3rdparty.Extensions.<id>.groupsText`),
which the extension reads through `storage.managed`. They show as read-only;
a personal group with the same name wins. See [`nix/firefox-policy.nix`](nix/firefox-policy.nix),
which also installs the extension from the latest release. Wiring it into a machine is still open; see [`docs/nix.md`](docs/nix.md).

## When claude.ai changes the dialog

The extension finds the dialog by role and labels rather than class names, but it
will break eventually. Open the share dialog, press **Alt+Shift+I**, and the dialog
HTML is dumped to the console; failures dump it automatically.

## Updates

Since v1.1.0 the extension has an `update_url` pointing at the latest release's
`updates.json`, so Firefox updates installed copies by itself (it checks about
once a day; *about:addons → ⚙ → Check for Updates* forces it). v1.0.0 has no
update URL, so anyone on it installs v1.1.0 once by hand.

## Develop

```
npx web-ext run                         # temporary install in a fresh Firefox profile
npx web-ext lint --self-hosted
```

## Release

CI does it. Bump `version` in `manifest.json`, commit, then:

```
git tag v1.2.3 && git push origin main v1.2.3
```

The `Release` workflow checks the tag matches the manifest, lints, signs the
extension on AMO as unlisted, and publishes a GitHub release with
`artifact-invite-groups.xpi` and `updates.json`. It needs two repo secrets,
`AMO_JWT_ISSUER` and `AMO_JWT_SECRET`. `scripts/set-ci-secrets.sh` copies them
from KeePassXC (`Dev/amo-api-key`) without printing them.

`./sign.sh` signs locally with the same key, as a fallback when CI is unavailable.

A version number can only be signed once. If a release fails after AMO accepted it,
bump the version and tag again.
