import { siteConfig } from "@/lib/site-config";
import { recipeStyles } from "@/components/native/recipe-styles";
import { staticAssetHref } from "@/lib/static-assets";
import { Brand, Footer, Header, Section } from "@/components/Layout";
import "./frame.css";
import "./globals.css";

// Why this file exists at all.
//
// The generated site's root layout returns `children` untouched: PageRenderer
// owns <html>/<head> so every authored route can carry its own metadata. That
// works for every route the engine writes — and left exactly one hole. Next's
// built-in not-found page is NOT an authored route: with no app/not-found.tsx
// it renders Next's own minimal <div> shell, which never emits <html> at all.
// `output: "export"` then writes that shell to dist/404.html, dist/404/index.html
// and dist/_not-found/index.html, and axe reports `html-has-lang (serious)` on
// /404/ and /_not-found/ for EVERY generated site — a defect no source patch
// can reach, because the routes have no source file and the shell is pinned.
// Evidence (2026-08-13): prj_3c0d368f-7e0 and prj_464d82e0-ccd each burned
// three gate rounds on this pair and could never have converged.
//
// So the not-found page renders the full document itself, exactly as
// PageRenderer does, with the site's own language on <html>.
//
// This file is a pinned platform shell (shared/source-patch.ts): route
// authoring must never rewrite it.

type NotFoundCopy = { title: string; heading: string; body: string; home: string; skip: string; menu: string };

// The public site is English only. Use the English 404 navigation and metadata.
const NOT_FOUND_COPY: Record<string, NotFoundCopy> = {
  en: { title: "Page not found", heading: "Page not found", body: "The page you asked for does not exist or has moved.", home: "Back to home", skip: "Skip to content", menu: "Menu" },
};

// axe checks html-lang-valid as well as html-has-lang, so an unusable value in
// the stored config must not reach the attribute: fall back to English rather
// than emit a tag no BCP-47 parser accepts.
function documentLanguage(raw: string): string {
  const value = (raw || "").trim();
  return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(value) ? value : "en";
}

function notFoundCopy(language: string): NotFoundCopy {
  const base = language.toLowerCase().split("-")[0];
  return NOT_FOUND_COPY[base] ?? NOT_FOUND_COPY.en;
}

// Without this, Next injects the root layout's platform-default metadata
// ("Shipsite Generated Site") into the 404 document — the one page of a
// customer's site that would name the factory instead of the brand. Every
// authored route overrides it through generateMetadata; this route has none.
export const metadata = {
  title: `${notFoundCopy(documentLanguage(siteConfig.language)).title} — ${siteConfig.brandName}`,
  description: notFoundCopy(documentLanguage(siteConfig.language)).body,
};

export default function NotFound() {
  const language = documentLanguage(siteConfig.language);
  const copy = notFoundCopy(language);
  const recipeStylesHref = staticAssetHref(recipeStyles);
  const links = siteConfig.nav.filter((item) => item.href !== "/").slice(0, 8);
  const groups = (siteConfig.footerGroups ?? []).filter((group) => group.links?.length);
  return (
    <html lang={language}>
      <head>
        <meta charSet="utf-8" />
        <title>{`${copy.title} — ${siteConfig.brandName}`}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* A 404 is never indexable; links on it still are. */}
        <meta name="robots" content="noindex, follow" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {/* Next serializes this tree into every page's React data, so the
            recipe is linked as the same cached file PageRenderer links
            (Beat Maker, 2026-11-18). The page's look is the site's; its
            geometry is the layout kit's (app/frame.css). */}
        {recipeStyles ? (recipeStylesHref ? <link rel="stylesheet" href={recipeStylesHref} /> : <style data-shipsite-sheet="recipe" dangerouslySetInnerHTML={{ __html: recipeStyles }} />) : null}
      </head>
      <body>
        {/* The 404 wears the site's chrome: the kit's header and footer with the site's brand, nav and footer
            groups, painted by app/frame.css and the site's app/globals.css (Key Finder, 2026-12-11: a bare
            <header> and an unstyled list). The site may render its own SiteHeader and SiteFooter here instead. */}
        <Header
          brand={<Brand name={siteConfig.brandName} logo={siteConfig.brandLogo ? <img src={siteConfig.brandLogo} alt="" width={28} height={28} /> : null} />}
          menuLabel={copy.menu}
          links={links.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        />
        <main id="main">
          <Section id="not-found" title={copy.heading} level={1} lead={copy.body}>
            <p><a className="ss-primary" href="/">{copy.home}</a></p>
          </Section>
        </main>
        <Footer>
          {groups.map((group) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>{group.links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul>
            </div>
          ))}
        </Footer>
      </body>
    </html>
  );
}
