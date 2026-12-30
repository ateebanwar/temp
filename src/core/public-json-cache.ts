/**
 * Pure, env-aware static JSON loader with safe in-flight & session deduplication.
 *
 * - Production (`NODE_ENV === 'production'`): uses `cache: 'default'` so HTTP
 *   `Cache-Control` headers in `next.config.mjs` (`max-age=60, SWR=600` for `/data/*.json`,
 *   `max-age=300, SWR=86400` for `/data/generated-asset-manifest.json`) work cleanly.
 * - Local dev (`NODE_ENV !== 'production'`): uses `cache: 'no-store'` so JSON edits
 *   reflect immediately on refresh without waiting for cache expiry.
 * - Abort safety: caller `AbortSignal` never cancels the shared underlying `fetch()`.
 *   Instead, only that caller's returned promise rejects with `AbortError`.
 *
 * ZERO `three`, `react`, `window`, `document`, or DOM imports — safe everywhere.
 */

const IS_PROD = process.env.NODE_ENV === 'production';

const jsonCache = new Map<string, Promise<unknown>>();

function normalizeUrl(url: string): string {
  return url.trim();
}

function createAbortError(): Error {
  if (typeof DOMException === 'function') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function withCallerAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

/**
 * Fetches a static public JSON file (e.g. `/data/*.json`) with env-aware browser
 * caching and in-flight/session promise deduplication.
 *
 * Rejects on non-OK HTTP status or network error and evicts failed entries so
 * subsequent callers can retry cleanly.
 */
export function fetchPublicJson<T = unknown>(
  url: string,
  signal?: AbortSignal
): Promise<T> {
  if (typeof fetch !== 'function') {
    return Promise.reject(new Error('fetch is not available in this environment.'));
  }
  const key = normalizeUrl(url);
  let shared = jsonCache.get(key) as Promise<T> | undefined;
  if (!shared) {
    shared = fetch(key, {
      cache: IS_PROD ? 'default' : 'no-store',
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch public JSON (${res.status}): ${key}`);
        }
        return res.json() as Promise<T>;
      })
      .catch((err) => {
        // Never poison the cache on failure so retries can succeed later
        if (jsonCache.get(key) === shared) {
          jsonCache.delete(key);
        }
        throw err;
      });
    jsonCache.set(key, shared);
  }
  return withCallerAbort(shared, signal);
}

/**
 * Clears one cached JSON entry (or all entries when `url` is omitted).
 * Useful for tests or explicit dev cache resets.
 */
export function clearPublicJsonCache(url?: string): void {
  if (url === undefined) {
    jsonCache.clear();
    return;
  }
  jsonCache.delete(normalizeUrl(url));
}
