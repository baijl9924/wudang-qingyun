// Route progress, never altitude, camera position or inspect viewP.
export const VIEW = 0.92, HIT = 0.95, CLEAR = 0.97, SEAL = 0.99;
const stations = [VIEW, HIT, 0.96, SEAL];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function selectMemory(stats, flags) {
  let wall = 0, roof = 0;
  for (const stop of stats.stops) {
    const weight = stats.dwellByWindow[stop.id] || 0;
    if (stop.motifId === 'taizipo_redwall') wall += weight;
    if (stop.motifId === 'zixiao_music') roof += weight;
  }
  const wonders = stats.unlockedWonders;
  const taiji = flags.masterSeen || wonders.includes('taiji_cloud');
  const beamSec = stats.dwellByWindow.twelve_beams || 0;
  const taiSec = (stats.dwellByWindow.taiji_master || 0) + (stats.dwellByWindow.taiji_cloud || 0);
  let kind = 'steps';
  if (flags.beamsOpened && (!taiji || beamSec >= taiSec)) kind = 'beams';
  else if (taiji) kind = flags.masterSeen ? 'sleeve' : 'cloud';
  else if (Math.max(wall, roof) > 0.6) kind = wall >= roof ? 'wall' : 'roof';
  return { kind, squirrel: wonders.includes('feishu_nanyan') };
}

// Shared by pointer, wheel and keyboard. Input beyond the lead cap is discarded.
// Keys may aim for a station, but do not get an exemption from the speed limit.
export function createSummitWalk(state, reduced) {
  let station = null, lastWheel = -Infinity, wheelStarted = 0, strength = 0;
  let ignoreWheel = false;
  function reset(now) {
    station = null;
    if (state.currentP >= VIEW && state.currentP <= SEAL) state.targetP = state.currentP;
    lastWheel = now;
    ignoreWheel = true;
  }

  function drive(delta, fresh, page = false) {
    const p = state.currentP;
    const forward = delta > 0;
    if (delta === 0) return false;
    if (p >= SEAL && forward) return fresh;
    if (p === VIEW && forward && !fresh && station === null && state.targetP <= VIEW) return false;
    if (reduced && !fresh) return false;
    station = null;
    if (p <= VIEW && (!forward || p < VIEW)) {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, 0, VIEW);
      return false;
    }
    if (page || reduced) {
      const list = forward ? stations : [...stations].reverse();
      station = list.find(n => forward ? n > p : n < p) ?? null;
      state.targetP = reduced ? station ?? p : p;
    } else {
      const goal = (state.targetP - p) * delta < 0 ? p : state.targetP;
      state.targetP = clamp(goal + delta, Math.max(VIEW, p - 0.010), Math.min(SEAL, p + 0.006));
    }
    return false;
  }

  function wheel(dy, now) {
    const fresh = now - lastWheel >= 140;
    const amount = Math.abs(dy);
    if (fresh) {
      ignoreWheel = false;
      wheelStarted = now;
      strength = amount;
    }
    lastWheel = now;
    if (!dy || ignoreWheel) return false;
    if (state.currentP < VIEW || (state.currentP === VIEW && dy < 0)) {
      strength = Math.max(strength, amount);
      const tail = state.currentP >= 0.85 && dy > 0;
      const lead = tail ? 0.045 : 0.031;
      const d = clamp(dy, -90, 90) * (tail ? 0.00026 : 0.00015);
      const goal = state.currentP >= 0.90 && (state.targetP - state.currentP) * d < 0
        ? state.currentP : state.targetP;
      state.targetP = clamp(goal + d, Math.max(0, state.currentP - lead), Math.min(VIEW, state.currentP + lead));
      return false;
    }
    const pushing = !reduced && state.currentP === VIEW && now - wheelStarted >= 250 &&
      amount >= Math.max(12, strength * 0.85);
    strength = Math.max(strength, amount);
    return drive(clamp(dy, -90, 90) * 0.0001, fresh || pushing);
  }

  function key(direction, page, repeat) {
    if (repeat && (page || reduced || state.currentP === VIEW || state.currentP === SEAL)) return false;
    const local = state.currentP >= VIEW && !(state.currentP === VIEW && direction < 0);
    return drive(direction * (local ? 0.006 : page ? 0.08 : 0.035), !repeat, page);
  }

  function tick(seconds) {
    const p = state.currentP;
    // Finish landing exactly, so the next gesture never depends on a float asymptote.
    const landing = state.targetP === VIEW && p >= VIEW - 0.005;
    if ((!landing && p < VIEW) || p > SEAL || state.targetP < VIEW) {
      station = null;
      return false;
    }
    if (reduced) {
      state.currentP = state.targetP;
      station = null;
      return true;
    }
    if (station !== null) state.targetP = clamp(station, p - 0.010, p + 0.006);
    const dt = clamp(seconds, 0, 0.1);
    const maxRate = p < HIT ? 0.035 : p < CLEAR ? 0.017 : 0.025;
    const next = p + clamp((state.targetP - p) * (1 - Math.exp(-16 * dt)), -0.06 * dt, maxRate * dt);
    state.currentP = Math.abs(next - state.targetP) < 0.0001 ? state.targetP : next;
    if (state.currentP === station) station = null;
    return true;
  }
  return { wheel, key, drive, tick, reset };
}
