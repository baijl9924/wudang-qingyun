import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PUBLIC_DIR = path.join(ROOT, 'public');

function walkFiles(dir: string): { files: string[]; symlinks: string[] } {
  const files: string[] = [];
  const symlinks: string[] = [];
  if (!fs.existsSync(dir)) return { files, symlinks };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      symlinks.push(full);
    } else if (entry.isDirectory()) {
      const sub = walkFiles(full);
      files.push(...sub.files);
      symlinks.push(...sub.symlinks);
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return { files, symlinks };
}

describe('asset hygiene, Cloudflare Workers config & headers integrity', () => {
  it('contains zero symlinks in public/ and has all 7 pre-baked PBR WebP assets', () => {
    const { symlinks } = walkFiles(PUBLIC_DIR);
    expect(symlinks).toEqual([]);

    const baked = [
      'bluestone_diff.webp',
      'bluestone_nor.webp',
      'bluestone_rough.webp',
      'glazed_peacock_diff.webp',
      'glazed_emerald_diff.webp',
      'glazed_tile_nor.webp',
      'glazed_tile_rough.webp',
    ];
    for (const file of baked) {
      const full = path.join(PUBLIC_DIR, 'pbr/baked', file);
      expect(fs.existsSync(full), `missing ${file}`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(500);
    }
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'models/twelve_beams_baked.glb'))).toBe(true);
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'twelve_beams_baked.glb'))).toBe(false);
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'vendor'))).toBe(false);
    expect(
      fs.existsSync(path.join(PUBLIC_DIR, 'opening_candidates/ancient_maps')),
      'archived offline maps must stay outside public/',
    ).toBe(false);

    // Every self-hosted font in public/fonts/ must be present, non-empty, and 100% SIL OFL 1.1
    const requiredFonts = [
      'wudang-serif.woff2',
      'wudang-sans.woff2',
      'wudang-kai-regular.woff2',
      'wudang-kai-medium.woff2',
      'wudang-plaque.woff2',
      'wudang-seal.woff2',
      'wudang-display.woff2',
      'OFL.txt',
      'NOTICE.txt',
    ];
    for (const file of requiredFonts) {
      const full = path.join(PUBLIC_DIR, 'fonts', file);
      expect(fs.existsSync(full), `missing public/fonts/${file}`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(500);
    }
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'fonts/ARPHICPL.txt'))).toBe(false);
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'fonts/wudang-kai.woff2'))).toBe(false);

    // Every published GLB in public/models/ must carry EXT_meshopt_compression
    const modelsDir = path.join(PUBLIC_DIR, 'models');
    const glbFiles = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.glb'));
    expect(glbFiles.length).toBeGreaterThanOrEqual(14);
    expect(glbFiles, 'missing sculpted GLB ming_arch_kit.glb').toContain('ming_arch_kit.glb');
    for (const file of glbFiles) {
      const buf = fs.readFileSync(path.join(modelsDir, file));
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
        extensionsUsed?: string[];
      };
      expect(
        gltf.extensionsUsed ?? [],
        `${file} must be compressed with EXT_meshopt_compression`,
      ).toContain('EXT_meshopt_compression');
    }
  });

  it('verifies all 34 atlas images, prologue manifest plates, and figurine GLBs exist cleanly', () => {
    const atlas = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'real_v7/wudang_atlas.json'), 'utf8'),
    ) as { count: number; items: Array<{ img: string; credit?: string }> };
    expect(atlas.items.length).toBe(34);
    for (const item of atlas.items) {
      const rel = item.img.replace(/^\/+/, '');
      expect(fs.existsSync(path.join(PUBLIC_DIR, rel)), `missing atlas image ${rel}`).toBe(true);
    }

    const manifest = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'real_v7/prologue_mix/manifest.json'), 'utf8'),
    ) as {
      video?: {
        src?: string;
        webm?: string;
        poster?: string;
      };
      shots: Array<{
        src?: string;
        portrait?: string;
        field?: string;
        portraitField?: string;
      }>;
      layers: Record<string, { src?: string }>;
    };
    const mixDir = path.join(PUBLIC_DIR, 'real_v7/prologue_mix');
    const resolvePublic = (p: string): string =>
      p.startsWith('/') ? path.join(PUBLIC_DIR, p.replace(/^\/+/, '')) : path.join(mixDir, p);
    if (manifest.video) {
      for (const mediaPath of [manifest.video.src, manifest.video.webm, manifest.video.poster]) {
        if (mediaPath) {
          const full = resolvePublic(mediaPath);
          expect(fs.existsSync(full), `missing prologue video asset ${mediaPath}`).toBe(true);
          expect(fs.statSync(full).size).toBeGreaterThan(10_000);
        }
      }
    }
    for (const shot of manifest.shots) {
      for (const f of [shot.src, shot.portrait, shot.field, shot.portraitField]) {
        if (f) expect(fs.existsSync(resolvePublic(f)), `missing prologue ${f}`).toBe(true);
      }
    }
    for (const layer of Object.values(manifest.layers)) {
      if (layer.src) {
        expect(fs.existsSync(resolvePublic(layer.src)), `missing layer ${layer.src}`).toBe(true);
      }
    }

    const figurines = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'data/wudang-figurines.json'), 'utf8'),
    ) as { items: Array<{ glbUrl: string | null }> };
    expect(figurines.items.length).toBe(5);
    for (const item of figurines.items) {
      if (item.glbUrl) {
        expect(item.glbUrl).not.toContain('?v=');
        const rel = item.glbUrl.replace(/^\/+/, '');
        expect(fs.existsSync(path.join(PUBLIC_DIR, rel)), `missing figurine ${rel}`).toBe(true);
      }
    }
  });

  it('enforces strict CSP, immutable /assets/* cache, no wildcard CORS, and valid wrangler.jsonc', () => {
    const headers = fs.readFileSync(path.join(PUBLIC_DIR, '_headers'), 'utf8');
    expect(headers).not.toContain('Access-Control-Allow-Origin: *');
    expect(headers).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(headers).toContain("style-src 'self'");
    expect(headers).toContain("media-src 'self'");
    expect(headers).not.toContain("'unsafe-inline'");
    expect(headers).toContain('/assets/*');
    expect(headers).toContain('Cache-Control: public, max-age=31536000, immutable');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toContain('importmap');
    expect(indexHtml).not.toMatch(/\?v=\d+/);
    expect(indexHtml).not.toMatch(/\sstyle="/);
    expect(indexHtml).not.toContain('wudang.svg');
    expect(fs.existsSync(path.join(PUBLIC_DIR, 'real_v7/prologue_mix/wudang.svg'))).toBe(false);
    expect(indexHtml).toContain('brandSealHeroGrad');
    expect(indexHtml).toContain('brandSealTopGrad');
    expect(indexHtml).toContain('brandSealEpiGrad');
    expect(indexHtml).toContain('<link rel="canonical" href="https://wudang.baiforge.me/" />');
    expect(indexHtml).toContain(
      '<meta property="og:image" content="https://wudang.baiforge.me/gallery_real/jinding_classic.jpg" />',
    );
    expect(indexHtml).toContain('/real_v7/prologue_mix/hero-title-slender.webp');
    expect(
      fs.existsSync(path.join(PUBLIC_DIR, 'real_v7/prologue_mix/hero-title-slender.webp')),
    ).toBe(true);

    const deployWorkflow = fs.readFileSync(
      path.join(ROOT, '.github/workflows/deploy-cloudflare.yml'),
      'utf8',
    );
    expect(deployWorkflow).not.toMatch(/\b[0-9a-f]{32}\b/i);

    const geeseSvg = fs.readFileSync(
      path.join(PUBLIC_DIR, 'real_v7/prologue_mix/geese.svg'),
      'utf8',
    );
    expect(geeseSvg).not.toContain('<style>');

    const wranglerRaw = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');
    const stripped = wranglerRaw.replace(/^\s*\/\/.*$/gm, '');
    const wrangler = JSON.parse(stripped) as {
      name: string;
      assets: { directory: string; not_found_handling?: string };
      observability: {
        enabled: boolean;
        logs?: { enabled: boolean };
        traces?: { enabled: boolean };
      };
    };
    expect(wrangler.name).toBe('wudang-qingyun');
    expect(wrangler.assets.directory).toBe('./dist');
    expect(wrangler.assets.not_found_handling).toBe('404-page');
    expect(wrangler.observability.enabled).toBe(true);
    expect(wrangler.observability.logs?.enabled).toBe(true);
    expect(wrangler.observability.traces?.enabled).toBe(true);

    const notFoundHtmlPath = path.join(PUBLIC_DIR, '404.html');
    const notFoundCssPath = path.join(PUBLIC_DIR, '404.css');
    expect(fs.existsSync(notFoundHtmlPath), 'missing public/404.html').toBe(true);
    expect(fs.existsSync(notFoundCssPath), 'missing public/404.css').toBe(true);
    const notFoundHtml = fs.readFileSync(notFoundHtmlPath, 'utf8');
    expect(notFoundHtml).toContain('href="/404.css"');
    expect(notFoundHtml).toContain('href="/"');
    expect(notFoundHtml).not.toMatch(/\sstyle="/);
    expect(notFoundHtml).not.toContain('<style');
    expect(notFoundHtml).not.toContain('<script');
    expect(headers).toContain('/404.html');
  });

  it('keeps official external links synchronized without dead hosts and validates all markdown relative links', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const routesRaw = fs.readFileSync(path.join(PUBLIC_DIR, 'data/wudang-routes.json'), 'utf8');
    expect(indexHtml).not.toContain('www.wdszwd.com');
    expect(routesRaw).not.toContain('www.wdszwd.com');

    const routes = JSON.parse(routesRaw) as {
      practicalCards: Array<{ id: string; links?: Array<{ href: string }> }>;
    };
    const officialLinks =
      routes.practicalCards.find((c) => c.id === 'official')?.links?.map((l) => l.href) ?? [];
    expect(officialLinks).toEqual([
      'https://www.wudangshan.gov.cn/',
      'https://wdszwd.com/',
      'https://www.wudangwenlv.com/',
    ]);
    for (const href of officialLinks) {
      expect(indexHtml, `index.html footer missing official link ${href}`).toContain(
        `href="${href}"`,
      );
    }

    const mdRoots = [
      path.join(ROOT, 'README.md'),
      path.join(ROOT, 'AGENTS.md'),
      path.join(ROOT, 'GLOSSARY.md'),
      path.join(ROOT, 'THIRD_PARTY_NOTICES.md'),
      path.join(ROOT, 'scripts/README.md'),
      path.join(ROOT, 'src/packages/README.md'),
      ...walkFiles(path.join(ROOT, 'docs')).files.filter((f) => f.endsWith('.md')),
    ];
    const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
    for (const mdFile of mdRoots) {
      const content = fs.readFileSync(mdFile, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = linkRe.exec(content)) !== null) {
        const target = match[1]?.trim() ?? '';
        if (!target || /^(?:https?:|mailto:|#)/.test(target)) continue;
        const cleanTarget = target.split('#')[0] ?? '';
        const resolved = path.resolve(path.dirname(mdFile), cleanTarget);
        expect(
          fs.existsSync(resolved),
          `broken markdown link in ${path.relative(ROOT, mdFile)}: ${target}`,
        ).toBe(true);
      }
    }
  });
});
