'use client';

import { useState } from 'react';
import type { UiStrings } from '../../lib/ui-strings';
import { renderCopy } from './render-copy';

type PlanItem = { title: string; body: string };

export function PlanCards({items, ctas, t}: {
  items: PlanItem[];
  ctas: {href: string; label: string}[];
  t: UiStrings;
}) {
  const [yearly, setYearly] = useState(false);
  const free = items.slice(0, 1);
  const monthly = items.filter(item => item !== items[0] && !item.body.includes('Billed'));
  const annual = items.filter(item => item.body.includes('Billed'));
  const card = (item: PlanItem, isFree: boolean) => {
    const [price, ...description] = item.body.split('. ');
    const headline = price.match(/^\$[\d.]+(?:\/month)?/)?.[0] ?? price;
    return <article className="plan-card" key={item.title}>
      <h3>{renderCopy(item.title)}</h3>
      <p className="plan-price">{renderCopy(headline)} <small>{renderCopy(price.slice(headline.length).trim())}</small></p>
      {description.length > 0 && <p>{renderCopy(description.join('. '))}</p>}
      {isFree && ctas.map(cta => <a key={cta.href} className="button primary" href={cta.href}>{cta.label}</a>)}
    </article>;
  };
  return <>
    <p>{t.planComingSoon}</p>
    <div className="billing-switch" role="group" aria-label={t.billingPeriod}>
      <button type="button" className="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>{t.billingMonthly}</button>
      <button type="button" className="button" aria-pressed={yearly} onClick={() => setYearly(true)}>{t.billingYearly}</button>
    </div>
    <div className="plan-grid" hidden={yearly}>{[...free, ...monthly].map(item => card(item, item === items[0]))}</div>
    <div className="plan-grid" hidden={!yearly}>{[...free, ...annual].map(item => card(item, item === items[0]))}</div>
  </>;
}
