/**
 * Pure shared local & external audio URL normalizer (zero `three`, `react`, or `DOM` imports).
 *
 * Globally prevents three common failures when editing room JSON configs:
 * 1. Accidental `public/` prefix (e.g. `"public/audio/rain_room/song.mp3"` -> `"/audio/rain_room/song.mp3"`).
 * 2. Windows backslashes (`\` -> `/`) and duplicate slashes (`//`).
 * 3. Unencoded spaces/Unicode in filenames (e.g. `"Nit Khair Manga Sohneya 3.mp3"` ->
 *    `"Nit%20Khair%20Manga%20Sohneya%203.mp3"`) without double-encoding already-encoded `%20`.
 */

const UNSAFE_SCHEME_RE = /^(javascript:|data:|vbscript:)/i;
const HTTP_SCHEME_RE = /^https?:\/\//i;

function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export function encodePathSegments(pathname: string): string {
  const parts = pathname.split('/');
  return parts
    .map((seg) => (seg.length === 0 ? '' : encodeURIComponent(safeDecodeSegment(seg))))
    .join('/');
}

export function isExternalHttpUrl(raw: string): boolean {
  return HTTP_SCHEME_RE.test(raw.trim());
}

export function normalizeLocalAudioUrl(
  rawPath: string,
  options?: {
    readonly defaultFolder?: string;
    readonly baseUrl?: string;
  }
): string {
  const trimmed = rawPath.trim();
  if (!trimmed || UNSAFE_SCHEME_RE.test(trimmed)) return '';

  // External HTTP(S) URLs: preserve scheme/host/query/hash, encode spaces cleanly in pathname only
  if (HTTP_SCHEME_RE.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      parsed.pathname = encodePathSegments(parsed.pathname);
      return parsed.toString();
    } catch {
      return trimmed.replace(/ /g, '%20');
    }
  }

  // Convert Windows slashes & strip accidental leading `public/` or `./public/`
  let normalized = trimmed.replace(/\\/g, '/').replace(/^\.\//, '');
  normalized = normalized.replace(/^\/?public\//i, '/');

  // Preserve `/api/...` routes verbatim (encode pathname segments only)
  if (normalized.startsWith('/api/')) {
    const qIdx = normalized.indexOf('?');
    const p = qIdx >= 0 ? normalized.slice(0, qIdx) : normalized;
    const q = qIdx >= 0 ? normalized.slice(qIdx) : '';
    return `${encodePathSegments(p)}${q}`;
  }

  // Root-relative path (e.g. `/audio/rain_room/song.mp3` or `/rain_room/song.mp3`)
  let relPath: string;
  if (normalized.startsWith('/')) {
    relPath = normalized;
  } else {
    const defaultFolder = (options?.defaultFolder ?? '').trim().replace(/\\/g, '/');
    if (defaultFolder) {
      const cleanFolder = defaultFolder
        .replace(/^\.\//, '')
        .replace(/^\/?public\//i, '/')
        .replace(/\/+$/, '');
      const prefix = cleanFolder.startsWith('/') ? cleanFolder : `/${cleanFolder}`;
      relPath = `${prefix}/${normalized.replace(/^\/+/, '')}`;
    } else {
      relPath = `/${normalized}`;
    }
  }

  // Collapse duplicate slashes cleanly, then safely percent-encode each segment
  relPath = relPath.replace(/\/{2,}/g, '/');
  const encodedRel = encodePathSegments(relPath);

  const base = (options?.baseUrl ?? '').trim().replace(/\/+$/, '');
  return base ? `${base}${encodedRel}` : encodedRel;
}

/**
 * Canonical decoded pathname for case/encoding-insensitive comparison (inventory/dedupe).
 */
export function canonicalizeAudioPath(rawUrl: string): string {
  const clean = rawUrl.trim().replace(/\\/g, '/');
  if (!clean) return '';
  if (HTTP_SCHEME_RE.test(clean)) return clean;
  return clean
    .split('/')
    .map((seg) => safeDecodeSegment(seg))
    .join('/')
    .replace(/\/{2,}/g, '/');
}
