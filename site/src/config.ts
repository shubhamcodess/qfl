/**
 * Site-wide settings. The lab entry is where QFL hangs off a parent lab site:
 * it shows as "<lab> / QFL" in the header and as the lab's project list in the
 * footer. Change these once the lab site exists; nothing else needs editing.
 */
export const LAB = {
  /** Shown before "/ QFL" in the header and in the footer. */
  name: "Shubham Prakash",
  /** Where the lab name links. Swap for the lab site's address. */
  href: "https://github.com/shubhamcodess",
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
  quickStart: "https://github.com/shubhamcodess/qfl#quick-start",
  guide: "https://github.com/shubhamcodess/qfl/blob/main/docs/GUIDE.md",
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
  tarball: "https://github.com/shubhamcodess/qfl/releases/download/v1.0.0/qfl-core-1.0.0.tgz",
  release: "https://github.com/shubhamcodess/qfl/releases/tag/v1.0.0",
};

export const installCommand = () =>
  PACKAGE.published ? `npm install ${PACKAGE.name}` : `npm install ${PACKAGE.tarball}`;

const GH = "https://github.com/shubhamcodess/qfl";
const PAPER = "https://github.com/shubhamcodess/codemode-quiet-faults";
export const DOCS = {
  readme: `${GH}#readme`,
  start: `${GH}/blob/main/docs/GETTING_STARTED.md`,
  guide: `${GH}/blob/main/docs/GUIDE.md`,
  integration: `${GH}/blob/main/docs/INTEGRATION.md`,
  spec: `${GH}/blob/main/SPEC.md`,
  architecture: `${GH}/blob/main/docs/ARCHITECTURE.md`,
  benchmarks: `${GH}/blob/main/docs/BENCHMARKS.md`,
  evals: `${GH}/blob/main/docs/EVALS.md`,
  research: `${GH}/blob/main/docs/RESEARCH.md`,
  changelog: `${GH}/blob/main/CHANGELOG.md`,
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
