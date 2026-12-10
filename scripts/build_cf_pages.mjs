#!/usr/bin/env node
/**
 * Build a symlink-free static deployment bundle in ./dist for Cloudflare Pages / Workers Static Assets.
 * Explicitly materializes index.html, v7-opening.html, css/, js/, data/ from ./web so builds work identically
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

// Entries in public/ that are symlinks to web/ in git — materialize directly from web/ for cross-platform safety
const EXPLICIT_WEB_OVERRIDES = new Map([
  ['index.html', path.join(WEB_DIR, 'v7-opening.html')],
  ['v7-opening.html', path.join(WEB_DIR, 'v7-opening.html')],
  ['css', path.join(WEB_DIR, 'css')],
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
        copyTree(srcPath, dstPath, relPath);
      } else if (st.isFile()) {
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
