import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { renderCopy } from './render-copy';
import { SectionCopy } from './SectionCopy';
import { uiStringsFor } from '../../lib/ui-strings';

export function TermsPage({ config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return <><SiteHeader config={config}/><main id="main" className="wrap interior terms-page">
    <div className="interior-heading"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText ?? '')}</p></div>
    <div className="terms-layout"><nav aria-label={t.termsContents}><ul>{content.sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ul></nav>
      <article className="prose-stack">{content.sections.map(section => <section className="prose-stack" key={section.id} id={section.id}><h2>{section.title}</h2><SectionCopy section={section}/></section>)}<a className="quiet" href="/">{t.openSplitter}</a></article>
    </div>
  </main><SiteFooter config={config}/></>;
}
