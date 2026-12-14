/**
 * Consolidated Epilogue DOM, Strict-CSP Sanitization, Reduced-Motion & Focus-Trap Utilities.
 */

import type { SanitizedUrlKind } from './types';

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

/**
 * Escape HTML special characters so untrusted strings cannot inject markup or attributes.
 */
export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate external URLs, local atlas image paths, and local GLB model paths against XSS payloads.
 * Strips legacy cache-busting query strings on validated GLB URLs so runtime fetches remain clean.
 */
export function sanitizeUrl(url: unknown, kind: SanitizedUrlKind = 'external'): string {
  if (typeof url !== 'string') return kind === 'external' ? '#' : '';
  const trimmed = url.trim();
  if (!trimmed || hasControlChars(trimmed) || trimmed.includes('\\') || trimmed.includes('..')) {
    return kind === 'external' ? '#' : '';
  }

  if (kind === 'external') {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return trimmed;
      }
    } catch {
      return '#';
    }
    return '#';
  }

  if (kind === 'image') {
    return /^\/(real_v7|gallery_real|real_v3|opening_candidates)\/[a-z0-9_./-]+\.(webp|png|jpe?g|avif|svg)$/i.test(
      trimmed,
    )
      ? trimmed
      : '';
  }

  const qIdx = trimmed.indexOf('?');
  const pathPart = qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed;
  const queryPart = qIdx >= 0 ? trimmed.slice(qIdx + 1) : '';
  if (qIdx >= 0 && !/^v=\d+$/i.test(queryPart)) {
    return '';
  }
  return /^\/(models\/[a-z0-9_.-]+\.glb|twelve_beams_baked\.glb)$/i.test(pathPart) ? pathPart : '';
}

export function sanitizeImagePath(url: unknown): string {
  return sanitizeUrl(url, 'image');
}

export function sanitizeExternalUrl(url: unknown): string {
  return sanitizeUrl(url, 'external');
}

export function sanitizeGlbUrl(url: unknown): string | null {
  const clean = sanitizeUrl(url, 'glb');
  return clean || null;
}

export function sanitizeHex(val: unknown, fallback = '#D4AF6A'): string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.trim()) ? val.trim() : fallback;
}

export function sanitizePreviewImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || hasControlChars(trimmed)) return '';
  if (/^blob:/i.test(trimmed)) return trimmed;
  if (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  return sanitizeImagePath(trimmed);
}

let cachedMatchMediaFn: typeof window.matchMedia | undefined;
let cachedReducedMotionMql: MediaQueryList | null = null;

export function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (cachedReducedMotionMql && window.matchMedia === cachedMatchMediaFn) {
    return cachedReducedMotionMql.matches;
  }
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (typeof MediaQueryList !== 'undefined' && mql instanceof MediaQueryList) {
    cachedMatchMediaFn = window.matchMedia;
    cachedReducedMotionMql = mql;
  } else {
    cachedMatchMediaFn = undefined;
    cachedReducedMotionMql = null;
  }
  return Boolean(mql?.matches);
}

export function vibrateSafe(pattern: VibratePattern): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors in restricted environments.
    }
  }
}

export function setDialogVisibility(el: HTMLElement | null | undefined, open: boolean): void {
  if (!el) return;
  el.classList.toggle('open', open);
  el.inert = !open;
  el.toggleAttribute('inert', !open);
  el.setAttribute('aria-hidden', open ? 'false' : 'true');
}

/**
 * Trap Tab / Shift+Tab focus cleanly inside an open modal dialog across visible focusable controls.
 */
export function trapDialogFocus(
  dialogEl: Element | null | undefined,
  e: Pick<KeyboardEvent, 'preventDefault' | 'shiftKey'>,
): boolean {
  if (!dialogEl) return false;
  const hasLayoutEngine =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.getClientRects === 'function' &&
    document.documentElement.getClientRects().length > 0;

  const focusables = Array.from(
    dialogEl.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => {
    if (el.closest('[inert], [hidden]')) return false;
    let anc: Element | null = el;
    while (anc) {
      if ((anc as HTMLElement).inert === true) return false;
      anc = anc.parentElement;
    }
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    if (!hasLayoutEngine) return true;
    return typeof el.getClientRects === 'function'
      ? el.getClientRects().length > 0
      : el.offsetParent !== null;
  });

  if (!focusables.length) return false;
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  const idx = active instanceof HTMLElement ? focusables.indexOf(active) : -1;
  e.preventDefault();
  if (idx === -1) {
    const target = e.shiftKey ? focusables[focusables.length - 1] : focusables[0];
    target?.focus();
    return true;
  }
  const nextIdx = (idx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
  focusables[nextIdx]?.focus();
  return true;
}
