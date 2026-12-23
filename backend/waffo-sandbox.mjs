import { verifyWebhook } from '@waffo/pancake-ts';

// Waffo's public sandbox verification key from @waffo/pancake-ts 0.29.0.
// Pin it explicitly because SDK test mode still accepts a generic environment
// override, which could be configured with the production key.
const sandboxPublicKey = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxnmRY6yMMA3lVqmAU6ZG
b1sjL/+r/z6E+ZjkXaDAKiqOhk9rpazni0bNsGXwmftTPk9jy2wn+j6JHODD/WH/
SCnSfvKkLIjy4Hk7BuCgB174C0ydan7J+KgXLkOwgCAxxB68t2tezldwo74ZpXgn
F49opzMvQ9prEwIAWOE+kV9iK6gx/AckSMtHIHpUesoPDkldpmFHlB2qpf1vsFTZ
5kD6DmGl+2GIVK01aChy2lk8pLv0yUMu18v44sLkO5M44TkGPJD9qG09wrvVG2wp
OTVCn1n5pP8P+HRLcgzbUB3OlZVfdFurn6EZwtyL4ZD9kdkQ4EZE/9inKcp3c1h4
xwIDAQAB
-----END PUBLIC KEY-----`;

// Offline building block only. Free-first does not mount a payment route.
// Pass the exact body text from the request, not reserialized JSON.
export function verifyWaffoSandboxWebhook(rawBody, signature) {
  if (typeof rawBody !== 'string' || !rawBody || typeof signature !== 'string' || !signature) {
    throw new Error('Missing Waffo webhook body or signature');
  }
  return verifyWebhook(rawBody, signature, { environment: 'test', publicKey: sandboxPublicKey });
}
