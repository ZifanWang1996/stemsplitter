import { SiteFooter, SiteHeader } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { NativeRouteProps } from './registry';
import { renderCopy } from './render-copy';
import { SeparateSong } from './SeparateSong';

export function HomePage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const introEnd = content.heroText.indexOf('. ');
  const lead = introEnd === -1 ? content.heroText : content.heroText.slice(0, introEnd + 1);
  const note = introEnd === -1 ? '' : content.heroText.slice(introEnd + 2);
  return <>
    <SiteHeader config={config} />
    <main id="main">
      <div className="wrap rehearsal-entrance">
        <div className="entrance-intro"><h1>{content.h1}</h1><p className="lead">{renderCopy(lead)}</p></div>
        <div className="entrance-tool"><SeparateSong t={t} /></div>
        <img className="entrance-photo" src="/images/entrance.jpg" width={560} height={224} alt={t.entranceAlt} />
      </div>
      <div className="home-guide">
        <div className="wrap entrance-note"><p className="reading">{t.lastUpdated} <time dateTime="2026-11-28">{new Intl.DateTimeFormat(config.language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-11-28'))}</time></p></div>
        <div className="wrap entrance-note"><p className="reading">Have a backing track already? <a href="/practice-loop/">Loop a section and slow it down</a> without splitting again.</p></div>
        {note && <div className="wrap entrance-note"><p className="reading">{renderCopy(note)}</p></div>}
        {content.sections.map(section => <section className="wrap rehearsal-section" key={section.id} id={section.id}>
          <div className="reading"><h2>{section.title}</h2><p>{renderCopy(section.body)}</p>
            {section.steps && <ol>{section.steps.map(step => <li key={step.title}><strong>{step.title}</strong><p>{renderCopy(step.body)}</p></li>)}</ol>}
            {section.items && <dl>{section.items.map(item => <div key={item.title}><dt>{item.title}</dt><dd>{renderCopy(item.body)}</dd></div>)}</dl>}
            {section.id === 'tool' && content.ctas.map(cta => <a className="quiet" key={cta.label} href={cta.href}>{cta.label}</a>)}
          </div>
        </section>)}
        {!!content.faq?.length && <section className="wrap rehearsal-section"><div className="reading"><h2>{t.faq}</h2>{content.faq.map(item => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer)}</p></details>)}</div></section>}
      </div>
    </main>
    <SiteFooter config={config} />
  </>;
}

