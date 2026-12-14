#!/usr/bin/env node
/**
 * Sync heavy static media assets from `public/` to a Cloudflare R2 bucket via
 * zero-dependency AWS S3 Signature Version 4 (`AWS4-HMAC-SHA256`).
 *
 * Operational scope & runtime boundary:
 *   - By default, the web app loads all assets from same-origin paths (`/models/*`,
 *     `/soundtrack/*`, `/pbr/*`, `/real_v7/*`) served directly by Cloudflare Workers
 *     Static Assets (`./dist` in `wrangler.jsonc`) under `public/_headers`'s strict
 *     `'self'`-only CSP.
 *   - Running `npm run r2:sync` mirrors heavy media into R2 (backup / mirror / origin
 *     staging), and does NOT by itself rewrite runtime URLs or attach an R2 binding in
 *     `wrangler.jsonc`. To serve live traffic from R2, pair the bucket with same-origin
 *     Cloudflare edge routing / Worker proxy rules (or update `public/_headers` CSP if
 *     serving from a separate R2 custom domain).
 *
 * Required environment variables:
 *   R2_ENDPOINT           e.g. https://<account_id>.r2.cloudflarestorage.com
 *   R2_ACCESS_KEY_ID      R2 S3 API Access Key ID
 *   R2_SECRET_ACCESS_KEY  R2 S3 API Secret Access Key
 *
 * Optional environment variables:
 *   R2_BUCKET             Bucket name (default: "wudang-qingyun-assets")
 *   R2_CACHE_CONTROL      Cache-Control header (default: "public, max-age=604800, stale-while-revalidate=86400")
 *
 * Flags:
 *   --dry-run             List files that would be uploaded without network writes
 *   --force               Upload even when remote ETag matches local MD5
 *   --all                 Upload all files in `public/` (default: heavy media only: models, soundtrack, pbr, prologue video)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(REPO_ROOT, 'public');

const MIME_BY_EXT = {
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.hdr': 'application/octet-stream',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
};

const DEFAULT_MEDIA_PREFIXES = ['models/', 'soundtrack/', 'pbr/', 'real_v7/prologue_mix/'];
const DEFAULT_MEDIA_EXTS = new Set(['.glb', '.mp3', '.mp4', '.webm', '.hdr']);

const KNOWN_FLAGS = new Set(['--dry-run', '--force', '--all', '--help', '-h']);
const USAGE = `Usage: node scripts/sync_r2_assets.mjs [--dry-run] [--force] [--all]

  --dry-run   List files that would be uploaded without network writes
  --force     Upload even when remote ETag matches local MD5
  --all       Upload all files in public/ (default: heavy media only)
  --help, -h  Show this help`;

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function md5Hex(data) {
  return crypto.createHash('md5').update(data).digest('hex');
}

function hmacSha256(key, msg) {
  return crypto.createHmac('sha256', key).update(msg).digest();
}

function encodeS3Path(key) {
  return key
    .split('/')
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
}

function collectFiles(rootDir, prefix = '') {
  const out = [];
  if (!fs.existsSync(rootDir)) return out;
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const abs = path.join(rootDir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...collectFiles(abs, rel));
    } else if (entry.isFile()) {
      out.push({ abs, key: rel });
    }
  }
  return out;
}

function signRequest({ method, endpoint, bucket, key, headers, payloadHash, accessKeyId, secretAccessKey }) {
  const url = new URL(`${endpoint.replace(/\/+$/, '')}/${bucket}/${encodeS3Path(key)}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';

  const normalizedHeaders = {
    host: url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = String(v).trim();
  }

  const sortedKeys = Object.keys(normalizedHeaders).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${normalizedHeaders[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalRequest = [
    method,
    url.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders = { ...normalizedHeaders, authorization: authHeader };
  delete fetchHeaders.host;
  return { url: url.toString(), headers: fetchHeaders };
}

async function headRemoteEtag(cfg, key) {
  const emptyHash = sha256Hex('');
  const req = signRequest({
    method: 'HEAD',
    endpoint: cfg.endpoint,
    bucket: cfg.bucket,
    key,
    headers: {},
    payloadHash: emptyHash,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  });
  const res = await fetch(req.url, { method: 'HEAD', headers: req.headers });
  if (res.status !== 200) return null;
  const raw = res.headers.get('etag');
  return raw ? raw.replace(/^"+|"+$/g, '').toLowerCase() : null;
}

async function putObject(cfg, key, body, contentType) {
  const payloadHash = sha256Hex(body);
  const req = signRequest({
    method: 'PUT',
    endpoint: cfg.endpoint,
    bucket: cfg.bucket,
    key,
    headers: {
      'content-type': contentType,
      'cache-control': cfg.cacheControl,
    },
    payloadHash,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  });
  const res = await fetch(req.url, {
    method: 'PUT',
    headers: req.headers,
    body,
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`PUT ${key} failed (${res.status}): ${errBody.slice(0, 300)}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const unknown = argv.filter((arg) => !KNOWN_FLAGS.has(arg));
  if (unknown.length > 0) {
    // Fail fast: a typo such as --dryrun must never fall through to a real upload.
    console.error(`[r2-sync] Unknown argument(s): ${unknown.join(', ')}`);
    console.error(USAGE);
    process.exit(1);
  }
  const args = new Set(argv);
  if (args.has('--help') || args.has('-h')) {
    console.log(USAGE);
    return;
  }
  const dryRun = args.has('--dry-run');
  const force = args.has('--force');
  const includeAll = args.has('--all');

  const bucket = process.env.R2_BUCKET || 'wudang-qingyun-assets';
  const cacheControl =
    process.env.R2_CACHE_CONTROL || 'public, max-age=604800, stale-while-revalidate=86400';

  const allFiles = collectFiles(PUBLIC_DIR)
    .filter(({ key }) => !key.startsWith('_'))
    .filter(({ key }) => {
      if (includeAll) return true;
      const ext = path.extname(key).toLowerCase();
      return (
        DEFAULT_MEDIA_EXTS.has(ext) &&
        DEFAULT_MEDIA_PREFIXES.some((prefix) => key.startsWith(prefix))
      );
    })
    .sort((a, b) => a.key.localeCompare(b.key));

  const totalBytes = allFiles.reduce((sum, f) => sum + fs.statSync(f.abs).size, 0);
  console.log(
    `[r2-sync] Selected ${allFiles.length} file(s) (${(totalBytes / 1024 / 1024).toFixed(2)} MB) for bucket "${bucket}"${dryRun ? ' [DRY RUN]' : ''}`,
  );

  if (allFiles.length === 0) {
    console.error(
      '[r2-sync] No files selected — check that public/ exists and contains heavy media ' +
        '(models/, soundtrack/, pbr/, real_v7/prologue_mix/), or pass --all.',
    );
    process.exit(1);
  }

  if (dryRun) {
    for (const f of allFiles) {
      const ext = path.extname(f.key).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
      const kb = (fs.statSync(f.abs).size / 1024).toFixed(1);
      console.log(`  - ${f.key} (${kb} KB, ${mime})`);
    }
    return;
  }

  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !accessKeyId || !secretAccessKey) {
    console.error(
      '[r2-sync] Missing required env vars: R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY',
    );
    process.exit(1);
  }

  const cfg = { endpoint, bucket, cacheControl, accessKeyId, secretAccessKey };
  let uploaded = 0;
  let skipped = 0;
  const failures = [];

  for (const f of allFiles) {
    try {
      const body = fs.readFileSync(f.abs);
      const ext = path.extname(f.key).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
      const localMd5 = md5Hex(body);

      if (!force) {
        const remoteEtag = await headRemoteEtag(cfg, f.key);
        if (remoteEtag && remoteEtag === localMd5) {
          skipped += 1;
          console.log(`  = skip (unchanged) ${f.key}`);
          continue;
        }
      }

      await putObject(cfg, f.key, body, mime);
      uploaded += 1;
      console.log(`  ↑ uploaded ${f.key} (${(body.length / 1024).toFixed(1)} KB, ${mime})`);
    } catch (err) {
      // One failed object must not abort the rest of the mirror sync.
      failures.push(f.key);
      console.error(`  ✗ failed ${f.key}: ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(
    `[r2-sync] Done: ${uploaded} uploaded, ${skipped} unchanged, ${failures.length} failed.`,
  );
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[r2-sync] Fatal:', err);
  process.exit(1);
});
