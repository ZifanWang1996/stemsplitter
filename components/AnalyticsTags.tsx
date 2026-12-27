"use client";

import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";
import { mayReport } from "../lib/shipsite-events";

type TagConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src: string; domain: string };
};

type Clarity = ((...args: unknown[]) => void) & { q?: IArguments[] };

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || !mayReport() || (window as Window & { __shipsiteConsent?: boolean }).__shipsiteConsent === false) return;
    const tags: TagConfig | undefined = siteConfig.analyticsTags;
    if (!tags) return;

    const browser = window as Window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: Clarity;
    };

    function load(vendor: string, src: string, bootstrap?: () => void, attributes?: Record<string, string>) {
      if (document.head.querySelector(`script[data-site-analytics="${vendor}"]`)) return;
      bootstrap?.();
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.setAttribute("data-site-analytics", vendor);
      for (const [name, value] of Object.entries(attributes ?? {})) script.setAttribute(name, value);
      document.head.appendChild(script);
    }

    const { ga4, clarity, gtm, cloudflare, plausible } = tags;
    if (ga4) {
      load("ga4", `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`, () => {
        const dataLayer = (browser.dataLayer ||= []);
        browser.gtag = function () { dataLayer.push(arguments); };
        browser.gtag("js", new Date());
        browser.gtag("config", ga4);
      });
    }
    if (clarity) {
      load("clarity", `https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`, () => {
        const queue: Clarity = function () { (queue.q ||= []).push(arguments); };
        browser.clarity ||= queue;
      });
    }
    if (gtm) {
      load("gtm", `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`, () => {
        (browser.dataLayer ||= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
      });
    }
    if (cloudflare) {
      load("cloudflare", "https://static.cloudflareinsights.com/beacon.min.js", undefined, {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }
    if (plausible?.src && plausible.domain) {
      load("plausible", plausible.src, undefined, { "data-domain": plausible.domain });
    }
  }, []);

  return null;
}
