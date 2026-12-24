import config from '../lib/site-config.json';

const limit = new Map();
const tokenFields = new Set(['tool', 'tool_id', 'format', 'input_format', 'output_format', 'track', 'source', 'plan', 'offer_id', 'variant', 'moment', 'sample_code', 'event_source', 'cta', 'action']);
const numberFields = new Set(['duration', 'duration_ms', 'duration_seconds', 'elapsed_ms', 'input_count', 'count', 'file_size', 'size_bytes']);
const campaignFields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
const marked = (value) => value === true || value === 1 || /^(true|1)$/i.test(String(value).trim());
const reply = (status, body, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export async function collectEvent(request, env) {
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' }, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return reply(403, { error: 'cross_origin' });
  const mode = config.runtimePrivacy?.analytics ?? 'aggregate';
  if (mode === 'none' || !env.DB) return reply(503, { error: 'measurement_unavailable' });
  const visitor = request.headers.get('x-shipsite-qa-visit')?.slice(0, 96) || request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  for (const [key, entry] of limit) if (entry.until <= now) limit.delete(key);
  const entry = limit.get(visitor) ?? { count: 0, until: now + 60000 };
  if (entry.count >= 120 || (!limit.has(visitor) && limit.size >= 4096)) return reply(429, { error: 'rate_limited' }, { 'Retry-After': '60' });
  entry.count++;
  limit.set(visitor, entry);

  let event;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400, { error: 'invalid_event' });
    const decoder = new TextDecoder();
    let raw = '', bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return reply(413, { error: 'payload_too_large' });
      }
      raw += decoder.decode(value, { stream: true });
    }
    event = JSON.parse(raw + decoder.decode());
  } catch {
    return reply(400, { error: 'invalid_event' });
  }
  const { name, path, props: rawProps, sid: rawSid } = event ?? {};
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{1,39}$/.test(name) || ['purchase', 'refund', 'paid_task', 'checkout_started', 'checkout_completed', 'checkout_expired', 'payment_failed'].includes(name) || typeof path !== 'string' || !/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]*$/i.test(path) || path.length > 180) return reply(400, { error: 'invalid_event' });
  const sid = mode === 'session' && typeof rawSid === 'string' && /^[0-9a-f]{16}$/.test(rawSid) ? rawSid : null;
  if (mode === 'session' && !sid) return reply(400, { error: 'invalid_session' });
  const input = rawProps && typeof rawProps === 'object' && !Array.isArray(rawProps) ? rawProps : {};
  const props = {};
  for (const [key, value] of Object.entries(input)) {
    if ((tokenFields.has(key) || (name === 'page_view' && campaignFields.includes(key))) && typeof value === 'string' && /^[a-z0-9][a-z0-9_. -]{0,63}$/i.test(value)) props[key] = value;
    if (numberFields.has(key) && Number.isFinite(value) && value >= 0) props[key] = value;
  }
  // Studio counts arrivals from the kit's first page_view in this tab.
  if (name === 'page_view' && input.entrance === true) props.entrance = true;
  if (name === 'page_view' && typeof input.site_version_id === 'string' && /^ver_[a-z0-9-]{1,59}$/i.test(input.site_version_id)) props.site_version_id = input.site_version_id;
  if (request.headers.has('x-shipsite-qa-visit') || marked(request.headers.get('x-shipsite-probe')) || ['probe', 'synthetic', 'test', 'self_test', 'own_or_test', 'ownOrTest', 'qa_probe', 'is_test'].some((key) => marked(input[key])) || /^(test|sandbox)$/i.test(String(input.mode)) || /^(probe|smoke|deploy_probe)_/.test(name)) props.probe = 1;
  const id = 'evt_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    await env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, name, path, JSON.stringify(props), new Date(now).toISOString(), sid).run();
    return reply(200, { ok: true });
  } catch (error) {
    console.error('Event insert failed', error?.message);
    return reply(503, { error: 'measurement_unavailable' });
  }
}
