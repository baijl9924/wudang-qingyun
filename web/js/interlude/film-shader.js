/** A single full-bleed print pass. Both negatives and the copied drawing
 * buffer are already display-referred sRGB. Do NOT apply scene ACES again.
 * vScreen, focus, field, iris and finger all share top-left image coordinates. */
export const vertexShader = /* glsl */`
  varying vec2 vScreen;
  void main() {
    vScreen = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */`
  varying vec2 vScreen;
  uniform sampler2D uPhotoA, uPhotoB, uFieldA, uFieldB, uFlow, uGate, uWorld;
  uniform vec4 uCropA, uCropB;
  uniform vec2 uCamera, uSun;
  uniform vec4 uGesture; // centre xy, age in seconds, strength
  uniform vec4 uArch;    // width, height, footing, density
  uniform float uTime, uAspect, uMix, uFrom, uTo, uExit, uReveal;

  float sat(float s) { return clamp(s, 0.0, 1.0); }
  float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z) - .5;
  }

  // A river of real cloud luminance (red) combed by two scales of seeded
  // turbulence (green/blue). Far and near banks move against each other.
  vec3 vapour(vec2 p) {
    vec2 lane = p * vec2(.67, 1.35);
    vec3 high = texture2D(uFlow, lane + vec2(.007,-.006) * uTime).rgb;
    vec2 curl = (high.gb - .5) * vec2(.094, .16);
    vec3 low = texture2D(uFlow, lane * vec2(.81,1.48) + curl - vec2(.013,.002)*uTime).rgb;
    return mix(high, low, .54);
  }

  vec3 expose(sampler2D photo, sampler2D field, vec4 crop, float shot,
              vec2 p, vec3 cloud, float trail) {
    vec2 uv = crop.xy + p*crop.zw;
    if (shot > 2.5) {
      float strait = smoothstep(.622, .74, uv.y);
      vec2 wave = texture2D(uFlow, uv * vec2(.92, 8.4) + vec2(.022,.029)*uTime).gb - .5;
      uv += strait * vec2(wave.x * .014, (wave.x + wave.y) * .027);
      vec3 col = texture2D(photo, uv).rgb;
      col += vec3(1.,.84,.61)*strait*smoothstep(.21,.39,wave.y)*.087;
      // Soft alpine morning-vapor band hugging the mirror horizon dissolves any flip seam
      float horizonMist = exp(-pow((uv.y - .632) / .042, 2.0));
      col = mix(col, vec3(.80, .86, .87), horizonMist * (.15 + .18 * cloud.r) * (1. - uExit * .7));
      return col;
    }
    vec3 depth = texture2D(field, uv).rgb;
    vec2 shift = uCamera * (depth.r - .36) * crop.zw;
    vec2 delta = (cloud.gb-.5) * vec2(.008,.003) * depth.g;
    uv += shift + delta;
    vec3 col = texture2D(photo, uv).rgb;
    float ridge = depth.b * (1.0 - depth.g);
    float lifting = smoothstep(.335, .73, cloud.r+.34*cloud.g);
    float opening = smoothstep(.0, .45, trail);
    if (shot < .5) {
      float light = 1.0 - smoothstep(.0, .62, length((uv-uSun)*vec2(1.24,1.0)));
      vec3 air = mix(vec3(.65,.77,.82),vec3(1.,.82,.60),light);
      float stream = smoothstep(.18,.8,uv.y+cloud.g*.19);
      float mist = (lifting*.39 + .25*cloud.g)*depth.g*stream;
      col = mix(col, air, sat(mist * (1.0 - opening)));
      col += vec3(1.,.70,.39) * light * (.033 + .18*cloud.b*cloud.b + .1*ridge);
      // Light hits the wet keylines first when the viewer parts the cloud.
      col += vec3(.83,.60,.34) * ridge * trail * .64;
    } else if (shot < 1.5) {
      // Living Ming handscroll: pale mountain vapour breathes through painted silk valleys
      // while warm dawn gold catches the actual brushed ink mountain contours on gesture.
      float driftMist = (lifting * .34 + .22 * cloud.g) * depth.g * smoothstep(.08, .92, uv.y + cloud.b * .14);
      vec3 paperVapour = mix(vec3(.76, .75, .69), vec3(.95, .86, .69), smoothstep(.25, .85, uv.x));
      col = mix(col, paperVapour, sat(driftMist * .62 * (1.0 - opening)));
      float glowSweep = smoothstep(.20, .88, uv.x - .25 * uv.y + .18 * sin(uTime * .28));
      col += vec3(.92, .72, .42) * ridge * (.065 * glowSweep + .58 * trail);
      col += vec3(.96, .82, .56) * depth.g * (.045 * lifting + .11 * trail);
    } else {
      // A slanted wash of courtyard light stays off faces, robe and masonry.
      float band = length(vec2((p.x+.41*p.y-.97)*1.3, p.y*.53));
      float shaft = (1.-smoothstep(.02,.72,band)) * (cloud.r+.4*cloud.b);
      col += vec3(1.,.72,.39) * depth.g * (.24*shaft+.054*lifting+.15*trail);
      col += vec3(.19,.136,.066)*ridge*trail;
    }
    return col;
  }

  // Door and reflection occupy a single plane with a shared baseline. The
  // footing moves behind the camera as the viewer crosses the threshold.
  vec3 revealGate(vec3 plate, vec2 p, vec3 cloud, float wave) {
    vec2 delta = p - vec2(.5, uArch.z);
    float reflected = step(0.,delta.y);
    vec2 uv = vec2(.5 + delta.x/uArch.x, 1.0-abs(delta.y)/uArch.y);
    vec2 wrinkles = texture2D(uFlow,p*vec2(1.7,10.) + vec2(-.028,.023)*uTime).gb-.5;
    uv += reflected * vec2(.035*wrinkles.x, .047*wrinkles.y+.035*wave) * smoothstep(.0,.085,delta.y);
    vec4 arch = texture2D(uGate,uv);
    float inBounds = step(.0, uv.x)*step(uv.x,1.)*step(.0,uv.y)*step(uv.y,1.);
    float foot = smoothstep(.55,.986,uv.y);
    float smoke = (.42*cloud.r+.47*cloud.g)*(.29+.71*foot);
    float lit = smoothstep(.20,.72,cloud.b) * (1.-reflected);
    vec3 stone = arch.rgb + lit*vec3(.135,.098,.055)*(.52+arch.r);
    // Morning-mist aerial perspective lifts dark stone shadows so the gate emerges from vapour naturally
    float aerialLift = (1. - uExit) * (.15 + .22 * foot) * (1. - reflected * .42);
    stone = mix(stone, vec3(.60, .74, .80), aerialLift);
    stone = mix(stone,vec3(.42,.60,.69),reflected*(.31+.54*smoothstep(.0,.42,delta.y)));
    float density = arch.a * uArch.w * inBounds * (1. - reflected*.37);
    float spread = length(vec2((uv.x-.5)*2.6,(uv.y-.747)*1.65));
    if (uExit > .0) {
      // Actual 3D framebuffer, copied once at the current route pose. Start
      // inside the stone opening. At uExit=1 this is an identity blit.
      float iris = uExit * 2.0 + (cloud.g-.5)*.14 - spread;
      float mask = smoothstep(.0, .40, iris) * smoothstep(.0,.2,uExit);
      vec2 centre = p-vec2(.5,.425);
      vec2 worldUV = centre * (1.-.12*(1.-uExit)) + vec2(.5,.425);
      vec3 world = texture2D(uWorld, vec2(worldUV.x,1.-worldUV.y)).rgb;
      plate = mix(plate, world, mask);
      density *= 1.-smoothstep(.65,.98,uExit);
    }
    vec3 col = mix(plate,stone,density);
    float edge = 1.-smoothstep(.0,.085,abs(delta.y));
    float bank = (.42*smoke + edge*(.18 + .28*cloud.g)) * uArch.w;
    col = mix(col,vec3(.80,.87,.89),sat(bank) * (1.-uExit));
    return col;
  }

  void main() {
    vec2 p = vScreen;
    vec2 ratio = vec2(uAspect,1.);
    vec3 cloud = vapour((p-.5)*ratio+.5);
    vec2 dv = (p-uGesture.xy)*ratio;
    float age = uGesture.z;
    float radius = length(dv);
    float front = radius - .31 * age;
    float fade = (1.-smoothstep(.13,2.08,age))*uGesture.w;
    float trail = (1.-smoothstep(.0,.206+.081*age,radius))*fade;
    float crest = (1.-smoothstep(.0,.095,abs(front)))*fade;
    float wave = crest*sin(front*127.);
    p += dv/(.001+radius) * (.0039*wave+.010*trail);
    vec3 col = expose(uPhotoA,uFieldA,uCropA,uFrom,p,cloud,trail);
    float open = step(2.5,uFrom);
    if (uMix > .0) {
      // A cloud crossing the pass, the hard cut on the arm, then the arc
      // of the fly-whisk washing into water. No full-screen white flash.
      vec3 incoming = expose(uPhotoB,uFieldB,uCropB,uTo,p,cloud,trail);
      float drift = (cloud.g-.5)*.47 + (cloud.r-.5)*.24 + (cloud.b-.5)*.12;
      float arc = length((p-vec2(.22,1.19))*vec2(.83,.72));
      float line = uTo < 1.5 ? .71*(1.-p.x)+.29*(1.-p.y) : arc-.26;
      if (uTo > 1.5 && uTo < 2.5) line = .61*p.x+.39*p.y;
      float feather = uTo > 1.5 && uTo < 2.5 ? .34 : .49;
      float bias = (drift+.68*(line-.5))*4.*uMix*(1.-uMix);
      float edge = uMix - .5 - bias;
      float spread = smoothstep(-feather,feather,edge);
      float glow = (1.-smoothstep(.005,.41,abs(edge))) * cloud.r;
      col = mix(col,incoming,spread) + vec3(.77,.82,.8)*.21*glow;
      open = step(2.5,uTo) * spread;
    }
    if (open > .0 && uArch.w > .0) {
      vec3 next = revealGate(col,p,cloud,wave);
      col = mix(col,next,open);
    }
    float horizon = smoothstep(.565,.86,p.y)*open;
    float sheen = max(.0, wave) * (.11+.24*horizon) + trail*.072;
    col += vec3(1.,.81,.48) * sheen;
    float vignette = smoothstep(.15,.58,dot(p-.5,p-.5));
    col *= 1.-.14*vignette*(1.-uExit);
    col += grain(gl_FragCoord.xy + floor(17.*uTime))*.014*(1.-uExit);
    if (uReveal > .0) col = mix(col,vec3(.74,.817,.86),uReveal*(.08+.37*cloud.g));
    gl_FragColor = vec4(clamp(col,.0,1.),1.);
  }
`;
