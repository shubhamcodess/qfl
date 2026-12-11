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
  /** Other research products from the lab, listed in the footer. */
  projects: [
    { name: "QFL", note: "Quiet-fault lint for code-mode agents", href: "./" },
    { name: "The Blind Script", note: "The paper behind QFL", href: "https://github.com/shubhamcodess/codemode-quiet-faults" },
  ],
};

export const LINKS = {
  repo: "https://github.com/shubhamcodess/qfl",
  quickStart: "https://github.com/shubhamcodess/qfl#quick-start",
  guide: "https://github.com/shubhamcodess/qfl/blob/main/docs/GUIDE.md",
  paperPdf: "https://github.com/shubhamcodess/codemode-quiet-faults/blob/main/paper/main.pdf",
  paperRepo: "https://github.com/shubhamcodess/codemode-quiet-faults",
};
