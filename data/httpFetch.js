import http from 'node:http';
import https from 'node:https';

function nodeHttpRequest(targetUrl, options = {}, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (err) {
      reject(err);
      return;
    }

    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(
      parsed,
      {
        method: options.method || 'GET',
        headers: options.headers || {},
        timeout: Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 9000,
      },
      (res) => {
        const status = Number(res.statusCode) || 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(location, targetUrl).toString();
          nodeHttpRequest(nextUrl, options, redirectsLeft - 1).then(resolve, reject);
          return;
        }
        const chunks = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const textVal = buf.toString('utf8');
          resolve({
            ok: status >= 200 && status < 300,
            status,
            url: targetUrl,
            text: async () => textVal,
          });
        });
      }
    );

    if (options.signal && typeof options.signal.addEventListener === 'function') {
      if (options.signal.aborted) {
        req.destroy(new Error('Aborted'));
        return;
      }
      options.signal.addEventListener('abort', () => req.destroy(new Error('Aborted')), { once: true });
    }

    req.on('timeout', () => req.destroy(new Error('Request timeout')));
    req.on('error', reject);
    req.end();
  });
}

export async function compatFetch(url, options = {}) {
  if (typeof globalThis.fetch === 'function') {
    return globalThis.fetch(url, options);
  }
  return nodeHttpRequest(url, options);
}
