/**
 * The docs page: the repository's own Markdown (README, SPEC, CHANGELOG and
 * docs/*.md), rendered with GitHub-style heading ids, links rewritten to stay
 * inside the docs page, and a small full-text index for search.
 *
 * Pure functions only, so the tests can run them without a browser.
 */
import { Marked, type Tokens } from "marked";
import { codeHtml, esc } from "../components/util";

export const REPO = "https://github.com/shubhamcodess/qfl";

export interface DocDef { slug: string; title: string; group: string; path: string }

/** Every page of the docs, in reading order. `path` is relative to the repository root. */
export const DOC_LIST: DocDef[] = [
  { slug: "overview", title: "Overview", group: "Start here", path: "README.md" },
  { slug: "getting-started", title: "Getting started", group: "Start here", path: "docs/GETTING_STARTED.md" },
  { slug: "guide", title: "Library guide", group: "Guides", path: "docs/GUIDE.md" },
  { slug: "integration", title: "Integration", group: "Guides", path: "docs/INTEGRATION.md" },
  { slug: "spec", title: "Digest specification", group: "Reference", path: "SPEC.md" },
  { slug: "architecture", title: "Architecture", group: "Reference", path: "docs/ARCHITECTURE.md" },
  { slug: "benchmarks", title: "Benchmarks", group: "Evidence", path: "docs/BENCHMARKS.md" },
  { slug: "evals", title: "Evals", group: "Evidence", path: "docs/EVALS.md" },
  { slug: "research", title: "Research", group: "Evidence", path: "docs/RESEARCH.md" },
  { slug: "releasing", title: "Releasing", group: "Project", path: "docs/RELEASING.md" },
  { slug: "changelog", title: "Changelog", group: "Project", path: "CHANGELOG.md" },
];

/** Inline Markdown to plain text: code ticks, emphasis, links and tags removed. */
export function plainInline(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>\n]+>/g, (m) => (/^<\/?[a-z][\w-]*(\s[^>]*)?>$/i.test(m) ? "" : m))
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*|__|\*/g, "")
    .trim();
}

/** GitHub's heading id: lower case, punctuation dropped, each space a hyphen. */
export function slugify(text: string): string {
  return plainInline(text).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

/** Hands out ids the way GitHub does when two headings share a name: x, x-1, x-2. */
function idMaker(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = slugify(text) || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}-${n}`;
  };
}

function resolvePath(from: string, rel: string): string {
  const parts = from.split("/").slice(0, -1);
  for (const seg of rel.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts.join("/");
}

export function docHref(slug: string, anchor?: string): string {
  return anchor ? `#/${slug}/${anchor}` : `#/${slug}`;
}

/**
 * Where a link in a doc should go. Links to another doc stay on this page,
 * other repository files open on GitHub, and only http, https and mailto
 * links leave the site.
 */
export function rewriteHref(href: string, from: DocDef): { href: string; external: boolean } {
  const h = href.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(h)) {
    if (/^https?:/i.test(h)) return { href: h, external: true };
    if (/^mailto:/i.test(h)) return { href: h, external: false };
    return { href: "#", external: false };
  }
  if (h.startsWith("#")) return { href: docHref(from.slug, h.slice(1)), external: false };
  const [p, frag] = h.split("#", 2);
  const target = resolvePath(from.path, p);
  const doc = DOC_LIST.find((d) => d.path === target);
  if (doc) return { href: docHref(doc.slug, frag), external: false };
  return { href: `${REPO}/blob/main/${target}${frag ? `#${frag}` : ""}`, external: true };
}

const attr = (s: string) => esc(s).replace(/"/g, "&quot;");
const HIGHLIGHT = /^(js|javascript|mjs|ts|typescript|tsx|py|python)$/i;

export interface Heading { depth: number; text: string; id: string }
export interface RenderedDoc { html: string; headings: Heading[] }

export function renderDoc(def: DocDef, md: string): RenderedDoc {
  const headings: Heading[] = [];
  const nextId = idMaker();
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, t: Tokens.Heading) {
        const id = nextId(t.text);
        const inner = this.parser.parseInline(t.tokens);
        headings.push({ depth: t.depth, text: plainInline(t.text), id });
        const anchor = t.depth > 1
          ? `<a class="hd-anchor" href="${attr(docHref(def.slug, id))}" aria-label="Link to this section">#</a>`
          : "";
        return `<h${t.depth} id="${attr(id)}">${inner}${anchor}</h${t.depth}>\n`;
      },
      link(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, t: Tokens.Link) {
        const inner = this.parser.parseInline(t.tokens);
        const r = rewriteHref(t.href, def);
        const ext = r.external ? ` target="_blank" rel="noopener noreferrer"` : "";
        return `<a href="${attr(r.href)}"${ext}>${inner}</a>`;
      },
      image(t: Tokens.Image) {
        return esc(t.text);
      },
      // The README opens with GitHub-only decoration (header art, badges, buttons).
      // Raw HTML is dropped as a block and shown as text inline, never run.
      html(t: Tokens.HTML | Tokens.Tag) {
        if (t.block) return "";
        return /^<br\s*\/?>$/i.test(t.text.trim()) ? "<br>" : esc(t.text);
      },
      // GitHub alerts: a quote that opens with [!NOTE], [!TIP], [!IMPORTANT],
      // [!WARNING] or [!CAUTION] becomes a labelled callout.
      blockquote(this: { parser: { parse(t: Tokens.Generic[]): string } }, t: Tokens.Blockquote) {
        const body = this.parser.parse(t.tokens);
        const m = /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/.exec(body);
        if (!m) return `<blockquote>\n${body}</blockquote>\n`;
        const kind = m[1].toLowerCase();
        const label = kind[0].toUpperCase() + kind.slice(1);
        return `<div class="callout callout-${kind}"><p class="callout-title">${label}</p>\n<p>${body.slice(m[0].length)}</div>\n`;
      },
      code(t: Tokens.Code) {
        const lang = (t.lang ?? "").split(/\s/)[0];
        const body = HIGHLIGHT.test(lang) ? codeHtml(t.text) : esc(t.text);
        return `<div class="doc-code"><div class="doc-code-bar"><span>${esc(lang || "text")}</span>` +
          `<button class="doc-copy" type="button">Copy</button></div><pre><code>${body}</code></pre></div>\n`;
      },
    },
  });
  const parsed = marked.parse(md, { async: false }) as string;
  // A page whose own title was GitHub-only HTML (the README) still gets a title.
  const titled = headings.some((h) => h.depth === 1) ? parsed : `<h1 class="doc-title">${esc(def.title)}</h1>\n${parsed}`;
  const html = titled
    .replace(/<table>/g, `<div class="doc-table"><table>`)
    .replace(/<\/table>/g, "</table></div>");
  return { html, headings };
}

export interface Section { slug: string; docTitle: string; id: string; heading: string; text: string }

/**
 * Splits each doc at its headings for search. Ids come from the same counter
 * as the renderer, in the same order, so a result lands on the right heading.
 */
export function buildIndex(sources: Record<string, string>): Section[] {
  const out: Section[] = [];
  for (const def of DOC_LIST) {
    const md = sources[def.slug];
    if (md == null) continue;
    const nextId = idMaker();
    let cur: Section = { slug: def.slug, docTitle: def.title, id: "", heading: def.title, text: "" };
    const lines: string[] = [];
    const flush = () => {
      cur.text = lines.join(" ")
        .replace(/<[^>]+>/g, " ")
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[`*|>#]/g, " ")
        .replace(/-{3,}/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (cur.text || cur.id) out.push(cur);
      lines.length = 0;
    };
    let fence = "";
    for (const line of md.split("\n")) {
      const f = line.match(/^\s*(```|~~~)/);
      if (f) { fence = fence ? (line.trim().startsWith(fence) ? "" : fence) : f[1]; lines.push(line.replace(/```|~~~\w*/g, "")); continue; }
      const m = !fence && line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (m) {
        flush();
        const id = nextId(m[2]);
        cur = { slug: def.slug, docTitle: def.title, id: m[1].length === 1 ? "" : id, heading: m[1].length === 1 ? def.title : plainInline(m[2]), text: "" };
        continue;
      }
      lines.push(line);
    }
    flush();
  }
  return out;
}

export interface Hit { section: Section; score: number; snippet: string }

export function search(index: Section[], query: string, limit = 12): Hit[] {
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 0);
  if (!terms.length) return [];
  const hits: Hit[] = [];
  for (const s of index) {
    const head = s.heading.toLowerCase();
    const body = s.text.toLowerCase();
    if (!terms.every((t) => head.includes(t) || body.includes(t))) continue;
    let score = 0;
    for (const t of terms) {
      if (head.includes(t)) score += head.split(/[^\p{L}\p{N}]+/u).includes(t) ? 12 : 8;
      if (s.docTitle.toLowerCase().includes(t)) score += 2;
      score += Math.min(body.split(t).length - 1, 6);
    }
    hits.push({ section: s, score, snippet: snippet(s.text, terms) });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

function snippet(text: string, terms: string[]): string {
  const low = text.toLowerCase();
  const at = Math.min(...terms.map((t) => { const i = low.indexOf(t); return i < 0 ? Infinity : i; }));
  if (!Number.isFinite(at)) return text.slice(0, 140) + (text.length > 140 ? "…" : "");
  let start = Math.max(0, at - 50);
  if (start > 0) start = text.indexOf(" ", start) + 1 || start;
  let end = Math.min(text.length, at + 110);
  if (end < text.length) end = text.lastIndexOf(" ", end) > at ? text.lastIndexOf(" ", end) : end;
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

/** Escapes a snippet and marks each search term in it. */
export function markTerms(text: string, query: string): string {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return esc(text);
  const re = new RegExp(terms.join("|"), "gi");
  let out = "";
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (!m[0]) continue;
    out += esc(text.slice(last, m.index)) + `<mark>${esc(m[0])}</mark>`;
    last = (m.index ?? 0) + m[0].length;
  }
  return out + esc(text.slice(last));
}
