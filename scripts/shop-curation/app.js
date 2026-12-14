// Shop curation UI. All record text is inserted with textContent.
const $ = (selector) => document.querySelector(selector);
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "text") node.textContent = value;
    else if (key === "style") node.style.cssText = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) if (child) node.append(child);
  return node;
}
const request = (method, body) =>
  fetch("/api/decision", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => ({ ok: r.ok, body: await r.json() }));

let data = null;
// Suggestions stay hidden until asked for, per colourway, so seasons can be chosen from the colour first.
const revealed = new Set();

async function load() {
  data = await fetch("/api/state").then((r) => r.json());
  if (data.live) document.title = "LIVE review (in memory) · Shop curation";
  render();
}

function render() {
  const filter = $("#filter").value;
  const search = $("#search").value.trim().toLowerCase();
  const counts = data.items.reduce((acc, item) => ((acc[item.state] = (acc[item.state] ?? 0) + 1), acc), {});
  $("#counts").textContent = ["unreviewed", "needs-re-review", "approved", "rejected"].map((s) => `${counts[s] ?? 0} ${s}`).join(" · ");
  const items = data.items.filter(
    (item) => (filter === "all" || item.state === filter) && (!search || `${item.product} ${item.colourName}`.toLowerCase().includes(search)),
  );
  $("#items").replaceChildren(...(items.length ? items.map(card) : [el("p", { text: "Nothing to show for this filter." })]));
}

function card(item) {
  const d = item.decision;
  const showSuggestions = revealed.has(item.id);
  const status = el("p", { "aria-live": "polite" });
  const evidence = item.evidence.colours;
  const suggestion = (slug) => item.suggestions.find((s) => s.season === slug);

  const seasonsBox = el(
    "fieldset",
    {},
    el("legend", { text: "Approve for (tick every season that suits)" }),
    data.palettes.map((p) => {
      const s = suggestion(p.slug);
      return el(
        "label",
        { class: "season" },
        el("span", {}, el("input", { type: "checkbox", name: "season", value: p.slug, checked: d?.seasons.includes(p.slug) }), " ", p.name),
        el("span", { class: "strip", "aria-hidden": "true" }, p.swatches.map((hex) => el("span", { style: `background:${hex}` }))),
        el("span", {
          class: `suggestion${showSuggestions && s.status === "recommended" ? " yes" : ""}`,
          title: showSuggestions ? s.reason : "",
          text: showSuggestions ? (s.status === "recommended" ? `engine: ${s.tier}` : `engine: ${s.status}`) : "",
        }),
      );
    }),
  );

  const form = el(
    "form",
    { onsubmit: (e) => e.preventDefault() },
    seasonsBox,
    el(
      "div",
      { class: "row" },
      el("label", {}, el("input", { type: "checkbox", name: "imagery", checked: d?.checks.imagery }), " Imagery shows this exact colourway"),
      el("label", {}, el("input", { type: "checkbox", name: "colour", checked: d?.checks.colour }), " Colour evidence matches the garment"),
    ),
    el("textarea", { name: "note", placeholder: "Note (optional)" }),
    el(
      "div",
      { class: "row" },
      el("button", { type: "button", onclick: () => save(form, item, "approve", status), text: "Approve" }),
      el(
        "select",
        { name: "reason", "aria-label": "Rejection reason" },
        el("option", { value: "", text: "Reject because…" }),
        Object.entries(data.rejectionReasons).map(([value, label]) => el("option", { value, text: label, selected: d?.reason === value })),
      ),
      el("button", { type: "button", class: "quiet", onclick: () => save(form, item, "reject", status), text: "Reject" }),
      d ? el("button", { type: "button", class: "quiet", onclick: () => clear(item, status), text: "Clear decision" }) : null,
      showSuggestions ? null : el("button", { type: "button", class: "quiet", onclick: () => (revealed.add(item.id), render()), text: "Show engine suggestions" }),
    ),
    status,
  );
  form.querySelector("textarea").value = d?.note ?? "";

  return el(
    "article",
    { class: "card" },
    el(
      "div",
      {},
      el("h2", {}, `${item.product}: ${item.colourName}`, el("span", { class: `state ${item.state}`, text: item.state })),
      // Live mode: the provider's own photo, by URL only.
      item.image ? el("img", { class: "photo", src: item.image.url, alt: item.image.alt, referrerpolicy: "no-referrer", loading: "lazy" }) : null,
      el("p", { class: "meta", text: `${item.category} · evidence: ${item.evidence.source} · offer: ${item.offer.merchant} (${item.offer.status})` }),
      evidence.length
        ? el("div", { class: "evidence", role: "img", "aria-label": "Colour evidence" }, evidence.map((c) => el("span", { style: `background:${c.hex};flex:${c.coverage}` })))
        : el("p", { class: "problems", text: "No measured colour: this colourway can't be approved." }),
      el("ul", { class: "colours" }, evidence.map((c) => el("li", { text: `${c.hex} · ${Math.round(c.coverage * 100)}% · ${c.name}` }))),
      item.offer.others ? el("p", { class: "meta", text: `All offers: ${item.offer.others.join("; ")}` }) : null,
      item.problems.length ? el("p", { class: "problems", text: item.problems.join(" ") }) : null,
      d ? el("p", { class: "meta", text: `Last decision: ${d.status} by ${d.reviewer}, ${d.reviewedAt.slice(0, 10)}${d.suggestionsViewed ? " (suggestions viewed first)" : ""}` }) : null,
    ),
    form,
  );
}

async function save(form, item, action, status) {
  const body = {
    variantId: item.id,
    action,
    seasons: [...form.querySelectorAll("input[name=season]:checked")].map((x) => x.value),
    checks: { imagery: form.querySelector("input[name=imagery]").checked, colour: form.querySelector("input[name=colour]").checked },
    reason: form.querySelector("select[name=reason]").value,
    note: form.querySelector("textarea").value,
    suggestionsViewed: revealed.has(item.id),
  };
  const result = await request("POST", body);
  if (!result.ok) {
    status.className = "problems";
    status.textContent = result.body.problems.join(" ");
    return;
  }
  await load();
}

async function clear(item, status) {
  if (!confirm("Clear this decision? The colourway becomes unreviewed and leaves the shop.")) return;
  const result = await request("DELETE", { variantId: item.id });
  if (!result.ok) {
    status.className = "problems";
    status.textContent = result.body.problems.join(" ");
    return;
  }
  await load();
}

$("#filter").addEventListener("change", render);
$("#search").addEventListener("input", render);
load();
