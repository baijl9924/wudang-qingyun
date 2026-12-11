#!/usr/bin/env node
/**
 * Build a symlink-free static deployment bundle in ./dist for Cloudflare Pages / Workers Static Assets.
 * Explicitly materializes index.html, v7-opening.html, js/, data/ from ./web so builds work identically
 * on Linux, macOS, and Windows checkouts (even when git core.symlinks=false), and copies all other static assets
 * from ./public as regular files while enforcing Cloudflare's 25 MiB per-file limit and guarding against symlink cycles.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const WEB_DIR = path.join(ROOT, 'web');
const DIST_DIR = path.join(ROOT, 'dist');
const CF_MAX_FILE_BYTES = 25 * 1024 * 1024;
const SKIP_NAMES = new Set(['.DS_Store', 'Thumbs.db']);

// Compute exact transitive closure of public/vendor/* files imported by web/ (drops ~519 unused Three.js/GSAP files!)
function collectNeededVendorRelPaths() {
  const htmlTxt = fs.readFileSync(path.join(WEB_DIR, 'v7-opening.html'), 'utf8');
  const mapMatch = htmlTxt.match(/<script\s+type="importmap">\s*([\s\S]*?)<\/script>/);
  const importsMap = mapMatch ? (JSON.parse(mapMatch[1]).imports || {}) : {};

  const resolveBare = (sp) => {
    if (importsMap[sp]) return importsMap[sp].replace(/^\/+/, '');
    for (const [k, v] of Object.entries(importsMap)) {
      if (k.endsWith('/') && sp.startsWith(k)) {
        return (v + sp.slice(k.length)).replace(/^\/+/, '');
      }
    }
    return null;
  };

  const needed = new Set();
  const traceVendor = (pubRel) => {
    const norm = pubRel.replace(/\\/g, '/');
    if (!norm.startsWith('vendor/') || needed.has(norm)) return;
    let abs = path.join(PUBLIC_DIR, norm);
    let finalNorm = norm;
    if (!fs.existsSync(abs) && fs.existsSync(abs + '.js')) {
      abs += '.js';
      finalNorm += '.js';
    }
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return;
    needed.add(finalNorm);
    const txt = fs.readFileSync(abs, 'utf8');
    const rx = /\b(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]/g;
    let m;
    while ((m = rx.exec(txt)) !== null) {
      const sp = m[1] || m[2];
      if (sp.startsWith('.')) {
        traceVendor(path.posix.normalize(path.posix.join(path.posix.dirname(finalNorm), sp)));
      } else {
        const mapped = resolveBare(sp);
        if (mapped) traceVendor(mapped);
      }
    }
  };

  const scanWebJs = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) scanWebJs(p);
      else if (ent.name.endsWith('.js')) {
        const txt = fs.readFileSync(p, 'utf8');
        const rx = /from\s+['"]([^'"]+)['"]/g;
        let m;
        while ((m = rx.exec(txt)) !== null) {
          const mapped = resolveBare(m[1]);
          if (mapped) traceVendor(mapped);
        }
      }
    }
  };
  scanWebJs(path.join(WEB_DIR, 'js'));
  return needed;
}

const NEEDED_VENDOR_FILES = collectNeededVendorRelPaths();

// Entries in public/ that are symlinks to web/ in git — materialize directly from web/ for cross-platform safety
const EXPLICIT_WEB_OVERRIDES = new Map([
  ['index.html', path.join(WEB_DIR, 'v7-opening.html')],
  ['v7-opening.html', path.join(WEB_DIR, 'v7-opening.html')],
  ['js', path.join(WEB_DIR, 'js')],
  ['data', path.join(WEB_DIR, 'data')]
]);

let fileCount = 0;
let totalBytes = 0;
let maxFileBytes = 0;
let maxFileRel = '';
const visitedDirs = new Set();

function copyFileChecked(srcPath, dstPath, relPath) {
  const st = fs.statSync(srcPath);
  if (st.size > CF_MAX_FILE_BYTES) {
    throw new Error(
      `File ${relPath} is ${(st.size / (1024 * 1024)).toFixed(2)} MiB, exceeding Cloudflare's 25 MiB limit`
    );
  }
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  fileCount++;
  totalBytes += st.size;
  if (st.size > maxFileBytes) {
    maxFileBytes = st.size;
    maxFileRel = relPath;
  }
}

function copyTree(srcDir, dstDir, relPrefix = '') {
  const realDir = fs.realpathSync(srcDir);
  if (visitedDirs.has(realDir)) {
    throw new Error(`Symlink cycle detected at ${relPrefix || '.'} -> ${realDir}`);
  }
  visitedDirs.add(realDir);
  try {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const name of fs.readdirSync(srcDir)) {
      if (SKIP_NAMES.has(name)) continue;
      const relPath = relPrefix ? `${relPrefix}/${name}` : name;
      // Top-level entries with explicit web/ overrides are handled directly from web/ below
      if (!relPrefix && EXPLICIT_WEB_OVERRIDES.has(name)) continue;

      const srcPath = path.join(srcDir, name);
      const dstPath = path.join(dstDir, name);

      let st;
      try {
        st = fs.statSync(srcPath);
      } catch (err) {
        throw new Error(`Broken symlink or unreadable entry at public/${relPath}: ${err.message}`);
      }

      if (st.isDirectory()) {
        if (relPath === 'vendor') {
          for (const vRel of [...NEEDED_VENDOR_FILES].sort()) {
            copyFileChecked(path.join(PUBLIC_DIR, vRel), path.join(DIST_DIR, vRel), vRel);
          }
          continue;
        }
        copyTree(srcPath, dstPath, relPath);
      } else if (st.isFile()) {
        if (relPath.startsWith('pbr/coast_sand_rocks_02_')) continue;
        copyFileChecked(srcPath, dstPath, relPath);
      }
    }
  } finally {
    visitedDirs.delete(realDir);
  }
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
copyTree(PUBLIC_DIR, DIST_DIR);

for (const [relName, webSrc] of EXPLICIT_WEB_OVERRIDES.entries()) {
  const dstPath = path.join(DIST_DIR, relName);
  const st = fs.statSync(webSrc);
  if (st.isDirectory()) {
    copyTree(webSrc, dstPath, relName);
  } else {
    copyFileChecked(webSrc, dstPath, relName);
  }
}

console.log(
  `[build_cf_pages] Built ./dist (${fileCount} regular files, ${(totalBytes / (1024 * 1024)).toFixed(2)} MiB total, ` +
  `largest: ${maxFileRel} ${(maxFileBytes / (1024 * 1024)).toFixed(2)} MiB, 0 symlinks)`
);
