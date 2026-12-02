# Firefox enterprise policy that installs Artifact Invite Groups from the
# latest GitHub release and pre-fills your groups (read via storage.managed).
#
#   policies = import ./firefox-policy.nix { groupsText = ''
#     team: a@example.com, b@example.com
#     family [commenter]: mom@example.com
#   ''; };
#
# Feed `policies` to whatever writes your Firefox policies.json
# (e.g. home-manager `programs.firefox.policies`, or a file written to
# Firefox.app/Contents/Resources/distribution/policies.json as { policies = ...; }).
{ groupsText ? "" }:
let
  id = "artifact-invite-groups@sanderlegit.github.io";
in
{
  ExtensionSettings.${id} = {
    installation_mode = "normal_installed";
    install_url = "https://github.com/sanderlegit/artifact-invite-groups/releases/latest/download/artifact-invite-groups.xpi";
  };
  "3rdparty".Extensions.${id} = { inherit groupsText; };
}
