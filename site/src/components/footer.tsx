import { GUIDES, REPO } from "@/lib/base.ts";

const LINKS = [["Guides", GUIDES], ["GitHub", REPO], ["Changelog", `${REPO}/blob/main/CHANGELOG.md`], ["Contribute", `${REPO}/blob/main/CONTRIBUTING.md`]];

export const Footer = () => (
  <footer className="page flex flex-wrap items-center justify-between gap-x-10 gap-y-3 pt-6 pb-8 text-small text-soft">
    <p>MIT licensed. Made by Cyril Kimbi.</p>
    <nav aria-label="Footer" className="-mx-2 flex flex-wrap">
      {LINKS.map(([name, href]) => <a key={name} href={href} className="px-2 py-2.5 hover:text-ink">{name}</a>)}
    </nav>
  </footer>
);
