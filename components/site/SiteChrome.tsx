'use client';

import { useEffect, useState } from 'react';
import { SiteEvents } from '../SiteEvents';
import { privacySignal } from '../../lib/shipsite-events';
import { usePathname } from 'next/navigation';
import type { SiteConfig } from '../../lib/site-config';

function normalizeRoutePath(path: string) {
  return path.replace(/\/+$/, '') || '/';
}
import { uiStringsFor } from '../../lib/ui-strings';

// Homepage preferences persist a choice and reload. Never infer consent from a visit.
function ConsentedHomeEvents() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production' || privacySignal()) return;
    try {
      setAllowed(window.localStorage.getItem('stem-analytics-choice') === 'allow');
    } catch { /* Unavailable preferences leave optional measurement off. */ }
  }, []);
  return allowed ? <SiteEvents /> : null;
}

function Brand({ config }: { config: SiteConfig }) {
  return <a className="site-brand" href="/">
    {config.brandLogo && <img src={config.brandLogo} width={32} height={32} alt="" />}
    <span>{config.brandName}</span>
  </a>;
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const current = normalizeRoutePath(currentPath ?? pathname ?? "/");
  const links = config.nav ?? [];
  const action = links.find(link => normalizeRoutePath(link.href) === '/');
  return <>
    {pathname === '/' && <ConsentedHomeEvents />}
    <a className="site-skip" href="#main">{t.skip}</a>
    <header className="site-header">
      <div className="wrap header-row">
        <Brand config={config} />
        <nav aria-label={t.navigation} className="site-nav">
          {links.filter(link => link !== action).map(link => <a key={link.href} href={link.href} aria-current={normalizeRoutePath(link.href) === current ? 'page' : undefined}>{link.label}</a>)}
          {action && <a className="header-action" href={action.href} aria-current={current === '/' ? 'page' : undefined}>{action.label}</a>}
        </nav>
      </div>
    </header>
  </>;
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  return <footer className="site-footer"><div className="wrap footer-grid">
    <div><Brand config={config} />{config.footerNote && <p>{config.footerNote}</p>}</div>
    <nav className="footer-groups" aria-label={t.footerNavigation}>{config.footerGroups?.map(group => <div key={group.title}>
      <h2>{group.title}</h2>
      <ul>{group.links.map(link => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul>
    </div>)}</nav>
    <a className="site-credit" href="https://shipsite.ai">{t.shipsite}</a>
  </div></footer>;
}
