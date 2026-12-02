// Shared by the options page and the content script.
// Group text format: one per line, "name [role]: a@x.com, b@y.com".
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const ROLES = ["viewer", "commenter", "editor", "keep"];
const DEFAULT_ROLE = "editor";
// stored shape: { name: { emails: [...], role } }; old shape was { name: [...] }
const norm = (g) => (Array.isArray(g) ? { emails: g, role: DEFAULT_ROLE } : g);

function toText(groups) {
  return Object.entries(groups).map(([n, g]) => {
    g = norm(g);
    const tag = g.role && g.role !== DEFAULT_ROLE ? ` [${g.role}]` : "";
    return `${n}${tag}: ${g.emails.join(", ")}`;
  }).join("\n");
}

function parse(text) {
  const groups = {};
  const bad = [];
  text.split("\n").forEach((line, i) => {
    line = line.trim();
    if (!line || line.startsWith("#")) return;
    const idx = line.indexOf(":");
    if (idx < 1) return bad.push(`line ${i + 1}: expected "name: email, email" (missing name or ":")`);
    let name = line.slice(0, idx).trim();
    let role = DEFAULT_ROLE;
    const m = name.match(/^(.*?)\s*\[(\w+)\]$/);
    if (/[\[\]]/.test(name) && !m) bad.push(`line ${i + 1}: role tag must look like "name [editor]:"`);
    if (m) {
      name = m[1];
      if (ROLES.includes(m[2].toLowerCase())) role = m[2].toLowerCase();
      else bad.push(`line ${i + 1}: unknown role "${m[2]}" (use ${ROLES.join("/")})`);
    }
    const emails = line.slice(idx + 1).split(/[\s,;]+/).filter(Boolean);
    const invalid = emails.filter((e) => !EMAIL.test(e));
    if (!name) bad.push(`line ${i + 1}: empty group name`);
    if (name in groups) bad.push(`line ${i + 1}: duplicate group "${name}"`);
    if (invalid.length) bad.push(`line ${i + 1}: not an email: ${invalid.join(", ")}`);
    if (!emails.length) bad.push(`line ${i + 1}: group "${name}" has no emails`);
    groups[name] = { emails: [...new Set(emails.filter((e) => EMAIL.test(e)))], role };
  });
  return { groups, bad };
}


// Groups from Firefox enterprise policy (e.g. set from Nix). Read-only.
// Policy value may be { groupsText: "team: a@x, b@y\n..." } or { groups: { name: {emails, role} } }.
async function managedGroups() {
  try {
    const m = await browser.storage.managed.get(["groups", "groupsText"]);
    const out = {};
    if (m.groupsText) Object.assign(out, parse(m.groupsText).groups);
    if (m.groups) for (const [n, g] of Object.entries(m.groups)) out[n] = norm(g);
    return out;
  } catch {
    return {}; // no policy set
  }
}

// Personal groups win over managed ones with the same name.
async function allGroups() {
  const [{ groups }, managed] = await Promise.all([browser.storage.sync.get({ groups: {} }), managedGroups()]);
  const own = Object.fromEntries(Object.entries(groups).map(([n, g]) => [n, norm(g)]));
  return { ...managed, ...own };
}
