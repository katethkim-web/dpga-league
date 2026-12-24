const crypto = require('crypto');
const { sb } = require('../lib/db');

// 2027 겨울 스크린대회 접수
// GET  /api/w27                          → 접수 명단 (누구나)
// POST /api/w27 {op:'join', name, gender:'M'|'F', handi} → 접수 (누구나, PIN 없음)
// POST /api/w27 {op:'list', pin}         → 접수 명단 + PIN 확인 (관리자 보기: 팀 매칭·엑셀·취소)
// POST /api/w27 {op:'remove', id, pin}   → 접수 취소 (입력 PIN 필요)
// POST /api/w27 {op:'m_add', a, b, date, time, pin} → 경기 추가 (팀은 '남1'·'여2' 같은 매칭 번호)
// POST /api/w27 {op:'m_result', id, r:'A'|'B'|'D'|null, pin} → 결과 입력·지우기
// POST /api/w27 {op:'m_delete', id, pin}  → 경기 삭제
// 모든 응답에 matches(경기 목록)가 함께 온다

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
const matches = async () => (await sb('w27_matches?select=id,a,b,date,time,r&order=date.asc,time.asc')).map((m) => ({ ...m, date: String(m.date).slice(0, 10) }));
const TEAM = /^T([1-9]|1[0-9])$/; // 확정 팀 번호 T1~T11 (public/winter.js TEAMS27)
const all = async () => ({ matches: await matches() }); // 접수 명단은 더 이상 내주지 않음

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
    if (req.method === 'GET') return res.status(200).json(await all());
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET·POST만 됩니다' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    // 참가자 확정(2026-12-24)으로 접수 마감
    if (body.op === 'join') return res.status(403).json({ error: '접수가 마감됐어요' });
    if (body.op === 'join_closed') {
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
      return res.status(200).json(await all());
    }

    if (['list', 'remove', 'm_add', 'm_result', 'm_delete'].includes(body.op)) {
      const bad = await checkPin(req, body.pin);
      if (bad) return res.status(bad[0]).json({ error: bad[1] });
      const now = new Date().toISOString();
      if (body.op === 'remove') await sb(`w27_entries?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' });
      if (body.op === 'm_add') {
        const { a, b, date, time } = body;
        if (!TEAM.test(a || '') || !TEAM.test(b || '') || a === b) return res.status(400).json({ error: '서로 다른 두 팀을 골라 주세요' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^[0-2]\d:[0-5]\d$/.test(time || '')) return res.status(400).json({ error: '날짜와 시간을 확인해 주세요' });
        const id = 'w' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
        const [after] = await sb('w27_matches', { method: 'POST', prefer: 'return=representation', body: { id, a, b, date, time, r: null } });
        await sb('w27_log', { method: 'POST', body: { match_id: id, action: 'add', after } });
      }
      if (body.op === 'm_result') {
        const r = body.r === null ? null : body.r;
        if (![null, 'A', 'B', 'D'].includes(r)) return res.status(400).json({ error: '잘못된 결과 값' });
        const [before] = await sb(`w27_matches?id=eq.${encodeURIComponent(body.id)}&select=*`);
        if (!before) return res.status(404).json({ error: '없는 경기예요. 새로고침해 주세요' });
        const [after] = await sb(`w27_matches?id=eq.${encodeURIComponent(body.id)}`, { method: 'PATCH', prefer: 'return=representation', body: { r, updated_at: now } });
        await sb('w27_log', { method: 'POST', body: { match_id: before.id, action: 'result', before, after } });
      }
      if (body.op === 'm_delete') {
        const [before] = await sb(`w27_matches?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE', prefer: 'return=representation' });
        if (before) await sb('w27_log', { method: 'POST', body: { match_id: before.id, action: 'delete', before } });
      }
      return res.status(200).json(await all());
    }
    return res.status(400).json({ error: '알 수 없는 요청' });
  } catch (e) {
    console.error(e.message);
    return res.status(500).json({ error: '처리하지 못했어요. 잠시 후 다시 해 주세요' });
  }
};
