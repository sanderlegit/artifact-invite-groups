const ta = document.getElementById("groups");
const status = document.getElementById("status");
browser.storage.sync.get({ groups: {} }).then(({ groups }) => { ta.value = toText(groups); });
managedGroups().then((m) => {
  const n = Object.keys(m).length;
  if (!n) return;
  const el = document.getElementById("managed");
  el.hidden = false;
  el.querySelector("pre").textContent = toText(m);
});

const saveBtn = document.getElementById("save");

function validate() {
  const { groups, bad } = parse(ta.value);
  status.className = bad.length ? "err" : "";
  status.innerHTML = "";
  if (bad.length) {
    const ul = document.createElement("ul");
    bad.forEach((b) => ul.appendChild(Object.assign(document.createElement("li"), { textContent: b })));
    status.append(`${bad.length} problem${bad.length > 1 ? "s" : ""} — not saved:`, ul);
  }
  saveBtn.disabled = bad.length > 0;
  return { groups, bad };
}

let t;
ta.addEventListener("input", () => { clearTimeout(t); t = setTimeout(validate, 300); });

async function save() {
  const { groups, bad } = validate();
  if (bad.length) return;
  await browser.storage.sync.set({ groups });
  const n = Object.keys(groups).length;
  status.textContent = `Saved ${n} group${n === 1 ? "" : "s"}.`;
}
saveBtn.onclick = save;
ta.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); }
});
