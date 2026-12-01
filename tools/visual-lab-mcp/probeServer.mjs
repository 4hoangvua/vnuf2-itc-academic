// ====================================================================
// VISUAL LAB REAL NETWORK PROBE SERVER (PURE NODE.JS ESM, ZERO DEPS)
// Đo thật 5 pha: DNS -> TCP -> TLS -> TTFB -> Download cho mọi tên miền
// Chạy: npm run lab:probe (mặc định http://127.0.0.1:3001)
// ====================================================================

import http from 'node:http';
import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';

const PORT = Number(process.env.LAB_PROBE_PORT) || 3001;
const TIMEOUT_MS = 10000;

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, statusCode, payload) {
  setCors(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function measureTarget(rawUrl) {
  let parsed;
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    parsed = new URL(normalized);
  } catch (_) {
    return { ok: false, error: 'URL không hợp lệ' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ hỗ trợ giao thức http:// hoặc https://' };
  }

  const isHttps = parsed.protocol === 'https:';
  const port = Number(parsed.port) || (isHttps ? 443 : 80);
  const hostname = parsed.hostname;
  const reqPath = `${parsed.pathname || '/'}${parsed.search || ''}`;

  const tStart = performance.now();
  const dnsRes = await dns.lookup(hostname);
  const tDns = performance.now();

  const tcpSocket = await new Promise((resolve, reject) => {
    const sock = net.connect({ host: dnsRes.address, port });
    sock.setTimeout(TIMEOUT_MS);
    sock.once('connect', () => resolve(sock));
    sock.once('timeout', () => {
      sock.destroy();
      reject(new Error('TCP connect timeout'));
    });
    sock.once('error', reject);
  });
  const tTcp = performance.now();

  let activeSocket = tcpSocket;
  let tTls = tTcp;

  if (isHttps) {
    activeSocket = await new Promise((resolve, reject) => {
      const tlsSock = tls.connect({
        socket: tcpSocket,
        servername: hostname,
        rejectUnauthorized: false
      });
      tlsSock.setTimeout(TIMEOUT_MS);
      tlsSock.once('secureConnect', () => resolve(tlsSock));
      tlsSock.once('timeout', () => {
        tlsSock.destroy();
        reject(new Error('TLS handshake timeout'));
      });
      tlsSock.once('error', reject);
    });
    tTls = performance.now();
  }

  const httpRes = await new Promise((resolve, reject) => {
    let tFirstByte = 0;
    let totalBytes = 0;
    let headerText = '';
    let headerParsed = false;
    let statusCode = 0;

    const tReq = performance.now();
    activeSocket.on('data', (chunk) => {
      if (!tFirstByte) tFirstByte = performance.now();
      totalBytes += chunk.length;
      if (!headerParsed) {
        headerText += chunk.toString('latin1');
        const idx = headerText.indexOf('\r\n\r\n');
        if (idx !== -1) {
          headerParsed = true;
          const firstLine = headerText.slice(0, headerText.indexOf('\r\n'));
          const m = /HTTP\/\d\.\d\s+(\d{3})/.exec(firstLine);
          statusCode = m ? Number(m[1]) : 200;
        }
      }
    });

    activeSocket.once('end', () => {
      const tEnd = performance.now();
      const first = tFirstByte || tEnd;
      resolve({
        status: statusCode || 200,
        bytes: totalBytes,
        ttfb_ms: Math.max(1, Math.round(first - tReq)),
        download_ms: Math.max(0, Math.round(tEnd - first)),
        tEnd
      });
    });

    activeSocket.once('timeout', () => {
      activeSocket.destroy();
      reject(new Error('HTTP response timeout'));
    });
    activeSocket.once('error', reject);

    const reqLines = [
      `GET ${reqPath} HTTP/1.1`,
      `Host: ${parsed.host}`,
      'User-Agent: VNUF2-VisualLab-Probe/1.0',
      'Accept: text/html,application/json,*/*',
      'Connection: close',
      '',
      ''
    ].join('\r\n');

    activeSocket.write(reqLines);
  });

  const dnsMs = Math.max(1, Math.round(tDns - tStart));
  const tcpMs = Math.max(1, Math.round(tTcp - tDns));
  const tlsMs = isHttps ? Math.max(1, Math.round(tTls - tTcp)) : 0;
  const totalMs = Math.max(1, Math.round(httpRes.tEnd - tStart));

  return {
    ok: true,
    url: parsed.href,
    hostname,
    ip: dnsRes.address,
    protocol: isHttps ? 'https' : 'http',
    status: httpRes.status,
    bytes: httpRes.bytes,
    timings: {
      dns_ms: dnsMs,
      tcp_ms: tcpMs,
      tls_ms: tlsMs,
      ttfb_ms: httpRes.ttfb_ms,
      download_ms: httpRes.download_ms,
      total_ms: totalMs
    }
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    setCors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (reqUrl.pathname === '/health') {
    sendJson(res, 200, { ok: true, service: 'vnuf2-lab-probe', port: PORT });
    return;
  }

  if (reqUrl.pathname !== '/probe') {
    sendJson(res, 404, { ok: false, error: 'Endpoint không tồn tại. Dùng /probe?url=...' });
    return;
  }

  const target = reqUrl.searchParams.get('url') || '';
  if (!target.trim()) {
    sendJson(res, 400, { ok: false, error: 'Thiếu tham số ?url=' });
    return;
  }

  try {
    const result = await measureTarget(target.trim());
    sendJson(res, result.ok ? 200 : 400, result);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[vnuf2-lab-probe] Đang lắng nghe tại http://127.0.0.1:${PORT}/probe?url=https://vnuf2.edu.vn`);
});
