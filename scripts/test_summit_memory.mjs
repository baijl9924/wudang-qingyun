// Run with: node scripts/test_summit_memory.mjs
import assert from 'node:assert/strict';
import { createSummitWalk, selectMemory, VIEW, HIT, RECALL, CONVERGE, CLEAR, SEAL } from '../web/js/opening/summit-walk.js';
import { buildSummitRecallProfile } from '../web/js/opening/summit-ink.js';

function fixture(p, reduced = false) {
  const s = { currentP: p, targetP: p };
  const c = createSummitWalk(s, reduced);
  function settle() {
    for (let i = 0; i < 360; i++) c.tick(1 / 60);
    return s.currentP;
  }
  return { s, c, settle };
}

for (const fps of [10, 15, 20, 30, 60, 120]) {
  const { c, s } = fixture(VIEW);
  const times = [];
  let i = 0;
  for (; i < fps * 7; i++) {
    assert.equal(c.wheel(800, 1000 * i / fps), false);
    assert.ok(s.targetP <= s.currentP + 0.00801);
    const prev = s.currentP;
    assert.equal(c.tick(1 / fps), true);
    assert.ok(s.currentP >= prev && s.currentP <= SEAL);
    for (const n of [HIT, RECALL, CLEAR, SEAL]) {
      if (prev < n && s.currentP >= n) times.push((i + 1) / fps);
    }
  }
  assert.equal(s.currentP, SEAL);
  assert.ok(times[2] - times[0] >= 2.8, `Recall + dawn break must breathe >= 2.8s, got ${times[2] - times[0]}`);
  assert.ok(times[3] > 4.2 && times[3] < 6.4, `Total summit arc must pace calmly (4.2-6.4s), got ${times[3]}`);
  assert.equal(c.wheel(18, 7500), true);
  console.log(`[PASS] ${fps} fps: hit / recall / clear / seal (s)`, times.map((t) => t.toFixed(2)).join(' / '));
}

{
  const { s, c, settle } = fixture(0.852);
  c.wheel(1800, 0);
  assert.equal(settle(), VIEW);
  for (let i = 1; i < 36; i++) {
    c.wheel(90 * Math.pow(0.85, i), i * 17);
    c.tick(1 / 60);
  }
  assert.equal(s.currentP, VIEW);
  c.wheel(120, 1000);
  assert.equal(settle(), Number((VIEW + 0.008).toFixed(4)));
  c.wheel(120, 1050);
  c.tick(1 / 60);
  const p = s.currentP;
  c.wheel(-120, 1070);
  c.tick(1 / 60);
  assert.ok(s.currentP < p);
  assert.equal(settle(), VIEW);
  c.wheel(-120, 1100);
  assert.ok(s.targetP < VIEW && !c.tick(0.03));
}
{
  const { s, c, settle } = fixture(0.878);
  for (let i = 0; i < 14; i++) {
    c.wheel(100, 17 * i);
    c.tick(1 / 60);
  }
  assert.ok(settle() >= HIT && s.currentP < CONVERGE);
  const at = s.currentP;
  c.key(1, true, false);
  c.reset(2000);
  c.wheel(500, 2010);
  assert.equal(settle(), at);
  c.wheel(500, 3000);
  c.tick(100);
  assert.ok(s.currentP - at <= 0.0036);
}
for (const reduced of [false, true]) {
  const { c, s, settle } = fixture(VIEW);
  for (const p of [HIT, RECALL, CLEAR, SEAL]) {
    assert.equal(c.key(1, true, false), false);
    assert.equal(settle(), p);
    assert.equal(c.key(1, true, true), false);
    assert.equal(settle(), p);
  }
  assert.equal(c.key(1, true, false), true);
  for (const p of [CLEAR, RECALL, HIT, VIEW]) {
    c.key(-1, true, false);
    assert.equal(settle(), p);
  }
  c.key(-1, true, false);
  assert.ok(s.targetP < VIEW);
}
{
  const { c, settle } = fixture(VIEW, true);
  for (const p of [HIT, RECALL, CLEAR, SEAL]) {
    c.drive(0.01, true);
    assert.equal(settle(), p);
    assert.equal(c.drive(0.03, false), false);
    assert.equal(settle(), p);
  }
  assert.equal(c.drive(0.01, true), true);
}

const stops = [
  { id: 'taizipo_wall', motifId: 'taizipo_redwall' },
  { id: 'zixiao_plaque', motifId: 'zixiao_music' },
  { id: 'golden_hall', motifId: 'jinding_dawn' }
];
const pick = (dwellByWindow, flags = {}, unlockedWonders = []) => selectMemory({ stops, dwellByWindow, unlockedWonders }, flags);
assert.deepEqual(pick({ golden_hall: 999 }), { kind: 'steps', squirrel: false });
assert.deepEqual(pick({}, {}, ['feishu_nanyan']), { kind: 'steps', squirrel: true });
assert.equal(pick({ taizipo_wall: 5, zixiao_plaque: 4 }).kind, 'wall');
assert.equal(pick({ taizipo_wall: 3, zixiao_plaque: 13 }).kind, 'roof');
assert.equal(pick({ twelve_beams: 6, zixiao_plaque: 30 }, { beamsOpened: true, beamsExploded: false }).kind, 'beams');
assert.equal(pick({}, {}, ['taiji_cloud']).kind, 'cloud');
assert.equal(pick({ taiji_master: 10, twelve_beams: 3 }, { masterSeen: true, beamsOpened: true }).kind, 'sleeve');
{
  const mBeams = selectMemory({ stops, dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 }, unlockedWonders: ['feishu_nanyan'] }, { beamsOpened: true });
  const prof = buildSummitRecallProfile({ stops, dwellByWindow: { twelve_beams: 8, zixiao_plaque: 12 }, unlockedWonders: ['feishu_nanyan'] }, { beamsOpened: true }, mBeams);
  assert.equal(prof.left.kind, 'beams');
  assert.equal(prof.left.use3DBeams, true);
  assert.equal(prof.left.url, '/real_v7/prologue_mix/tianzhu.webp');
  assert.notEqual(prof.right.kind, prof.left.kind);
  assert.ok(prof.epigraph.includes('十二梁') && prof.epigraph.includes('灵鼯'));
  const mMasterTaiji = selectMemory({ stops, dwellByWindow: { taiji_master: 45, taizipo_wall: 40, zixiao_plaque: 50 }, unlockedWonders: ['taiji_cloud', 'feishu_nanyan'] }, { masterSeen: true });
  const profMT = buildSummitRecallProfile({ stops, dwellByWindow: { taiji_master: 45, taizipo_wall: 40, zixiao_plaque: 50 }, unlockedWonders: ['taiji_cloud', 'feishu_nanyan'] }, { masterSeen: true }, mMasterTaiji);
  assert.equal(profMT.left.kind, 'sleeve');
  assert.equal(profMT.left.use3DMaster, true);
  assert.equal(profMT.right.kind, 'cloud');
  assert.equal(profMT.right.use3DTaiji, true);
  assert.equal(profMT.squirrel, true);
  const mCloudOnly = selectMemory({ stops, dwellByWindow: {}, unlockedWonders: ['taiji_cloud'] }, {});
  const profCloud = buildSummitRecallProfile({ stops, dwellByWindow: {}, unlockedWonders: ['taiji_cloud'] }, {}, mCloudOnly);
  assert.equal(profCloud.left.kind, 'cloud');
  assert.equal(profCloud.left.use3DTaiji, true);
  const mDefault = selectMemory({ stops, dwellByWindow: {}, unlockedWonders: [] }, {});
  const profDef = buildSummitRecallProfile({ stops, dwellByWindow: {}, unlockedWonders: [] }, {}, mDefault);
  assert.equal(profDef.left.kind, 'steps');
  assert.equal(profDef.left.url, '/real_v7/prologue_mix/anime-mirror.webp');
  assert.equal(profDef.right.kind, 'cloudsea');
}
console.log('[PASS] landing, decaying wheel, reverse, suspension, stations, reduced motion, memory selection & 3D beams/master/taiji recall profiles');
