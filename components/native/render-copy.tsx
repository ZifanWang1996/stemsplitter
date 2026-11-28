export function renderCopy(text: string) {
  return text.split(/(\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*\n]+\*\*|~~[^~\n]+~~)/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link && /^(?:\/(?![\\/])|#|https?:\/\/|mailto:)/i.test(link[2])) {
      return <a key={index} href={link[2]}>{link[1]}</a>;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) return <del key={index}>{part.slice(2, -2)}</del>;
    return part;
  });
}
