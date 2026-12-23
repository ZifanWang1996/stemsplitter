import type { PageSection } from '../../lib/content';
import { renderCopy } from './render-copy';

export function SectionCopy({ section }: { section: PageSection }) {
  return <>
    {section.body && <p>{renderCopy(section.body)}</p>}
    {section.items?.length ? <dl>{section.items.map(item => <div key={item.title}><dt>{renderCopy(item.title)}</dt><dd>{renderCopy(item.body)}</dd></div>)}</dl> : null}
    {section.steps?.length ? <ol>{section.steps.map(step => <li key={step.title}><strong>{renderCopy(step.title)}</strong> {renderCopy(step.body)}</li>)}</ol> : null}
    {section.image && <figure><img src={section.image.src} alt={section.image.alt} loading="lazy" />{section.image.caption && <figcaption>{renderCopy(section.image.caption)}</figcaption>}</figure>}
  </>;
}
