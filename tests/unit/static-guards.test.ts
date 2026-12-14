import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC_DIR = path.join(ROOT, 'src');

function collectFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, ext));
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

function normalizePosix(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

describe('repository static zero-regression invariants', () => {
  const tsFiles = collectFiles(SRC_DIR, '.ts').filter((f) => {
    const norm = normalizePosix(f);
    return !norm.includes('/tests/') && !norm.endsWith('.test.ts');
  });
  const cssFiles = collectFiles(path.join(SRC_DIR, 'styles'), '.css');

  it('has zero GLSL smoothstep(a, b, x) calls with inverted edges (a >= b)', () => {
    const violations: string[] = [];
    for (const file of tsFiles) {
      const rel = path.relative(ROOT, file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        if (
          line.includes('MathUtils.smoothstep') ||
          line.includes('function smoothstep') ||
          line.includes('const smoothstep') ||
          line.trimStart().startsWith('//') ||
          line.trimStart().startsWith('*')
        ) {
          return;
        }
        const re = /\bsmoothstep\(\s*([^,]+),\s*([^,]+),/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(line)) !== null) {
          const rawA = m[1]?.trim() ?? '';
          const rawB = m[2]?.trim() ?? '';
          const na = Number(rawA);
          const nb = Number(rawB);
          if (Number.isFinite(na) && Number.isFinite(nb) && na >= nb) {
            violations.push(`${rel}:${idx + 1} smoothstep(${rawA}, ${rawB}, ...)`);
            continue;
          }
          const offsetRe = /^([a-zA-Z_]\w*)\s*([+-])\s*(\d+(?:\.\d+)?)$/;
          const ma = offsetRe.exec(rawA);
          const mb = offsetRe.exec(rawB);
          if (ma && mb && ma[1] === mb[1]) {
            const va = (ma[2] === '-' ? -1 : 1) * Number(ma[3]);
            const vb = (mb[2] === '-' ? -1 : 1) * Number(mb[3]);
            if (va >= vb) {
              violations.push(`${rel}:${idx + 1} smoothstep(${rawA}, ${rawB}, ...)`);
            }
          }
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it('never declares a TS smoothstep helper with GLSL (edge0, edge1, x) parameter order', () => {
    const violations: string[] = [];
    const glslOrderDeclRe =
      /\bfunction\s+smoothstep\s*\(\s*(?:e0|edge0|min)\b|\bconst\s+smoothstep\s*=\s*\(\s*(?:e0|edge0|min)\b/;
    for (const file of tsFiles) {
      const rel = path.relative(ROOT, file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        if (glslOrderDeclRe.test(line)) {
          violations.push(`${rel}:${idx + 1} ${line.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it('never introduces legacy cache-busting ?v= query strings or forbidden copy in src/', () => {
    const qvHits: string[] = [];
    const copyHits: string[] = [];
    for (const file of tsFiles) {
      const rel = path.relative(ROOT, file);
      const text = fs.readFileSync(file, 'utf8');
      if (/\.(?:js|ts|css)\?v=\d+/.test(text)) {
        qvHits.push(rel);
      }
      if (text.includes('时辰帖')) {
        copyHits.push(`${rel}: contains 时辰帖`);
      }
      if (text.includes('铜罄')) {
        copyHits.push(`${rel}: contains 铜罄`);
      }
    }
    expect(qvHits).toEqual([]);
    expect(copyHits).toEqual([]);
  });

  it('preserves preserve-3d and GPU-composited progress invariants in src/styles/', () => {
    const shichenCss = cssFiles.find((f) => f.endsWith('epilogue-shichen.css'));
    expect(shichenCss).toBeDefined();
    if (shichenCss) {
      const css = fs.readFileSync(shichenCss, 'utf8');
      const cardTiltBlock = /\.sh-card-tilt\s*\{[^}]*\}/.exec(css)?.[0] ?? '';
      const cardFlipperBlock = /\.sh-card-flipper\s*\{[^}]*\}/.exec(css)?.[0] ?? '';
      expect(cardTiltBlock).not.toMatch(/will-change\s*:[^;]*opacity/);
      expect(cardFlipperBlock).not.toMatch(/will-change\s*:[^;]*opacity/);
    }
    const baseCss = cssFiles.find((f) => f.endsWith('base-hud.css'));
    expect(baseCss).toBeDefined();
    if (baseCss) {
      const css = fs.readFileSync(baseCss, 'utf8');
      expect(css).toContain('color-scheme: dark');
      expect(css).not.toMatch(/\.entry-mist-veil\s*\{[^}]*backdrop-filter/);
      expect(css).not.toMatch(/\.scroll-cue-text\s*\{[^}]*backdrop-filter/);
    }
  });

  it('has zero GLSL pow(signed, ...) calls vulnerable to WebGL2/Metal NaN on negative bases', () => {
    const violations: string[] = [];
    // Known non-negative GLSL base wrappers or safe unit-interval expressions
    const SAFE_BASE_RE =
      /^(?:max\(|abs\(|clamp\(|smoothstep\(|0\.5\s*\+\s*0\.5\s*\*|1\.0\s*-\s*(?:ndv|smoothstep\(|clamp\()|v?noise\d?\(|noise3\(|fine\b|sparkN\b|fresnel\b|ridge\b|ovalBase\b|an\b|y\b)/;

    for (const file of tsFiles) {
      const rel = path.relative(ROOT, file);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const trimmed = line.trimStart();
        if (
          trimmed.startsWith('//') ||
          trimmed.startsWith('*') ||
          !line.includes('pow(') ||
          line.includes('Math.pow(')
        ) {
          return;
        }
        // Scan every `pow(` call on this line with balanced-parenthesis argument extraction
        let cursor = 0;
        while (cursor < line.length) {
          const hit = line.indexOf('pow(', cursor);
          if (hit === -1) break;
          const prevChar = hit > 0 ? (line[hit - 1] ?? '') : '';
          if (/[a-zA-Z0-9_.]/.test(prevChar)) {
            cursor = hit + 4;
            continue;
          }
          let depth = 0;
          let commaIdx = -1;
          let endIdx = -1;
          for (let i = hit + 4; i < line.length; i++) {
            const ch = line[i];
            if (ch === '(') depth += 1;
            else if (ch === ')') {
              if (depth === 0) {
                endIdx = i;
                break;
              }
              depth -= 1;
            } else if (ch === ',' && depth === 0 && commaIdx === -1) {
              commaIdx = i;
            }
          }
          if (commaIdx !== -1 && endIdx !== -1) {
            const baseExpr = line.slice(hit + 4, commaIdx).trim();
            const expExpr = line.slice(commaIdx + 1, endIdx).trim();
            const isGaussianSquare =
              /exp\(\s*-\s*pow\(/.test(line.slice(Math.max(0, hit - 8), hit + 4)) &&
              /^2(?:\.0+)?$/.test(expExpr);
            const hasUnsafeSignedBase = !SAFE_BASE_RE.test(baseExpr);
            if (isGaussianSquare || hasUnsafeSignedBase) {
              violations.push(`${rel}:${idx + 1} pow(${baseExpr}, ${expExpr})`);
            }
            cursor = endIdx + 1;
          } else {
            cursor = hit + 4;
          }
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it('enforces WebGL2 shader edge-case invariants across sanctuary', () => {
    const materialsPath = path.join(SRC_DIR, 'packages/sanctuary/lib/craft/materials.ts');
    const materialsTxt = fs.readFileSync(materialsPath, 'utf8');
    expect(materialsTxt).not.toContain('pow((vDir.y');

    const goldenHallPath = path.join(
      SRC_DIR,
      'packages/sanctuary/lib/acts34/summit-golden-hall.ts',
    );
    const goldenHallTxt = fs.readFileSync(goldenHallPath, 'utf8');
    expect(goldenHallTxt).toContain('#include <tonemapping_fragment>');
    expect(goldenHallTxt).not.toContain("replace('#include <fog_fragment>'");

    const zixiaoAssetsPath = path.join(
      SRC_DIR,
      'packages/sanctuary/lib/act2-zixiao/zixiao-blender-assets.ts',
    );
    const zixiaoAssetsTxt = fs.readFileSync(zixiaoAssetsPath, 'utf8');
    expect(zixiaoAssetsTxt).toContain('#include <tonemapping_fragment>');
    expect(zixiaoAssetsTxt).not.toContain("replace('#include <fog_fragment>'");

    const ipShadersPath = path.join(SRC_DIR, 'packages/sanctuary/lib/ip-apparitions/ip-shaders.ts');
    const ipShadersTxt = fs.readFileSync(ipShadersPath, 'utf8');
    expect(ipShadersTxt).toContain('vec3 _fPosSync = position;');
    expect(ipShadersTxt).toContain('transformed = _fPosSync;');
  });

  it('keeps epilogue descendant cursors, hidden controls, and epiAudioBtn aria-pressed intact', () => {
    const inspectCss = fs.readFileSync(path.join(SRC_DIR, 'styles/inspect-stage.css'), 'utf8');
    expect(inspectCss).toContain('body.in-epilogue summary *');
    expect(inspectCss).toContain('body.in-epilogue button *');
    expect(inspectCss).toContain('body.in-epilogue a *');
    expect(inspectCss).toContain('body.in-epilogue [role="button"] *');
    expect(inspectCss).toContain('body.in-epilogue .wcat-card.is-center *');

    const epilogueCss = fs.readFileSync(path.join(SRC_DIR, 'styles/epilogue-shichen.css'), 'utf8');
    expect(epilogueCss).toMatch(/\.epilogue-section\s+\[hidden\]/);

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toMatch(/id="epiAudioBtn"[^>]*aria-pressed="false"/);

    const mainTs = fs.readFileSync(path.join(SRC_DIR, 'app/main.ts'), 'utf8');
    expect(mainTs).toContain('activateNoWebGLEpilogueFallback');
    expect(mainTs).not.toContain('onReturnTo3D: () => {}');
    expect(mainTs).not.toContain('onReturnToGate: () => {}');
  });
});
