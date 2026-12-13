// Run with: node scripts/test_summit_memory.mjs
import assert from 'node:assert/strict';
import { createSummitWalk, selectMemory, VIEW, HIT, CLEAR, SEAL } from '../web/js/opening/summit-walk.js';

function fixture(p, reduced = false) {
  const s = { currentP: p, targetP: p };
  const c = createSummitWalk(s, reduced);
  function settle() {
    for (let i = 0; i < 300; i++) c.tick(1/60);
    return s.currentP;
  }
  return { s, c, settle };
}

for (const fps of [10, 15, 20, 30, 60, 120]) {
  const { c, s } = fixture(VIEW);
  const times = [];
  let i = 0;
  for (; i < fps * 6; i++) {
    assert.equal(c.wheel(800, 1000*i/fps), false);
    assert.ok(s.targetP <= s.currentP + 0.00601);
    const prev = s.currentP;
    assert.equal(c.tick(1/fps), true);
    assert.ok(s.currentP >= prev && s.currentP <= SEAL);
    for (const n of [HIT, CLEAR, SEAL]) {
      if (prev < n && s.currentP >= n) times.push((i+1)/fps);
    }
  }
  assert.equal(s.currentP, SEAL);
  assert.ok(times[1] - times[0] >= 1.05);
  assert.ok(times[2] > 2.7 && times[2] < 3.6);
  assert.equal(c.wheel(18, 6500), true);
  console.log(`[PASS] ${fps} fps: hit / clear / seal (s)`, times.map(t => t.toFixed(2)).join(' / '));
}

{
  const { s,c,settle } = fixture(0.918);
  c.wheel(1800,0);
  assert.equal(settle(), VIEW);
  for (let i=1; i<36; i++) {
    c.wheel(90*Math.pow(0.85,i),i*17);
    c.tick(1/60);
  }
  assert.equal(s.currentP, VIEW);
  c.wheel(120,1000);
  assert.equal(settle(), 0.926);
  c.wheel(120,1050);
  c.tick(1/60);
  const p = s.currentP;
  c.wheel(-120,1070);
  c.tick(1/60);
  assert.ok(s.currentP < p);
  assert.equal(settle(), VIEW);
  c.wheel(-120,1100);
  assert.ok(s.targetP < VIEW && !c.tick(0.03));
}
{
  const { s,c,settle } = fixture(.948);
  for (let i=0; i<12; i++) {
    c.wheel(100,17*i);
    c.tick(1/60);
  }
  assert.ok(settle() >= HIT && s.currentP < .96);
  const at = s.currentP;
  c.key(1, true, false);
  c.reset(2000);
  c.wheel(500,2010);
  assert.equal(settle(), at);
  c.wheel(500,3000);
  c.tick(100);
  assert.ok(s.currentP - at <= 0.00171);
}
for (const reduced of [false,true]) {
  const { c,s,settle } = fixture(VIEW);
  for (const p of [HIT,0.96,SEAL]) {
    assert.equal(c.key(1,true,false),false);
    assert.equal(settle(),p);
    assert.equal(c.key(1,true,true),false);
    assert.equal(settle(),p);
  }
  assert.equal(c.key(1,true,false), true);
  for (const p of [0.96,HIT,VIEW]) {
    c.key(-1,true,false);
    assert.equal(settle(),p);
  }
  c.key(-1,true,false);
  assert.ok(s.targetP < VIEW);
}
{
  const { c,settle } = fixture(VIEW,true);
  for (const p of [HIT,0.96,SEAL]) {
    c.drive(0.01,true);
    assert.equal(settle(),p);
    assert.equal(c.drive(0.03,false),false);
    assert.equal(settle(),p);
  }
  assert.equal(c.drive(0.01,true),true);
}

const stops = [
  {id:'taizipo_wall', motifId:'taizipo_redwall'},
  {id:'zixiao_plaque', motifId:'zixiao_music'},
  {id:'golden_hall', motifId:'jinding_dawn'}
];
const pick = (dwellByWindow, flags={}, unlockedWonders=[]) => selectMemory({ stops, dwellByWindow, unlockedWonders },flags);
assert.deepEqual(pick({golden_hall:999}),{kind:'steps',squirrel:false});
assert.deepEqual(pick({}, {}, ['feishu_nanyan']),{kind:'steps',squirrel:true});
assert.equal(pick({taizipo_wall:5,zixiao_plaque:4}).kind,'wall');
assert.equal(pick({taizipo_wall:3,zixiao_plaque:13}).kind,'roof');
assert.equal(pick({twelve_beams:6,zixiao_plaque:30},{beamsOpened:true,beamsExploded:false}).kind,'beams');
assert.equal(pick({}, {}, ['taiji_cloud']).kind,'cloud');
assert.equal(pick({taiji_master:10,twelve_beams:3},{masterSeen:true,beamsOpened:true}).kind,'sleeve');
console.log('[PASS] landing, decaying wheel, reverse, suspension, stations, reduced motion and memory selection');
