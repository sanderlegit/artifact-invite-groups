// Injects a "group" picker into claude.ai's artifact share dialog and adds
// each saved email through the dialog's own UI (so no private API is used).
// The final "Share/Send" click is left to you on purpose.

const TAG = "[invite-groups]";
const CONTAINERS = '[role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper]';
const INPUT_HINT = /e-?mail|invite|people|add|share with/i; // also matches "Add more"
const ADD_BUTTON = /^\s*(add|invite)\s*$/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROLE_LABEL = /^\s*(viewer|commenter|editor|can view|can comment|can edit)\s*$/i;
const groupOf = (g) => (Array.isArray(g) ? { emails: g, role: "editor" } : g || { emails: [], role: "editor" });

let groups = {};
let lastGroup = "";
const reload = () => allGroups().then((g) => { groups = g; refreshAll(); });
browser.storage.local.get({ lastGroup: "" }).then((s) => { lastGroup = s.lastGroup; reload(); });
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "managed" || changes.groups) reload();
});

function visible(el) {
  return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
}

function findInviteInput(container) {
  const inputs = [...container.querySelectorAll("input, textarea")].filter(
    (el) => visible(el) && !el.closest(".aig-bar") && el.getAttribute("aria-hidden") !== "true" && !["hidden", "checkbox", "radio"].includes(el.type)
  );
  return (
    inputs.find((el) => el.type === "email") ||
    inputs.find((el) => {
      const label = [el.placeholder, el.getAttribute("aria-label"), el.name, el.id].join(" ");
      return el.tagName === "INPUT" && INPUT_HINT.test(label) && !/message|note|search/i.test(label);
    })
  );
}

function setValue(input, value) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function pressEnter(input) {
  for (const type of ["keydown", "keypress", "keyup"]) {
    input.dispatchEvent(new KeyboardEvent(type, {
      key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true,
    }));
  }
}

// Type like a real user so React's onChange fires; fall back to the native setter.
function typeText(input, text) {
  input.focus();
  input.select();
  if (!document.execCommand("insertText", false, text) || input.value !== text) setValue(input, text);
}

// Text of every open dialog minus our own bars. The dialog re-renders into a
// "Share …" compose view after the first chip, so never trust old references.
function dialogText() {
  let text = "";
  for (const c of document.querySelectorAll(CONTAINERS)) {
    let t = c.textContent;
    c.querySelectorAll(".aig-bar").forEach((b) => { t = t.replace(b.textContent, ""); });
    text += " " + t;
  }
  return text.toLowerCase();
}
const isAdded = (email) => dialogText().includes(email.toLowerCase());

function locate() {
  for (const container of document.querySelectorAll(CONTAINERS)) {
    const input = findInviteInput(container);
    if (input) return { container, input };
  }
  return null;
}

function setStatus(msg) {
  document.querySelectorAll(".aig-status").forEach((s) => { s.textContent = msg; });
}

// Accepted = the email now shows as a chip, or the field cleared itself.
async function accepted(container, input, email, ms = 700, chipOnly = false) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(80);
    if (isAdded(email)) return true;
    if (!chipOnly && (!input.isConnected || input.value.trim() === "")) return true;
  }
  return false;
}

function findSuggestedInvite(container, email) {
  const want = `invite ${email}`.toLowerCase();
  return [...container.querySelectorAll("button[aria-label]")].find(
    (b) => visible(b) && b.getAttribute("aria-label").trim().toLowerCase() === want
  );
}

function findAddButton(container, input) {
  const buttons = [...container.querySelectorAll("button")].filter(
    (b) => visible(b) && !b.disabled && !b.closest(".aig-bar") && ADD_BUTTON.test(b.textContent)
  );
  // prefer the button sharing the closest ancestor with the input
  let node = input.parentElement;
  while (node && node !== container.parentElement) {
    const hit = buttons.find((b) => node.contains(b));
    if (hit) return hit;
    node = node.parentElement;
  }
  return buttons[0];
}

function findSuggestion(email) {
  return [...document.querySelectorAll('[role="option"], [role="menuitem"]')].find(
    (o) => visible(o) && o.textContent.toLowerCase().includes(email.toLowerCase())
  );
}

function clearField(input) {
  if (!input?.value) return;
  input.focus();
  input.select();
  if (!document.execCommand("delete") || input.value) setValue(input, "");
}

// Remove leftover text that only repeats emails which are already chips.
function cleanupLeftovers() {
  const l = locate();
  const v = l?.input.value.trim();
  if (!v) return;
  const tokens = v.split(/[\s,;]+/).filter(Boolean);
  if (tokens.every(isAdded)) clearField(l.input);
}

async function addOne(email) {
  await sleep(300); // chips can render a beat late, don't re-type something that's landing
  if (isAdded(email)) return true;
  const loc = locate();
  if (!loc) return false;
  const { container, input } = loc;

  // 1. "People you've invited before" buttons
  const suggested = findSuggestedInvite(container, email);
  if (suggested) {
    suggested.click();
    if (await accepted(container, input, email, 900, true)) return true;
  }

  // 2. The field says "separated by commas": a trailing comma commits a chip
  typeText(input, email + ",");
  if (await accepted(container, input, email)) return true;

  // 3. Fallbacks: suggestion option, Enter, Add button
  typeText(input, email);
  await sleep(250); // let React render suggestions / enable buttons

  const opt = findSuggestion(email);
  if (opt) { opt.click(); if (await accepted(container, input, email)) return true; }

  pressEnter(input);
  if (await accepted(container, input, email)) return true;

  const btn = findAddButton(container, input);
  if (btn) { btn.click(); if (await accepted(container, input, email)) return true; }

  return false;
}

// The role picker is a button labelled with the current role ("Commenter ⌄").
function findRoleButton() {
  // Known shape: <button role="combobox" aria-label="Commenter, Their access">
  const known = [...document.querySelectorAll('[role="combobox"][aria-label*="access" i]')].find(visible);
  if (known) return known;
  for (const c of document.querySelectorAll(CONTAINERS)) {
    const b = [...c.querySelectorAll('button, [role="combobox"]')].find(
      (el) => visible(el) && !el.closest(".aig-bar") && ROLE_LABEL.test(el.textContent)
    );
    if (b) return b;
  }
  return null;
}

async function setRole(role) {
  if (!role || role === "keep") return true;
  const btn = findRoleButton();
  if (!btn) return false;
  if (btn.textContent.trim().toLowerCase().startsWith(role)) return true;
  btn.click();
  const ITEM = '[role="option"], [role="menuitem"], [role="menuitemradio"], [role="radio"], button, label';
  let item = null;
  for (let i = 0; i < 15 && !item; i++) {
    await sleep(80);
    // prefer the popup the trigger points at (aria-controls), else anywhere
    const popup = document.getElementById(btn.getAttribute("aria-controls") || "") || document;
    const cands = [...popup.querySelectorAll(ITEM)].filter(
      (el) => visible(el) && el !== btn && !el.closest(".aig-bar") && el.textContent.trim().toLowerCase().startsWith(role)
    );
    item = cands.find((el) => el.getAttribute("role")) || cands[0] || null;
  }
  if (!item) { console.warn(`${TAG} role menu item "${role}" not found`); pressEscapeOn(btn); return false; }
  const isSet = () => (findRoleButton()?.textContent || "").trim().toLowerCase().startsWith(role);

  // Base UI ignores selections right after the popup opens, and listens to pointer events.
  await sleep(350);
  realClick(item);
  await sleep(250);
  if (isSet()) return true;

  // Keyboard fallback: highlight the item and press Enter.
  item.focus();
  item.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
  for (const type of ["keydown", "keyup"]) {
    item.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", bubbles: true, cancelable: true }));
  }
  await sleep(250);
  if (isSet()) return true;

  console.warn(`${TAG} clicked role item but role didn't change`, item.outerHTML.slice(0, 2000));
  pressEscapeOn(btn);
  return false;
}

function realClick(el) {
  const r = el.getBoundingClientRect();
  const opts = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1,
    clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: "mouse", isPrimary: true };
  el.dispatchEvent(new PointerEvent("pointerover", opts));
  el.dispatchEvent(new PointerEvent("pointerenter", opts));
  el.dispatchEvent(new MouseEvent("mouseover", opts));
  el.dispatchEvent(new PointerEvent("pointermove", opts));
  el.dispatchEvent(new PointerEvent("pointerdown", opts));
  el.dispatchEvent(new MouseEvent("mousedown", opts));
  el.dispatchEvent(new PointerEvent("pointerup", { ...opts, buttons: 0 }));
  el.dispatchEvent(new MouseEvent("mouseup", { ...opts, buttons: 0 }));
  el.dispatchEvent(new MouseEvent("click", { ...opts, buttons: 0 }));
}

function pressEscapeOn(el) {
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
}

function dump(container, why) {
  console.warn(`${TAG} ${why}. Dialog HTML follows — paste it to Claude to fix the selectors:`);
  console.log(container.outerHTML.slice(0, 30000));
}

function buildBar(container, input) {
  const bar = document.createElement("div");
  bar.className = "aig-bar";

  const select = document.createElement("select");
  const invite = Object.assign(document.createElement("button"), { type: "button", textContent: "Add group" });
  const copy = Object.assign(document.createElement("button"), { type: "button", textContent: "Copy", title: "Copy this group's emails" });
  const edit = Object.assign(document.createElement("button"), { type: "button", textContent: "✎", title: "Edit groups" });
  const status = Object.assign(document.createElement("span"), { className: "aig-status" });
  bar.append(select, invite, copy, edit, status);

  bar.refresh = () => {
    const prev = select.value || lastGroup;
    select.replaceChildren(...Object.entries(groups).map(([name, g]) => {
      g = groupOf(g);
      const role = g.role && g.role !== "keep" ? `, ${g.role}` : "";
      return new Option(`${name} (${g.emails.length}${role})`, name);
    }));
    if (prev in groups) select.value = prev;
    const empty = !select.options.length;
    invite.disabled = copy.disabled = empty;
    if (empty) status.textContent = "No groups yet — click ✎";
    else if (status.textContent.startsWith("No groups")) status.textContent = "";
  };
  bar.refresh();

  // keep clicks inside our bar from closing a popover dialog
  bar.addEventListener("pointerdown", (e) => e.stopPropagation());
  bar.addEventListener("keydown", (e) => e.stopPropagation());

  select.onchange = () => {
    lastGroup = select.value;
    browser.storage.local.set({ lastGroup });
    document.querySelectorAll(".aig-bar select").forEach((s) => { if (s !== select) s.value = lastGroup; });
  };

  edit.onclick = () => browser.runtime.sendMessage("open-options");
  copy.onclick = async () => {
    await navigator.clipboard.writeText(groupOf(groups[select.value]).emails.join(", "));
    status.textContent = "Copied.";
  };
  invite.onclick = async () => {
    const { emails, role } = groupOf(groups[select.value]);
    const todo = emails.filter((e) => !isAdded(e));
    invite.disabled = true;
    setStatus(`Adding ${todo.length}…`);

    // One shot: the field takes comma-separated emails.
    const loc = locate();
    if (loc && todo.length) {
      typeText(loc.input, todo.join(", ") + ",");
      const end = Date.now() + 1500;
      while (Date.now() < end && !todo.every(isAdded)) await sleep(100);
    }
    // Retry stragglers one by one against the current (possibly re-rendered) dialog.
    for (const email of todo.filter((e) => !isAdded(e))) {
      setStatus(`Retrying ${email}…`);
      if (!(await addOne(email))) clearField(locate()?.input);
      cleanupLeftovers();
    }
    await sleep(200);
    cleanupLeftovers();

    const failed = emails.filter((e) => !isAdded(e));
    let roleNote = "";
    if (emails.length > failed.length && role && role !== "keep") {
      await sleep(300); // compose view with the role picker renders after the first chip
      roleNote = (await setRole(role)) ? ` as ${role}` : ` — couldn't set role to ${role}, pick it manually`;
      if (roleNote.includes("couldn't")) console.warn(`${TAG} role picker not found/changed; press Alt+Shift+I with the menu open and send the dump`);
    }
    invite.disabled = false;
    setStatus(failed.length
      ? `Added ${emails.length - failed.length}/${emails.length}${roleNote}; failed: ${failed.join(", ")} (details in console)`
      : `Added all ${emails.length}${roleNote}. Review, then Send invite.`);
    if (failed.length) document.querySelectorAll(CONTAINERS).forEach((c) => dump(c, `could not add ${failed.join(", ")}`));
  };
  return bar;
}

// Insert above the input's row (climb out of horizontal flex rows so we don't squash them).
function anchorFor(input, container) {
  let a = input;
  while (a.parentElement && a.parentElement !== container) {
    const p = a.parentElement;
    const cs = getComputedStyle(p);
    const isRow = cs.display.includes("flex") && !cs.flexDirection.startsWith("column");
    if (isRow || p.children.length === 1) a = p; else break;
  }
  return a;
}

function scan() {
  for (const container of document.querySelectorAll(CONTAINERS)) {
    const input = findInviteInput(container);
    if (!input || input.dataset.aigBar) continue; // one bar per email field, not per dialog
    input.dataset.aigBar = "1";
    anchorFor(input, container).insertAdjacentElement("beforebegin", buildBar(container, input));
  }
}

function refreshAll() {
  document.querySelectorAll(".aig-bar").forEach((b) => b.refresh?.());
}

let pending = false;
new MutationObserver(() => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; scan(); });
}).observe(document.body, { childList: true, subtree: true });
scan();

// Debug: Alt+Shift+I dumps every open dialog, for when the bar doesn't show up at all.
document.addEventListener("keydown", (e) => {
  if (e.altKey && e.shiftKey && e.code === "KeyI") {
    const all = document.querySelectorAll(CONTAINERS);
    if (!all.length) console.warn(`${TAG} no dialogs found on page`);
    all.forEach((c) => dump(c, "debug dump"));
  }
});
