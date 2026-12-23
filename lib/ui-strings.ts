// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
  toolTitle: "Separate your song",
  toolHint: "MP3 or WAV. Your song stays on this device.",
  lastUpdated: "Last updated",
  drop: "Drop a song here",
  formats: "MP3 or WAV",
  choose: "Choose file",
  missing: "Add a song to separate",
  change: "Change song",
  free: "Free on this device",
  decode: "Reading your song",
  loading: "Loading the separation model",
  loadExample: "Try a 6-second example",
  exampleCredit: "“Let’s Go Fishin’” by Karissa Hobbs",
  exampleFailed: "The example couldn’t load. Try it again or choose your own file.",
  modelSize: "First run downloads about 81 MB.",
  modelStep: "Load model",
  separating: "Separating your tracks",
  segmentsDone: "segments separated",
  estimatedLeft: "estimated remaining",
  splitStep: "Separate tracks",
  finishing: "Preparing your WAV files",
  exportStep: "Prepare WAVs",
  progress: "Overall progress",
  cancel: "Cancel",
  cancelled: "Separation stopped. Your song is still here.",
  retry: "Retry separation",
  invalid: "This file couldn't be read. Choose a playable MP3 or WAV.",
  failed: "Couldn't separate this song. Keep this tab open and try again.",
  playFailed: "Playback couldn't start. Try again or open a saved WAV.",
  ready: "Your tracks are ready",
  listen: "Listen to",
  original: "Original",
  vocals: "Vocals",
  backing: "Instrumental backing",
  exportBacking: "Export instrumental WAV",
  exportVocals: "Export vocals WAV",
  position: "Song position",
  play: "Play",
  pause: "Pause",
  skip: "Skip to main content",
  navigation: "Main navigation",
  footerNavigation: "Footer navigation",
  entranceAlt: "Singer rehearsing at a microphone",
  menu: "Menu",
  signIn: "Sign in",
  rehearsalPhoto: "A musician holding a guitar for rehearsal",
  sending: "Sending your message…",
  contactRate: "Too many messages. Please try again later.",
  contactSent: "Your message was sent.",
  replyEmail: "Your email",
  message: "Message",
  sendMessage: "Send message",
  contactError: "Your message wasn’t sent. Please try again.",
  openSplitter: "Open the song splitter",
  planComingSoon: "Cloud subscriptions are not available yet.",
  billingPeriod: "Billing period",
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  termsContents: "On this page",
  planFeature: "Feature",
  faq: "Frequently asked questions",
  shipsite: "Made with ShipSite",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
