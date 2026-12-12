/* ส่ง Web Push (คืนเงินประกัน v2 ส่วน จ · 11 ธ.ค. 2569) — ไม่ใช้ไลบรารีภายนอก (RFC 8291 aes128gcm + RFC 8292 VAPID ด้วย crypto ของ Node)
 * GET  /api/push → { publicKey }  (หน้าเว็บทั้งสองระบบใช้สมัครรับแจ้งเตือน · เปิด CORS)
 * POST /api/push ← Apps Script ระบบจอง { secret, jobs: [{ subs: [{endpoint, keys:{p256dh, auth}}], payload: {title, body, url, tag} }] }
 *      → { ok, results: [{ endpoint, status }] }  (404/410 = เครื่องนั้นเลิกรับแล้ว → Apps Script ลบออก)
 * Environment Variables (เจ้าของตั้งใน Vercel ด้วย tools/push-setup.mjs): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SECRET */
const crypto = require('crypto');

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(String(s || ''), 'base64url');
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));

/** เข้ารหัส payload สำหรับเครื่องผู้รับ (RFC 8291) — record เดียว */
function encrypt(text, p256dh, auth) {
  const uaPub = unb64u(p256dh), authSecret = unb64u(auth);
  if (uaPub.length !== 65 || authSecret.length < 16) throw new Error('bad subscription keys');
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPub = ecdh.getPublicKey();
  const ikm = hkdf(authSecret, ecdh.computeSecret(uaPub), Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(text, 'utf8'), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, body]);
}

/** JWT ES256 สำหรับ VAPID (RFC 8292) */
function vapidAuth(endpoint, pub, priv, subject) {
  const p = unb64u(pub);
  const key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: priv, x: b64u(p.subarray(1, 33)), y: b64u(p.subarray(33, 65)) }, format: 'jwk' });
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + claims), { key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + head + '.' + claims + '.' + b64u(sig) + ', k=' + pub;
}

function okEndpoint(u) {
  try { const x = new URL(u); return x.protocol === 'https:'; } catch (e) { return false; }
}

async function sendOne(sub, text, env) {
  if (!sub || !okEndpoint(sub.endpoint) || !sub.keys) return { endpoint: String((sub && sub.endpoint) || ''), status: 400 };
  try {
    const r = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: vapidAuth(sub.endpoint, env.pub, env.priv, env.subject),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high',
      },
      body: encrypt(text, sub.keys.p256dh, sub.keys.auth),
    });
    return { endpoint: sub.endpoint, status: r.status };
  } catch (e) {
    return { endpoint: sub.endpoint, status: 0, error: String(e.message || e).slice(0, 200) };
  }
}

function same(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function handler(req, res) {
  const env = { pub: process.env.VAPID_PUBLIC_KEY || '', priv: process.env.VAPID_PRIVATE_KEY || '', secret: process.env.PUSH_SECRET || '', subject: 'https://pailay.vercel.app' };
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' || req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    if (req.method === 'OPTIONS') return res.status(204).end();
    return res.status(env.pub ? 200 : 503).json(env.pub ? { publicKey: env.pub } : { error: 'ยังไม่ได้ตั้งคีย์แจ้งเตือน (VAPID)' });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  if (env.secret.length < 16 || !same(b.secret, env.secret)) return res.status(401).json({ error: 'รหัสลับไม่ถูกต้อง' });
  if (!env.pub || !env.priv) return res.status(503).json({ error: 'ยังไม่ได้ตั้งคีย์แจ้งเตือน (VAPID)' });
  const jobs = Array.isArray(b.jobs) ? b.jobs.slice(0, 20) : [];
  const tasks = [];
  jobs.forEach((j) => {
    const p = j && j.payload ? j.payload : {};
    const text = JSON.stringify({ title: String(p.title || 'Pailay').slice(0, 120), body: String(p.body || '').slice(0, 400), url: String(p.url || '/').slice(0, 300), tag: String(p.tag || '').slice(0, 60) });
    (Array.isArray(j.subs) ? j.subs.slice(0, 50) : []).forEach((s) => tasks.push(sendOne(s, text, env)));
  });
  const results = await Promise.all(tasks);
  return res.status(200).json({ ok: true, results });
}

module.exports = handler;
module.exports._t = { encrypt, vapidAuth };   // เทสต์
