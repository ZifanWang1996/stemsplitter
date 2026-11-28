import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { renderCopy } from './render-copy';
import { SectionCopy } from './SectionCopy';
import { uiStringsFor } from '../../lib/ui-strings';

export function AboutPage({ config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return <><SiteHeader config={config}/><main id="main" className="wrap about-page">
    <div className="about-intro"><div><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText ?? '')}</p><a className="quiet" href="/">{t.openSplitter}</a></div>
      <img src="/images/chord.jpg" alt={t.rehearsalPhoto} width="1880" height="1201" />
    </div>
    {content.sections.map(section => <section key={section.id} className="about-notes" id={section.id}><h2>{section.title}</h2><div className="prose-stack"><SectionCopy section={section}/></div></section>)}
  </main><SiteFooter config={config}/></>;
}
