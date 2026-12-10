#!/usr/bin/env node
/**
 * Build a symlink-free static deployment bundle in ./dist for Cloudflare Pages / Workers Static Assets.
 * Dereferences public/index.html, public/v7-opening.html, public/css, public/js, public/data
 * and copies all static assets as regular files/directories, enforcing Cloudflare's 25 MiB per-file cap.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const CF_MAX_FILE_BYTES = 25 * 1024 * 1024;
const SKIP_NAMES = new Set(['.DS_Store', 'Thumbs.db']);

let fileCount = 0;
let totalBytes = 0;
let maxFileBytes = 0;
let maxFileRel = '';

function copyDereferenced(srcDir, dstDir, relPrefix = '') {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const name of fs.readdirSync(srcDir)) {
    if (SKIP_NAMES.has(name)) continue;
    const srcPath = path.join(srcDir, name);
    const dstPath = path.join(dstDir, name);
    const relPath = relPrefix ? `${relPrefix}/${name}` : name;

    let st;
    try {
      // fs.statSync follows symlinks so every symlinked file/dir materializes as a real file/dir
      st = fs.statSync(srcPath);
    } catch (err) {
      throw new Error(`Broken symlink or unreadable entry at public/${relPath}: ${err.message}`);
    }

    if (st.isDirectory()) {
      copyDereferenced(srcPath, dstPath, relPath);
    } else if (st.isFile()) {
      if (st.size > CF_MAX_FILE_BYTES) {
        throw new Error(
          `File public/${relPath} is ${(st.size / (1024 * 1024)).toFixed(2)} MiB, exceeding Cloudflare's 25 MiB limit`
        );
      }
      fs.copyFileSync(srcPath, dstPath);
      fileCount++;
      totalBytes += st.size;
      if (st.size > maxFileBytes) {
        maxFileBytes = st.size;
        maxFileRel = relPath;
      }
    }
  }
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
copyDereferenced(PUBLIC_DIR, DIST_DIR);

console.log(
  `[build_cf_pages] Built ./dist (${fileCount} regular files, ${(totalBytes / (1024 * 1024)).toFixed(2)} MiB total, ` +
  `largest: ${maxFileRel} ${(maxFileBytes / (1024 * 1024)).toFixed(2)} MiB, 0 symlinks)`
);
