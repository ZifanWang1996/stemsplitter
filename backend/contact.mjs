const maxBytes = 24576;
const windowMs = 10 * 60 * 1000;
const encoder = new TextEncoder();

function json(status, body, extraHeaders = {}) {
  return Response.json(body, {status, headers: {'Cache-Control': 'no-store', ...extraHeaders}});
}

async function readFields(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('missing_body');
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let size = 0, text = '';
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('body_too_large');
      text += decoder.decode(value, {stream: true});
    }
    text += decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  const fields = JSON.parse(text);
  return fields && typeof fields === 'object' && !Array.isArray(fields) ? fields : {};
}

export async function contact(request, env) {
  if (request.method !== 'POST') return json(405, {error: 'method_not_allowed'}, {Allow: 'POST'});
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, {error: 'invalid_origin'});
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return json(415, {error: 'expected_json'});
  let fields;
  try { fields = await readFields(request); }
  catch { return json(400, {error: 'invalid_body'}); }
  const email = typeof fields.email === 'string' ? fields.email.trim() : '';
  const message = typeof fields.message === 'string' ? fields.message.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || !message || message.length > 6000) return json(400, {error: 'invalid_fields'});
  const name = typeof fields.name === 'string' ? fields.name.trim().slice(0, 120) : '';
  if (!env.DB) return json(503, {error: 'contact_unavailable'});
  const now = Date.now();
  const windowId = Math.floor(now / windowMs);
  const qa = env.SHIPSITE_ENVIRONMENT === 'preview' && request.headers.get('x-shipsite-qa-visit');
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${windowId}:${qa ? `qa:${qa}` : `ip:${address}`}`));
  const visitor = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const [, result] = await env.DB.batch([
      env.DB.prepare('DELETE FROM contact_rate_limits WHERE window_id < ?').bind(windowId - 1),
      env.DB.prepare(`INSERT INTO contact_rate_limits (visitor, window_id, attempts) VALUES (?, ?, 1)
        ON CONFLICT(visitor, window_id) DO UPDATE SET attempts = attempts + 1 WHERE attempts < 5`).bind(visitor, windowId),
    ]);
    if (!result.meta.changes) return json(429, {error: 'rate_limited'}, {'Retry-After': String(Math.ceil(((windowId + 1) * windowMs - now) / 1000))});
    const id = `msg_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
    await env.DB.prepare('INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)')
      .bind(id, '/contact/', JSON.stringify({name, email, message}), new Date(now).toISOString()).run();
    return json(201, {ok: true, id});
  } catch {
    console.error('contact_store_failed');
    return json(503, {error: 'contact_unavailable'});
  }
}
