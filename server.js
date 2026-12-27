import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Serve static assets only from /assets so server files and configs are never exposed.
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// Replace the non-Node PHP contact form endpoint with an in-memory mock handler
// so assets/vendor/php-email-form/validate.js receives the expected "OK" response.
const MAX_FORM_BYTES = 1024 * 1024;
app.post('/forms/contact.php', (req, res) => {
  let bytesReceived = 0;
  let aborted = false;

  req.on('data', (chunk) => {
    bytesReceived += chunk.length;
    if (bytesReceived > MAX_FORM_BYTES) {
      aborted = true;
      res.status(413).type('text/plain').send('Payload too large');
      req.destroy();
    }
  });

  req.on('end', () => {
    if (aborted) return;
    console.info(`[contact] Received form submission (${bytesReceived} bytes) — email sending is mocked in this environment.`);
    res.status(200).type('text/plain').send('OK');
  });

  req.on('error', () => {
    if (!aborted && !res.headersSent) {
      res.status(400).type('text/plain').send('Invalid form submission');
    }
  });
});

// Serve root HTML pages (e.g. /, /about.html, /portfolio.html).
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/:page', (req, res, next) => {
  const requested = path.basename(req.params.page);
  if (requested.startsWith('.') || requested.endsWith('.php')) {
    return res.status(404).send('Not Found');
  }

  const candidate = requested.endsWith('.html') ? requested : `${requested}.html`;
  const filePath = path.join(__dirname, candidate);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    return res.sendFile(filePath);
  }
  return next();
});

app.use((_req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Dimz Space portfolio server running at http://${HOST}:${PORT}`);
});
