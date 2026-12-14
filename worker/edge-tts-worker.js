// ============================================================================
// edge-tts-worker.js — Cloudflare Worker for Microsoft Edge Neural TTS
// Supports Sec-MS-GEC v2 Token (BigInt exact Windows ticks), CORS,
// POST { text, voice, rate, pitch }, GET query params & /v1/audio/speech
// ============================================================================

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const DEFAULT_GEC_VERSION = '2-143.0.3650.75';
const WIN_EPOCH_SEC = 11644473600n;
const WS_TIMEOUT_MS = 30000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400'
};

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function escapeXml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xTimestamp() {
  return new Date().toUTCString().replace('GMT', 'GMT+0000 (Coordinated Universal Time)');
}

function uuidHex() {
  return crypto.randomUUID().replace(/-/g, '');
}

// Generate Sec-MS-GEC SHA-256 token using BigInt (avoids IEEE-754 precision loss)
async function generateSecMsGec() {
  const nowSec = BigInt(Math.floor(Date.now() / 1000)) + WIN_EPOCH_SEC;
  const roundedSec = nowSec - (nowSec % 300n);
  const ticks = (roundedSec * 10000000n).toString();
  const input = `${ticks}${TRUSTED_CLIENT_TOKEN}`;
  const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(hashBuf)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function normalizeVoice(v) {
  const raw = String(v || 'my-MM-ThihaNeural').trim();
  return raw.startsWith('edge:') ? raw.slice(5) : raw;
}

function normalizeRate(r) {
  if (typeof r === 'number') {
    const pct = Math.max(-50, Math.min(100, Math.round((r - 1) * 100)));
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }
  const s = String(r || '+0%').trim();
  return /^[+-]?\d+%$/.test(s) ? (s.startsWith('+') || s.startsWith('-') ? s : '+' + s) : '+0%';
}

function normalizePitch(p) {
  const s = String(p || '+0Hz').trim();
  return /^[+-]?\d+Hz$/i.test(s) ? (s.startsWith('+') || s.startsWith('-') ? s : '+' + s) : '+0Hz';
}

function extractLang(voice) {
  const m = String(voice).match(/^([a-z]{2,3}-[A-Z]{2})/);
  return m ? m[1] : 'my-MM';
}

async function synthesizeEdgeTts({ text, voice, rate, pitch, gecVersion }) {
  const secMsGec = await generateSecMsGec();
  const connId = uuidHex();
  const ver = gecVersion || DEFAULT_GEC_VERSION;

  const wsUrl =
    `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` +
    `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${secMsGec}` +
    `&Sec-MS-GEC-Version=${encodeURIComponent(ver)}` +
    `&ConnectionId=${connId}`;

  const upgradeRes = await fetch(wsUrl, {
    headers: {
      Upgrade: 'websocket',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache'
    }
  });

  const ws = upgradeRes.webSocket;
  if (!ws) {
    throw new Error(`Upstream WebSocket rejected (HTTP ${upgradeRes.status})`);
  }

  ws.accept();

  return new Promise((resolve, reject) => {
    const chunks = [];
    let settled = false;
    let queue = Promise.resolve();
    let timer = null;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => fail(new Error('Edge TTS WebSocket timeout')), WS_TIMEOUT_MS);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(1000, 'done'); } catch { /* ignore */ }
      const total = chunks.reduce((n, c) => n + c.byteLength, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { out.set(c, off); off += c.byteLength; }
      resolve(out.buffer);
    };

    const fail = err => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(1011, 'error'); } catch { /* ignore */ }
      reject(err);
    };

    resetTimer();

    ws.addEventListener('message', event => {
      resetTimer();
      queue = queue.then(async () => {
        if (settled) return;
        const data = event.data;

        if (typeof data === 'string') {
          if (data.includes('Path:turn.end')) finish();
          return;
        }

        let buf;
        if (data instanceof ArrayBuffer) buf = new Uint8Array(data);
        else if (ArrayBuffer.isView(data)) buf = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        else if (data && typeof data.arrayBuffer === 'function') buf = new Uint8Array(await data.arrayBuffer());
        else return;

        if (buf.byteLength < 2) return;
        const hdrLen = (buf[0] << 8) | buf[1];
        if (2 + hdrLen > buf.byteLength) return;

        const header = new TextDecoder().decode(buf.subarray(2, 2 + hdrLen));
        if (header.includes('Path:audio')) {
          const payload = buf.subarray(2 + hdrLen);
          if (payload.byteLength > 0) chunks.push(payload);
        } else if (header.includes('Path:turn.end')) {
          finish();
        }
      }).catch(fail);
    });

    ws.addEventListener('error', () => fail(new Error('Edge TTS WebSocket connection error')));
    ws.addEventListener('close', () => {
      queue.then(() => {
        if (!settled) {
          if (chunks.length) finish();
          else fail(new Error('Edge TTS WebSocket closed before audio arrived'));
        }
      });
    });

    // 1. Speech config message
    const cfgMsg =
      `X-Timestamp:${xTimestamp()}\r\n` +
      `Content-Type:application/json; charset=utf-8\r\n` +
      `Path:speech.config\r\n\r\n` +
      JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' },
              outputFormat: 'audio-24khz-48kbitrate-mono-mp3'
            }
          }
        }
      });
    ws.send(cfgMsg);

    // 2. SSML synthesis message
    const reqId = uuidHex();
    const lang = extractLang(voice);
    const ssml =
      `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'>` +
      `<voice name='${escapeXml(voice)}'>` +
      `<prosody pitch='${escapeXml(pitch)}' rate='${escapeXml(rate)}'>` +
      `${escapeXml(text)}` +
      `</prosody></voice></speak>`;

    const ssmlMsg =
      `X-RequestId:${reqId}\r\n` +
      `Content-Type:application/ssml+xml\r\n` +
      `X-Timestamp:${xTimestamp()}\r\n` +
      `Path:ssml\r\n\r\n` +
      ssml;
    ws.send(ssmlMsg);
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    // Health check & default Burmese voices info
    if (request.method === 'GET' && url.pathname === '/voices') {
      return jsonRes({
        voices: [
          { id: 'my-MM-ThihaNeural', name: 'Thiha (Male)', lang: 'my-MM' },
          { id: 'my-MM-NilarNeural', name: 'Nilar (Female)', lang: 'my-MM' }
        ]
      });
    }

    try {
      let text = '';
      let voice = 'my-MM-ThihaNeural';
      let rate = '+0%';
      let pitch = '+0Hz';

      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        text = String(body.text || body.input || '').trim();
        voice = normalizeVoice(body.voice);
        rate = normalizeRate(body.rate ?? body.speed);
        pitch = normalizePitch(body.pitch);
      } else if (request.method === 'GET') {
        text = String(url.searchParams.get('text') || url.searchParams.get('input') || '').trim();
        if (!text) {
          return jsonRes({ ok: true, service: 'Movie Recap Edge TTS Worker', endpoints: ['POST /', 'POST /v1/audio/speech', 'GET /voices'] });
        }
        voice = normalizeVoice(url.searchParams.get('voice'));
        rate = normalizeRate(url.searchParams.get('rate') || url.searchParams.get('speed'));
        pitch = normalizePitch(url.searchParams.get('pitch'));
      } else {
        return jsonRes({ error: 'Method not allowed' }, 405);
      }

      if (!text) return jsonRes({ error: 'Missing text' }, 400);

      const audioBuf = await synthesizeEdgeTts({
        text,
        voice,
        rate,
        pitch,
        gecVersion: env?.SEC_MS_GEC_VERSION
      });

      return new Response(audioBuf, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'no-store'
        }
      });
    } catch (err) {
      return jsonRes({ error: err?.message || 'Edge TTS failed' }, 502);
    }
  }
};