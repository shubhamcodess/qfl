/**
 * Site-wide settings. The lab entry is where QFL hangs off a parent lab site:
 * it shows as "<lab> / QFL" in the header and as the lab's project list in the
 * footer. Change these once the lab site exists; nothing else needs editing.
 */
export const LAB = {
  /** Shown before "/ QFL" in the header and in the footer. */
  name: "Shubham Prakash",
  /** Where the lab name links. Swap for the lab site's address. */
  href: "https://shubhamcodess.github.io",
  /**
   * The lab card in the footer. Leave null to show the default card (the lab's
   * name and its projects). When the lab site exists, set a title, a line and
   * a link and the footer shows that instead.
   */
  card: null as null | { title: string; line: string; href: string; cta: string },
  /** Other research products from the lab, listed in the footer. */
  projects: [
    { name: "qfl", note: "Quiet-fault lint for code-mode agents", href: "./" },
    { name: "The Blind Script", note: "The paper behind qfl", href: "https://github.com/shubhamcodess/codemode-quiet-faults" },
  ],
};

export const LINKS = {
  repo: "https://github.com/shubhamcodess/qfl",
  quickStart: "docs/index.html#/overview/quick-start",
  guide: "docs/index.html#/guide",
  paperPdf: "https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf",
  paperRepo: "https://github.com/shubhamcodess/codemode-quiet-faults",
};

/**
 * The package. @qfl/core is not on npm yet, so the page installs from the
 * GitHub release and shows no npm link. When it is published, set published
 * to true: the hero and the install section switch to `npm install @qfl/core`
 * and show the npm link.
 */
export const PACKAGE = {
  name: "@qfl/core",
  version: "1.0.0",
  published: false,
  npm: "https://www.npmjs.com/package/@qfl/core",
  /** Shown only until the page has asked GitHub for the latest release. */
  tarball: "https://github.com/shubhamcodess/qfl/releases/download/v1.0.0/qfl-core-1.0.0.tgz",
  /** Always the newest release, so nothing here needs editing per version. */
  latest: "https://github.com/shubhamcodess/qfl/releases/latest",
  latestApi: "https://api.github.com/repos/shubhamcodess/qfl/releases/latest",
};

const GH = "https://github.com/shubhamcodess/qfl";
/** Pages of the docs site at docs/, which renders the repository's own Markdown. */
const D = "docs/index.html#";
const PAPER = "https://github.com/shubhamcodess/codemode-quiet-faults";
export const DOCS = {
  readme: `${D}/overview`,
  start: `${D}/getting-started`,
  guide: `${D}/guide`,
  integration: `${D}/integration`,
  spec: `${D}/spec`,
  architecture: `${D}/architecture`,
  benchmarks: `${D}/benchmarks`,
  evals: `${D}/evals`,
  research: `${D}/research`,
  changelog: `${D}/changelog`,
  releases: `${GH}/releases`,
  issues: `${GH}/issues`,
  contributing: `${GH}/blob/main/CONTRIBUTING.md`,
  conduct: `${GH}/blob/main/CODE_OF_CONDUCT.md`,
  support: `${GH}/blob/main/SUPPORT.md`,
  security: `${GH}/blob/main/SECURITY.md`,
  license: `${GH}/blob/main/LICENSE`,
  citation: `${GH}/blob/main/CITATION.cff`,
};

/** A first arXiv submission needs one endorsement; offers come in as a prefilled issue on the paper's repository. */
export const ENDORSE = {
  category: "cs.AI",
  href: `${PAPER}/issues/new?title=${encodeURIComponent("Offer to endorse The Blind Script on arXiv")}`,
};
