// One reusable 512² canvas. The top half is the main wash, the bottom half
// holds the moving joint or a squirrel. The water itself clips the strokes.
export function paintInk(canvas, kind, squirrel) {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D context unavailable');
  g.clearRect(0, 0, 512, 512);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const gold = '#ffda8e', ink = '#152a33', pale = '#ffefc5';
  function draw(path, fill, stroke, width = 2) {
    const p = new Path2D(path);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(p); }
  }
  function wash(a, b, y0 = 35, y1 = 229) {
    const m = g.createLinearGradient(0, y0, 0, y1);
    m.addColorStop(0, a);
    m.addColorStop(1, b);
    return m;
  }
  const line = (p, color = gold, width = 2) => draw(p, null, color, width);
  const cloud = (x, y, s) => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    line('M-95 3 Q-37 2 -19 -3 C-5 -24 35 -21 31 -6 C28 5 8 2 14 -6 Q20 -12 23 -6 M26 -14 Q45 -24 55 -6 L105 -2 M48 4 L83 4', pale, 2.2);
    g.restore();
  };
  function eave(x, y, scale) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    draw('M-181 0 Q-100 35 -67 -48 L67 -48 Q97 32 181 0 Q160 33 125 39 Q0 55 -125 39 Q-161 31 -181 0Z', wash('#197676', ink, -45, 42), gold, 3);
    line('M-156 20 Q0 46 156 20 M-77 -52 Q0 -46 77 -52 M-85 -60 L-76 -51 M85 -60 L76 -51', pale, 3);
    for (let i = -10; i <= 10; i++) {
      const x = i * 6.4;
      line('M'+x+' -40 Q'+(x*1.1)+' 6 '+(x*1.88)+' 24', '#b0dfc4aa', 1.8);
    }
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      line('M68 -50 Q124 16 172 -4 L182 -16 M119 39 L119 54 L135 54 M150 33 L150 67', gold, 3);
      draw('M144 71 L150 61 L156 71 L150 83Z', pale);
      g.restore();
    }
    g.restore();
  }
  // A dilute bank of distant peaks beneath each recollection.
  draw('M20 172 L82 101 L96 104 L142 45 L171 84 L187 76 L224 115 L289 69 L316 89 L340 51 L349 58 L371 28 L406 84 L418 76 L490 164Z',
    wash('#173641ae', '#5f867900', 20, 174));
  if (kind === 'wall') {
    g.fillStyle = '#81352b';
    g.fillRect(311, 68, 90, 81);
    g.fillStyle = ink;
    g.fillRect(340, 77, 30, 70);
    eave(355, 62, 0.55);
    const bend = 'M27 71 C123 6 145 171 262 113 S396 84 484 159';
    draw(bend+' L475 216 C402 166 353 149 273 200 S118 91 28 214Z', wash('#fa6d3a', '#842114', 35, 179));
    g.save();
    g.clip(new Path2D(bend+' L475 216 C402 166 353 149 273 200 S118 91 28 214Z'));
    for (let i=0; i<31; i++) {
      g.fillStyle = i%3 ? '#57262522' : '#ffd48733';
      g.fillRect(34 + 14*i, 40, 2.5, 160);
    }
    g.restore();
    line(bend, ink, 15);
    line(bend, gold, 3);
    g.save(); g.translate(0, 11); line(bend, '#ffd391', 2.8); g.restore();
    line('M97 66 L97 155 M171 115 L171 188 M264 124 L264 190 M395 108 L395 160', '#762015a1', 6);
    line('M103 69 L103 143 M178 120 L178 191 M270 121 L270 187 M401 113 L401 159', '#f29658', 2);
    cloud(301, 194, 0.87);
  } else if (kind === 'roof') {
    g.fillStyle = wash('#a83928', '#5d2316');
    g.fillRect(153, 87, 206, 137);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ink;
      g.fillRect(159 + i * 41, 147, 30, 80);
      g.fillStyle = gold;
      g.fillRect(152 + i * 41, 147, 3, 80);
    }
    eave(256, 65, 0.80); eave(256, 118, 1.14);
    cloud(121, 181, 0.85);
  } else if (kind === 'beams') {
    for (let half = 0; half < 2; half++) {
      g.save();
      if (half) { g.translate(512, 256); g.scale(-1, 1); }
      const beam = half ? 'M255 84 H62 V133 H255 V120 H224 V98 H255Z' :
        'M255 84 H62 V133 H255 V117 H285 V101 H255Z';
      draw('M184 215 V149 L138 125 H227 L210 151 V215Z', '#68331d', gold, 3);
      draw(beam, wash('#e29b45', '#773011', 83, 133), pale, 3);
      line('M71 93 H209 M72 126 H209 M144 83 L191 44 H256 M175 78 L211 56 H256 M80 69 L77 84 M200 156 V201', gold, 4);
      draw('M145 68 H229 L215 82 H157Z', '#402921', gold);
      line('M93 109 H125 L137 100 L149 109 L137 118 L125 109 M149 109 H206', gold);
      g.restore();
    }
  } else if (kind === 'cloud' || kind === 'sleeve') {
    draw('M62 140 C98 9 394 4 443 108 C367 27 125 39 62 140 M445 124 C419 242 133 248 82 153 C164 222 390 201 445 124', pale);
    line('M89 119 C124 46 311 19 391 77 M378 182 Q269 231 153 193', gold, 2);
    if (kind === 'sleeve') {
      draw('M231 88 Q208 113 162 108 L118 89 L138 108 L117 123 L158 128 L178 163 L215 131 L191 194 H318 Q285 141 295 104 L350 96 L381 71 L346 82 L293 75 L266 95Z', ink, pale, 3);
      draw('M236 68 C237 40 272 46 269 69 L274 78 L262 81 L257 93 L239 86Z', ink, gold);
      line('M167 116 Q199 135 238 97 M248 105 Q233 135 255 148 M269 104 L317 90', gold, 3);
    } else { cloud(246, 140, 1.3); }
  } else {
    for (let i = 0; i < 13; ++i) {
      const y = 62 + i * 5 + i*i*0.66, w = 21 + i*i*0.84;
      const x = 255 + Math.cos(i * 0.39) * 32;
      line('M'+(x-w)+' '+y+'h'+2*w, i%3 === 1 ? gold : pale, 2 + i*0.3);
    }
    cloud(150, 123, 0.9); cloud(355, 87, 0.78);
  }
  if (squirrel) {
    // Reserve a separate strip, even when both halves of the joint are in use.
    g.save();
    g.translate(256, 273);
    draw('M-8 2 Q-33 -16 -48 3 Q-33 -5 -11 10 L-4 6 L14 13 L15 4 L24 0 L18 -6 L16 -12 L10 -7 L-5 -13Z', ink, pale, 1.5);
    g.restore();
  }
  // Limit destination-in to the upper layer. Otherwise it also erases the joint
  // and the small silhouette below the mask.
  g.save();
  g.beginPath();
  g.rect(0, 0, 512, 256);
  g.clip();
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createLinearGradient(0, 0, 0, 256);
  for (const k of [0,0.19,0.66,1]) edge.addColorStop(k, k === 0 || k === 1 ? '#0000' : '#000');
  g.fillStyle = edge;
  g.fillRect(0, 0, 512, 256);
  g.restore();
}
