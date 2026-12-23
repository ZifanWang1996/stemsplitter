import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { renderCopy } from './render-copy';
import { SectionCopy } from './SectionCopy';
import { uiStringsFor } from '../../lib/ui-strings';

export function PrivacyPage({ config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return <><SiteHeader config={config}/><main id="main" className="wrap interior privacy-page">
    <div className="reading interior-heading"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText ?? '')}</p></div>
    <div className="reading privacy-notes">{content.sections.map(section => <section key={section.id} id={section.id} className="prose-stack"><h2>{section.title}</h2><SectionCopy section={section}/></section>)}<a className="quiet" href="/">{t.openSplitter}</a></div>
  </main><SiteFooter config={config}/></>;
}
