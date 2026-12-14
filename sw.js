// ============================================================================
// sw.js — Movie Recap Tool Service Worker
// Caches App Shell safely while bypassing AI APIs, POST uploads & Range media
// ============================================================================

const CACHE_VERSION = 'movie-recap-v1.0.0';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './redesign.css',
  './recap-studio.js'
];

// External AI / TTS / Worker hosts that must NEVER be cached or intercepted
const BYPASS_HOSTS = [
  'api.groq.com',
  'api.assemblyai.com',
  'api.gladia.io',
  'generativelanguage.googleapis.com',
  'workers.dev',
  'huggingface.co'
];

// ---------------- Install: Pre-cache Core Shell ----------------
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Cache each file safely so an optional missing file won't break SW install
    await Promise.allSettled(
      APP_SHELL_FILES.map(async url => {
        try {
          const req = new Request(url, { cache: 'reload' });
          const res = await fetch(req);
          if (res && res.ok) await cache.put(url, res);
        } catch { /* ignore unavailable file during install */ }
      })
    );
    await self.skipWaiting();
  })());
});

// ---------------- Activate: Clean Old Caches ----------------
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(k => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

// ---------------- Message Support ----------------
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ---------------- Fetch Strategy ----------------
self.addEventListener('fetch', event => {
  const req = event.request;

  // Only handle GET requests over http/https (skip POST uploads, blob:, chrome-extension:)
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Always bypass AI transcription/translation/TTS APIs
  if (BYPASS_HOSTS.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) {
    return;
  }

  // 1. Navigation / HTML pages: Network-First (fresh updates when online, cached fallback offline)
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok && url.origin === self.location.origin) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        const cached = await caches.match(req) || await caches.match('./index.html');
        return cached || new Response('Offline — Movie Recap Tool unavailable', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // 2. App Assets, Fonts & Icons: Stale-While-Revalidate (instant load + background refresh)
  const isAsset =
    url.origin === self.location.origin ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('cdnjs.cloudflare.com');

  if (isAsset) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      const networkFetch = fetch(req).then(async res => {
        if (res && res.ok && res.type !== 'opaque') {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(req, res.clone());
        }
        return res;
      }).catch(() => null);

      return cached || (await networkFetch) || new Response('', { status: 504 });
    })());
  }
});