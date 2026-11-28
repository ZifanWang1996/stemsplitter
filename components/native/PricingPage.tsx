import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { SectionCopy } from './SectionCopy';
import { PlanCards } from './PlanCards';
import { renderCopy } from './render-copy';
import { uiStringsFor } from '../../lib/ui-strings';

export function PricingPage({config, content}: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  return <><SiteHeader config={config}/><main id="main" className="wrap interior pricing-page">
    <div className="interior-heading"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText ?? '')}</p></div>
    {content.sections.map(section => <section id={section.id} key={section.id} className="pricing-section">
      <h2>{section.title}</h2>
      {section.id === 'plans' ? <><p>{renderCopy(section.body)}</p><PlanCards items={section.items ?? []} ctas={content.ctas} t={t}/></> : <div className={section.table ? undefined : 'reading'}><SectionCopy section={section}/>
        {section.table && <><div className="comparison-scroll"><table>{section.table.caption && <caption>{section.table.caption}</caption>}<thead><tr><th scope="col">{t.planFeature}</th>{section.table.columns.map(header => <th key={header} scope="col">{renderCopy(header)}</th>)}</tr></thead><tbody>
          {section.table.rows.map((row, index) => <tr key={index}>{row.cells.map((cell, column) => column ? <td key={column}>{renderCopy(cell)}</td> : <th key={column} scope="row">{renderCopy(cell)}</th>)}</tr>)}
        </tbody></table></div>{section.table.lastCheckedAt && <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt.slice(0, 10)}</time>}</>}
        {section.id === 'faq' && content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer)}</p></details>)}
      </div>}
    </section>)}
  </main><SiteFooter config={config}/></>;
}
