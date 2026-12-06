import http from 'node:http';
import net from 'node:net';

const PORT = Number(process.env.BREVO_MOCK_PORT || 4025);
const MAILPIT_HOST = process.env.MAILPIT_SMTP_HOST || '127.0.0.1';
const MAILPIT_PORT = Number(process.env.MAILPIT_SMTP_PORT || 1025);

const capturedEmails = [];

/**
 * Best-effort relay of Brevo API payload to local Mailpit SMTP sink.
 * Never throws so tests work even when Mailpit is offline.
 */
function relayToMailpit(payload) {
  return new Promise((resolve) => {
    const fromEmail = payload?.sender?.email || 'noreply@voicebox.local';
    const toList = Array.isArray(payload?.to) ? payload.to.map((r) => r.email).filter(Boolean) : [];
    if (toList.length === 0) {
      resolve(false);
      return;
    }

    const socket = net.createConnection({ host: MAILPIT_HOST, port: MAILPIT_PORT });
    socket.setTimeout(1500);

    const commands = [
      'EHLO localhost',
      `MAIL FROM:<${fromEmail}>`,
      ...toList.map((rcpt) => `RCPT TO:<${rcpt}>`),
      'DATA',
      [
        `From: "${payload?.sender?.name || 'VoiceBox'}" <${fromEmail}>`,
        `To: ${toList.join(', ')}`,
        `Subject: ${payload?.subject || '(no subject)'}`,
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=utf-8',
        '',
        payload?.htmlContent || payload?.textContent || '',
        '.',
      ].join('\r\n'),
      'QUIT',
    ];

    let step = 0;
    let settled = false;
    const finish = (ok) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(ok);
      }
    };

    socket.on('data', () => {
      if (step < commands.length) {
        socket.write(`${commands[step]}\r\n`);
        step += 1;
      } else {
        finish(true);
      }
    });
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
    socket.on('close', () => finish(true));
  });
}

function sendJson(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(json),
  });
  res.end(json);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(res, 200, { status: 'ok', service: 'brevo-mock', count: capturedEmails.length });
  }

  if (req.method === 'GET' && url.pathname === '/emails') {
    return sendJson(res, 200, { emails: capturedEmails });
  }

  if (req.method === 'DELETE' && url.pathname === '/emails') {
    capturedEmails.length = 0;
    return sendJson(res, 200, { cleared: true });
  }

  if (req.method === 'POST' && url.pathname === '/v3/smtp/email') {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        req.destroy();
      }
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(raw || '{}');
        const messageId = `<local-brevo-${Date.now()}-${capturedEmails.length + 1}@voicebox.local>`;
        const record = {
          messageId,
          receivedAt: new Date().toISOString(),
          payload,
          relayedToMailpit: await relayToMailpit(payload),
        };
        capturedEmails.push(record);
        console.log(`[brevo-mock] Captured email ${messageId} subject="${payload.subject || ''}"`);
        sendJson(res, 201, { messageId });
      } catch (err) {
        sendJson(res, 400, { code: 'invalid_parameter', message: err.message });
      }
    });
    return;
  }

  sendJson(res, 404, { message: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[brevo-mock] Listening on http://127.0.0.1:${PORT}/v3 (Mailpit relay ${MAILPIT_HOST}:${MAILPIT_PORT})`);
});
