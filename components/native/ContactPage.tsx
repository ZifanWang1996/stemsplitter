import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { renderCopy } from './render-copy';
import { SectionCopy } from './SectionCopy';
import { ContactForm } from './ContactForm';
import { uiStringsFor } from '../../lib/ui-strings';

export function ContactPage({ config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return <><SiteHeader config={config}/><main id="main" className="wrap interior contact-page">
    <div className="interior-heading"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText ?? '')}</p></div>
    <div className="contact-layout"><ContactForm t={t}/><div className="support-notes">
      {content.sections.map(section => <section key={section.id} id={section.id} className="prose-stack"><h2>{section.title}</h2><SectionCopy section={section}/></section>)}
      <a className="quiet" href="/">{t.openSplitter}</a>
    </div></div>
  </main><SiteFooter config={config}/></>;
}
