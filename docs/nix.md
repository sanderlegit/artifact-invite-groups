# Groups and install via Nix: not done yet

Goal: a fresh Mac gets the extension and the email groups from declarative config.

## What already exists

- The extension reads groups from Firefox enterprise policy via `storage.managed`:
  `policies."3rdparty".Extensions."artifact-invite-groups@sanderlegit.github.io".groupsText`
  (same text format as the editor). Policy groups show read-only in the editor; a personal
  group with the same name wins.
- `nix/firefox-policy.nix` builds the policy attrset: `ExtensionSettings` (installs from
  the latest release URL) plus the `3rdparty` groups.
- Neither path has been tested against a real policy yet.

## Open questions (lattice, as of 2026-12-02)

- lattice runs nix-darwin + home-manager; Firefox is the regular `/Applications/Firefox.app`,
  not from Nix, so home-manager `programs.firefox.policies` doesn't apply.
- Candidate: nix-darwin `system.defaults.CustomSystemPreferences."org.mozilla.firefox"` with
  `EnterprisePoliciesEnabled = true` plus the policy keys (macOS Firefox reads policies from
  the `org.mozilla.firefox` preference domain). Verify with `about:policies` after rebuilding.
  The alternative, `Firefox.app/Contents/Resources/distribution/policies.json`, is wiped on
  every Firefox update.
- **The dotfiles repo is public.** The groups are other people's email addresses, so they must
  not be committed there in plain text. Options: an agenix/sops secret rendered into the
  policy at activation time, a private flake input, or keep groups in Firefox Sync
  (`storage.sync`, today's behaviour) and use Nix only to install the extension.
