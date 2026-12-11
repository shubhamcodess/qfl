/**
 * The docs page. Every page is the repository's own Markdown, bundled at
 * build time, so the docs always match the commit the site was built from.
 * Routes live in the hash: #/guide or #/guide/4-observe-calls-with-digestguard.
 */
import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "./styles/site.css";
import "./styles/docs.css";
import readme from "../../README.md?raw";
import spec from "../../SPEC.md?raw";
import changelog from "../../CHANGELOG.md?raw";
import gettingStarted from "../../docs/GETTING_STARTED.md?raw";
import guide from "../../docs/GUIDE.md?raw";
import integration from "../../docs/INTEGRATION.md?raw";
import architecture from "../../docs/ARCHITECTURE.md?raw";
import benchmarks from "../../docs/BENCHMARKS.md?raw";
import evals from "../../docs/EVALS.md?raw";
import research from "../../docs/RESEARCH.md?raw";
import releasing from "../../docs/RELEASING.md?raw";
import { LAB } from "./config";
import { themeSwitch } from "./components/footer";
import { initTheme } from "./components/theme";
import { $, $$, h, toast } from "./components/util";
import { DOC_LIST, REPO, buildIndex, docHref, markTerms, renderDoc, search, type DocDef, type RenderedDoc } from "./lib/docs";

const SOURCES: Record<string, string> = {
  overview: readme, "getting-started": gettingStarted, guide, integration, spec,
  architecture, benchmarks, evals, research, releasing, changelog,
};
const INDEX = buildIndex(SOURCES);
const cache = new Map<string, RenderedDoc>();
const rendered = (d: DocDef) => {
  let r = cache.get(d.slug);
  if (!r) { r = renderDoc(d, SOURCES[d.slug]); cache.set(d.slug, r); }
  return r;
};

let current: DocDef | null = null;
let spy: IntersectionObserver | null = null;

function parseHash(): { doc: DocDef; anchor: string } {
  const m = location.hash.match(/^#\/([^/]+)(?:\/(.+))?$/);
  const doc = (m && DOC_LIST.find((d) => d.slug === m[1])) || DOC_LIST[0];
  return { doc, anchor: m?.[2] ? decodeURIComponent(m[2]) : "" };
}

/* ---------- Sidebar ---------- */

function buildNav(): void {
  const groups = [...new Set(DOC_LIST.map((d) => d.group))];
  $("#dn").replaceChildren(...groups.map((g) =>
    h("div", { class: "dn-group" },
      h("p", { class: "dn-h" }, g),
      h("ul", {}, ...DOC_LIST.filter((d) => d.group === g).map((d) =>
        h("li", { class: "dn-doc", "data-slug": d.slug },
          h("a", { href: docHref(d.slug) }, d.title),
          h("ul", { class: "dn-toc" })))))));
}

function markNav(doc: DocDef, r: RenderedDoc): void {
  for (const li of $$("#dn .dn-doc")) {
    const on = li.dataset.slug === doc.slug;
    li.classList.toggle("on", on);
    const a = li.querySelector("a")!;
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    const toc = li.querySelector(".dn-toc")!;
    toc.replaceChildren(...(on ? r.headings.filter((x) => x.depth === 2).map((x) =>
      h("li", {}, h("a", { href: docHref(doc.slug, x.id), "data-id": x.id }, x.text))) : []));
  }
  $("#st-doc").textContent = doc.title;
}

/** The sidebar marks the section being read. */
function watchHeadings(): void {
  spy?.disconnect();
  const links = $$<HTMLAnchorElement>("#dn .dn-doc.on .dn-toc a");
  if (!links.length) return;
  const set = (id: string) => links.forEach((a) => a.classList.toggle("on", a.dataset.id === id));
  spy = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) set(e.target.id);
  }, { rootMargin: "-15% 0px -75% 0px" });
  $$("#doc-body h2").forEach((el) => spy!.observe(el));
}

/* ---------- Page ---------- */

function show(): void {
  const { doc, anchor } = parseHash();
  const r = rendered(doc);
  if (current !== doc) {
    current = doc;
    $("#doc-body").innerHTML = r.html;
    $("#doc-crumbs").replaceChildren(
      h("a", { href: docHref(DOC_LIST[0].slug) }, "Docs"),
      h("span", { "aria-hidden": "true" }, " / "),
      doc.group);
    $("#doc").dataset.running = doc.path;
    const i = DOC_LIST.indexOf(doc);
    const prev = DOC_LIST[i - 1];
    const next = DOC_LIST[i + 1];
    $("#doc-pager").replaceChildren(
      prev ? h("a", { class: "pg-prev", href: docHref(prev.slug) }, h("span", {}, "Previous"), prev.title) : h("span"),
      next ? h("a", { class: "pg-next", href: docHref(next.slug) }, h("span", {}, "Next"), next.title) : h("span"));
    $<HTMLAnchorElement>("#doc-edit").href = `${REPO}/blob/main/${doc.path}`;
    document.title = `${doc.title} · qfl docs`;
    markNav(doc, r);
    watchHeadings();
  }
  setSide(false);
  const target = anchor ? document.getElementById(anchor) : null;
  if (target) target.scrollIntoView();
  else scrollTo({ top: 0, behavior: "instant" });
}

/* ---------- Search ---------- */

let active = -1;

function runSearch(): void {
  const q = $<HTMLInputElement>("#ds-q").value.trim();
  const list = $("#ds-results");
  const side = $("#docs-side");
  active = -1;
  if (!q) {
    list.hidden = true;
    side.classList.remove("searching");
    $("#ds-count").textContent = "";
    return;
  }
  const hits = search(INDEX, q);
  side.classList.add("searching");
  list.hidden = false;
  $("#ds-count").textContent = hits.length ? `${hits.length} results` : "No results";
  list.replaceChildren(...(hits.length ? hits.map((hit) => {
    const s = hit.section;
    const a = h("a", { href: docHref(s.slug, s.id || undefined), class: "dr" },
      h("span", { class: "dr-doc" }, s.docTitle),
      h("span", { class: "dr-head", html: markTerms(s.heading, q) }),
      h("span", { class: "dr-snip", html: markTerms(hit.snippet, q) }));
    return h("li", {}, a);
  }) : [h("li", { class: "dr-none" }, `Nothing in the docs matches “${q}”.`)]));
}

function moveActive(step: number): void {
  const items = $$<HTMLAnchorElement>("#ds-results a.dr");
  if (!items.length) return;
  active = (active + step + items.length) % items.length;
  items.forEach((a, i) => a.classList.toggle("active", i === active));
  items[active].scrollIntoView({ block: "nearest" });
}

function clearSearch(): void {
  $<HTMLInputElement>("#ds-q").value = "";
  runSearch();
}

function initSearch(): void {
  const q = $<HTMLInputElement>("#ds-q");
  q.addEventListener("input", runSearch);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveActive(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
    else if (e.key === "Enter") {
      const items = $$<HTMLAnchorElement>("#ds-results a.dr");
      const pick = items[Math.max(active, 0)];
      if (pick) { e.preventDefault(); pick.click(); }
    } else if (e.key === "Escape") { clearSearch(); q.blur(); }
  });
  $("#ds-results").addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) setTimeout(clearSearch, 0);
  });
  addEventListener("keydown", (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const typing = t.closest("input, textarea, [contenteditable='true']");
    if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))) {
      e.preventDefault();
      q.focus();
      q.select();
    }
  });
}

/* ---------- Small screens: the contents fold under a button ---------- */

function setSide(open: boolean): void {
  $("#docs-side").classList.toggle("open", open);
  $("#side-toggle").setAttribute("aria-expanded", String(open));
}

/* ---------- Chrome shared with the main page ---------- */

function initChrome(): void {
  initTheme();
  themeSwitch();
  const a = $<HTMLAnchorElement>("#lab-link");
  a.textContent = LAB.name;
  a.href = LAB.href;
  $("#footer-year").textContent = `© ${new Date().getFullYear()}`;

  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const btn = $("#menu-btn");
  const menu = $("#menu");
  const set = (open: boolean) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close the site menu" : "Open the site menu");
  };
  btn.addEventListener("click", () => set(menu.hidden === true));
  addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape" && !menu.hidden) { set(false); btn.focus(); } });

  $("#side-toggle").addEventListener("click", () => setSide(!$("#docs-side").classList.contains("open")));
  $("#to-top").addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));

  // Copy buttons on code blocks.
  $("#doc-body").addEventListener("click", async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>(".doc-copy");
    if (!b) return;
    const code = b.closest(".doc-code")?.querySelector("code")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(code);
      b.textContent = "Copied";
      setTimeout(() => { b.textContent = "Copy"; }, 1400);
    } catch {
      toast("Your browser blocked the clipboard. Select the code to copy it.");
    }
  });
}

initChrome();
buildNav();
initSearch();
addEventListener("hashchange", show);
show();
