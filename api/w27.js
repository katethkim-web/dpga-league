const crypto = require('crypto');
const { sb } = require('../lib/db');

// 2027 겨울 스크린대회 접수
// GET  /api/w27                          → 접수 인원만 {count, m} (누구나). 명단은 내주지 않음
// POST /api/w27 {op:'join', name, gender:'M'|'F', handi} → 접수 (누구나, PIN 없음), 인원만 돌려줌
// POST /api/w27 {op:'list', pin}         → 접수 명단 (입력 PIN 필요)
// POST /api/w27 {op:'remove', id, pin}   → 접수 취소 (입력 PIN 필요)

const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000;
const JOIN_LIMIT = 30; // per device/IP per 10 minutes; an organizer may enter many people at once

function clientIp(req) {
  const xf = String(req.headers['x-forwarded-for'] || '');
  return (xf.split(',')[0] || req.socket?.remoteAddress || 'unknown').trim().slice(0, 64);
}
const hashIp = (ip) => crypto.createHash('sha256').update('w27:' + ip).digest('hex').slice(0, 32);
function samePin(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const list = () => sb('w27_entries?select=id,name,gender,handi,created_at&order=created_at.asc');
async function counts() {
  const rows = await sb('w27_entries?select=gender');
  return { count: rows.length, m: rows.filter((r) => r.gender === 'M').length };
}

// Same PIN and lockout as the rest of the site. Returns null when the PIN is good, otherwise [status, message].
async function checkPin(req, pin) {
  const PIN = process.env.LEAGUE_PIN;
  if (!PIN) return [500, '서버에 입력 PIN이 설정되지 않았어요'];
  const ip = clientIp(req);
  const [fail] = await sb(`league_pin_fail?ip=eq.${encodeURIComponent(ip)}&select=count,last_at`);
  const recent = fail && Date.now() - new Date(fail.last_at).getTime() < LOCK_MS;
  if (recent && fail.count >= MAX_FAILS) return [429, 'PIN을 여러 번 틀려서 10분 동안 잠겼어요'];
  if (!samePin(pin || '', PIN)) {
    await sb('league_pin_fail', { method: 'POST', prefer: 'resolution=merge-duplicates', body: { ip, count: recent ? fail.count + 1 : 1, last_at: new Date().toISOString() } });
    return [401, 'PIN이 맞지 않아요'];
  }
  if (fail) await sb(`league_pin_fail?ip=eq.${encodeURIComponent(ip)}`, { method: 'DELETE' });
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json(await counts());
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET·POST만 됩니다' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    if (body.op === 'join') {
      const name = String(body.name || '').replace(/\s+/g, ' ').trim();
      const gender = body.gender;
      const handi = Number(body.handi);
      if (!name || name.length > 20) return res.status(400).json({ error: '이름을 20자 안으로 넣어 주세요' });
      if (!['M', 'F'].includes(gender)) return res.status(400).json({ error: '성별을 골라 주세요' });
      if (!Number.isFinite(handi) || handi < -40 || handi > 60) return res.status(400).json({ error: '핸디를 확인해 주세요 (-40 ~ +60)' });
      const ipHash = hashIp(clientIp(req));
      const since = new Date(Date.now() - LOCK_MS).toISOString();
      const recent = await sb(`w27_entries?select=id&ip_hash=eq.${ipHash}&created_at=gte.${encodeURIComponent(since)}`);
      if (recent.length >= JOIN_LIMIT) return res.status(429).json({ error: '접수가 너무 많아요. 잠시 후 다시 해 주세요' });
      const dup = await sb(`w27_entries?select=id&name=eq.${encodeURIComponent(name)}`);
      if (dup.length) return res.status(409).json({ error: `${name} 님은 이미 접수돼 있어요` });
      const id = 'e' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
      await sb('w27_entries', { method: 'POST', body: { id, name, gender, handi: Math.round(handi * 10) / 10, ip_hash: ipHash } });
      return res.status(200).json({ counts: await counts() });
    }

    if (body.op === 'list' || body.op === 'remove') {
      const bad = await checkPin(req, body.pin);
      if (bad) return res.status(bad[0]).json({ error: bad[1] });
      if (body.op === 'remove') await sb(`w27_entries?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
      return res.status(200).json({ entries: await list() });
    }
    return res.status(400).json({ error: '알 수 없는 요청' });
  } catch (e) {
    console.error(e.message);
    return res.status(500).json({ error: '처리하지 못했어요. 잠시 후 다시 해 주세요' });
  }
};
