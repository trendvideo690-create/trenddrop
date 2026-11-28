/* TrendDrop | Viral Finds — catalog front-end.
   Product data lives in data/products.json; this file only renders it. */
(() => {
  "use strict";

  const CATEGORIES = [
    "Trending Now", "Pets", "Home & Living", "Gadgets & Electronics", "Kitchen Essentials",
    "Beauty & Lifestyle", "Automotive", "Outdoor & Travel", "Seasonal Finds"
  ];
  const VISIBLE = new Set(["Published", "Unavailable"]);
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

  const state = { all: [], cat: "All Products", q: "" };
  const el = {
    grid: $("#grid"), cats: $("#cats"), q: $("#q"), clear: $(".search__clear"), empty: $("#empty"),
    title: $("#results-title"), count: $("#results-count"), modal: $("#modal"), toast: $("#toast")
  };

  /* ---------- analytics (optional, cookie-free Cloudflare Web Analytics) */
  const cfToken = (window.TD_CONFIG && window.TD_CONFIG.cloudflareAnalyticsToken || "").trim();
  if (cfToken) {
    const s = document.createElement("script");
    s.defer = true; s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.setAttribute("data-cf-beacon", JSON.stringify({ token: cfToken, spa: true }));
    document.head.appendChild(s);
  }
  // Product views are recorded as page paths (?p=002) via history.pushState, which the beacon picks up.
  const track = (path) => {
    try {
      if (!cfToken || !path.startsWith("view/")) return;
      history.pushState(null, "", `?p=${path.slice(5)}`);
    } catch (_) {}
  };

  /* ---------- data */
  const sortProducts = (list) => list.sort((a, b) => {
    const sa = a.sortOrder ?? Infinity, sb = b.sortOrder ?? Infinity;
    if (sa !== sb) return sa - sb;                       // manual order first
    if (a.dateAdded !== b.dateAdded) return a.dateAdded < b.dateAdded ? 1 : -1;  // newest first
    return parseInt(b.id, 10) - parseInt(a.id, 10);
  });

  async function load() {
    try {
      const res = await fetch("data/products.json", { cache: "no-cache" });
      const data = await res.json();
      state.all = sortProducts((data.products || []).filter((p) => VISIBLE.has(p.status)));
    } catch (e) {
      el.grid.innerHTML = `<p class="note">Products could not be loaded. Please refresh the page.</p>`;
      return;
    }
    readUrl();
    renderCats();
    render();
    openFromUrl();
  }

  /* ---------- search & filter */
  function matches(p, q) {
    if (!q) return true;
    const raw = q.trim().replace(/^#/, "").replace(/^(product|no\.?|nr\.?)\s*#?/i, "");
    if (/^\d+$/.test(raw)) return parseInt(p.id, 10) === parseInt(raw, 10) || p.id.startsWith(raw);
    const hay = norm([p.id, "#" + p.id, p.name, p.category, p.description, ...(p.highlights || [])].join(" "));
    return norm(raw).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  }
  const inCat = (p, cat) => cat === "All Products" || (cat === "Trending Now" ? p.featured : p.category === cat);
  const visible = () => state.all.filter((p) => inCat(p, state.cat) && matches(p, state.q));

  /* ---------- render */
  function renderCats() {
    const cats = ["All Products", ...CATEGORIES.filter((c) => state.all.some((p) => inCat(p, c)))];
    if (!cats.includes(state.cat)) state.cat = "All Products";
    el.cats.innerHTML = cats.map((c) => {
      const n = state.all.filter((p) => inCat(p, c)).length;
      const icon = c === "Trending Now" ? "🔥 " : "";
      return `<button class="cat" role="tab" type="button" data-cat="${esc(c)}" aria-selected="${c === state.cat}">${icon}${esc(c)} <span class="cat__n">${n}</span></button>`;
    }).join("");
  }

  const arrow = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  const placeholder = `<div class="placeholder"><svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#FF6B00"><ellipse cx="32" cy="42" rx="12" ry="10"/><ellipse cx="17" cy="28" rx="5" ry="7"/><ellipse cx="27" cy="20" rx="5" ry="7"/><ellipse cx="37" cy="20" rx="5" ry="7"/><ellipse cx="47" cy="28" rx="5" ry="7"/></g></svg></div>`;

  function card(p, i) {
    const unavailable = p.status === "Unavailable";
    const img = p.image
      ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" width="600" height="600" loading="${i < 2 ? "eager" : "lazy"}" decoding="async">`
      : placeholder;
    const chips = (p.highlights || []).slice(0, 3).map((h) => `<span>${esc(h)}</span>`).join("");
    const extra = (p.gallery || []).length;
    return `
      <article class="card" id="p-${esc(p.id)}" style="animation-delay:${Math.min(i, 8) * 60}ms">
        <a class="card__img" href="${esc(p.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener" data-shop="${esc(p.id)}"
           aria-label="Shop ${esc(p.name)} on Temu" ${unavailable ? 'aria-disabled="true" tabindex="-1" onclick="return false"' : ""}>
          ${img}
          <div class="card__badges">
            <span class="badge-id" aria-label="Product number ${esc(p.id)}">${esc(p.id)}</span>
            <div style="display:flex;flex-direction:column;align-items:flex-end">
              ${p.isNew ? `<span class="badge-new">New</span>` : ""}
              ${p.featured ? `<span class="badge-trend">🔥 Trending</span>` : ""}
            </div>
          </div>
          ${unavailable ? "" : `<span class="card__go">Tap to shop on Temu ${arrow}</span>`}
        </a>
        <div class="card__body">
          <span class="tag">${esc(p.category)}</span>
          <h3 class="card__title">${esc(p.name)}</h3>
          <p class="card__desc">${esc(p.description)}</p>
          <div class="card__chips">${chips}</div>
          <div class="card__actions">
            <a class="btn btn--primary btn--block" href="${esc(p.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener"
               data-shop="${esc(p.id)}" ${unavailable ? 'aria-disabled="true" tabindex="-1"' : ""}>
              ${unavailable ? "Currently unavailable" : `${esc(p.buttonText || "Shop Now")} ${arrow}`}
            </a>
            <p class="note">Check current price on Temu.</p>
            <button class="link-more" type="button" data-open="${esc(p.id)}">View details${extra ? ` · ${extra + 1} photos` : ""}</button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    const list = visible();
    el.grid.innerHTML = list.map(card).join("");
    el.empty.hidden = list.length > 0;
    const title = state.q ? `Results for “${state.q}”` : state.cat;
    el.title.textContent = title;
    el.count.textContent = `${list.length} ${list.length === 1 ? "product" : "products"}`;
    el.clear.hidden = !state.q;
    el.cats.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.cat === state.cat)));
    if (state.q && list.length === 1) list[0] && $("#p-" + list[0].id)?.classList.add("is-target");
  }

  /* ---------- modal */
  function openModal(id, push = true) {
    const p = state.all.find((x) => x.id === id);
    if (!p) return;
    const imgs = [p.image, ...(p.gallery || [])].filter(Boolean);
    const media = $("#m-media");
    media.innerHTML = imgs.length
      ? `<div class="modal__main"><img id="m-img" src="${esc(imgs[0])}" alt="${esc(p.imageAlt || p.name)}"></div>` +
        (imgs.length > 1 ? `<div class="thumbs">${imgs.map((s, i) => `<button type="button" data-img="${esc(s)}" aria-label="Photo ${i + 1}" aria-current="${i === 0}"><img src="${esc(s)}" alt="" loading="lazy"></button>`).join("")}</div>` : "")
      : placeholder;
    $("#m-id").textContent = p.id;
    $("#m-cat").textContent = p.category;
    $("#m-title").textContent = p.name;
    $("#m-desc").textContent = p.description;
    $("#m-highlights").innerHTML = (p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("");
    $("#m-opts").innerHTML = p.options && p.options.values?.length
      ? `<h4>${esc(p.options.label || "Options")}</h4><ul>${p.options.values.map((v) => {
          const [k, ...rest] = String(v).split(" — ");
          return rest.length ? `<li><b>${esc(k)}</b> ${esc(rest.join(" — "))}</li>` : `<li>${esc(v)}</li>`;
        }).join("")}</ul>`
      : "";
    const shop = $("#m-shop");
    shop.href = p.affiliateUrl; shop.dataset.shop = p.id;
    shop.innerHTML = p.status === "Unavailable" ? "Currently unavailable" : `${esc(p.buttonText || "Shop Now")} ${arrow}`;
    shop.toggleAttribute("aria-disabled", p.status === "Unavailable");
    el.modal.dataset.id = p.id;
    if (!el.modal.open) el.modal.showModal();
    if (push && !cfToken) history.replaceState(null, "", `?p=${p.id}`);
    if (push) track(`view/${p.id}`);
  }
  function closeModal() {
    if (el.modal.open) el.modal.close();
  }
  el.modal.addEventListener("close", () => writeUrl());
  el.modal.addEventListener("click", (e) => {
    if (e.target === el.modal || e.target.closest("[data-close]")) closeModal();
    const t = e.target.closest("[data-img]");
    if (t) {
      $("#m-img").src = t.dataset.img;
      el.modal.querySelectorAll("[data-img]").forEach((b) => b.setAttribute("aria-current", String(b === t)));
    }
  });
  $("#m-copy").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}?p=${el.modal.dataset.id}`;
    try { await navigator.clipboard.writeText(url); toast("Link copied"); }
    catch (_) { prompt("Copy this link:", url); }
  });

  /* ---------- url state: ?q=  ?cat=  ?p=002  #002 */
  function readUrl() {
    const u = new URLSearchParams(location.search);
    state.q = u.get("q") || "";
    const c = u.get("cat");
    if (c) state.cat = [ "All Products", ...CATEGORIES ].find((x) => slug(x) === c) || "All Products";
    el.q.value = state.q;
    if (state.q) document.getElementById("tsearch")?.classList.add("open");
  }
  function writeUrl() {
    const u = new URLSearchParams();
    if (state.q) u.set("q", state.q);
    if (state.cat !== "All Products") u.set("cat", slug(state.cat));
    const s = u.toString();
    history.replaceState(null, "", s ? `?${s}` : location.pathname);
  }
  function openFromUrl() {
    const u = new URLSearchParams(location.search);
    const id = (u.get("p") || location.hash.replace(/^#p?-?/, "")).replace(/\D/g, "");
    if (!id) return;
    const p = state.all.find((x) => parseInt(x.id, 10) === parseInt(id, 10));
    if (p) {
      $("#p-" + p.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
      $("#p-" + p.id)?.classList.add("is-target");
      setTimeout(() => openModal(p.id, false), 350);
    }
  }

  /* ---------- top-bar search toggle */
  const ts = $("#tsearch"), tsBtn = $("#tsearch-btn");
  const setSearch = (open) => {
    ts.classList.toggle("open", open); tsBtn.setAttribute("aria-expanded", String(open));
    if (open) setTimeout(() => el.q.focus(), 50);
  };
  tsBtn.addEventListener("click", () => {
    const open = !ts.classList.contains("open");
    if (!open && state.q) { el.q.value = ""; state.q = ""; render(); writeUrl(); }
    setSearch(open);
  });
  el.q.addEventListener("blur", () => { if (!state.q) setTimeout(() => setSearch(false), 150); });

  /* ---------- events */
  let searchTimer;
  el.q.addEventListener("input", () => {
    state.q = el.q.value.trim();
    render(); writeUrl();
    clearTimeout(searchTimer);
    if (state.q) searchTimer = setTimeout(() => track(`search/${state.q.toLowerCase()}`, "Search"), 1200);
  });
  el.q.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { el.q.blur(); document.getElementById("results-title").scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  el.clear.addEventListener("click", () => { el.q.value = ""; state.q = ""; render(); writeUrl(); el.q.focus(); });
  $("#reset").addEventListener("click", () => { el.q.value = ""; state.q = ""; state.cat = "All Products"; render(); writeUrl(); });
  document.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => {
    el.q.value = b.dataset.q; state.q = b.dataset.q; render(); writeUrl();
    document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
  }));
  el.cats.addEventListener("click", (e) => {
    const b = e.target.closest(".cat"); if (!b) return;
    state.cat = b.dataset.cat; render(); writeUrl();
    track(`category/${slug(state.cat)}`, state.cat);
  });
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { openModal(o.dataset.open); return; }
    const s = e.target.closest("[data-shop]");
    if (s) track(`shop/${s.dataset.shop}`, `Shop Now #${s.dataset.shop}`);
  });

  function toast(msg) {
    el.toast.textContent = msg; el.toast.classList.add("show");
    setTimeout(() => el.toast.classList.remove("show"), 1800);
  }
  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();

  load();
})();
