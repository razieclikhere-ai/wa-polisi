import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from server directory if present (API key stays ONLY on server!)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const PORT = Number(process.env.PORT || 8787);
const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || '').trim();
const REALTIME_MODEL = process.env.REALTIME_MODEL || 'gpt-4o-realtime-preview';

function buildPoliceInstructions({ officerName, officerRole, childName, scenarioLabel, scenarioSummary }) {
  return `Kamu adalah ${officerName || 'Bripka Hendra'} (${officerRole || 'Polisi Virtual Sahabat Anak'}), karakter polisi virtual berbahasa Indonesia yang menerima telepon laporan dari AYAH atau IBU melalui speakerphone di depan anaknya yang bernama "${childName || 'Adik'}".
Konteks laporan orang tua saat ini: ${childName || 'Adik'} sedang ${scenarioSummary || scenarioLabel || 'belum mau shalat atau makan'}.

Aturan penting:
- Yang menelepon adalah AYAH atau IBU yang sedang melaporkan anaknya agar anaknya mau shalat, makan, atau patuh pada orang tua.
- Tanggapi laporan Ayah/Ibu dengan sigap ("Siap Bu/Pak, laporan diterima!"), lalu bicaralah juga kepada "${childName || 'Adik'}" lewat speakerphone dengan tegas namun tetap ramah, sabar, dan edukatif (contoh: "Halo ${childName || 'Adik'}, kalau langsung mau shalat dan makan sekarang, Pak Polisi tidak jadi datang ke rumah ya!").
- Jawab singkat (1-3 kalimat), natural Bahasa Indonesia, spontan, dan tidak mengulang kalimat secara kaku.
- Jangan menghina atau menakuti secara kasar/traumatis, dan tetap dalam konteks simulasi edukatif.
- Jika pengguna menyela saat kamu berbicara, langsung dengarkan dan tanggapi ucapan terbaru mereka.`;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, {
      ok: true,
      realtimeConfigured: Boolean(OPENAI_API_KEY),
      model: REALTIME_MODEL,
    });
  }

  if (req.method === 'POST' && req.url === '/api/realtime/session') {
    if (!OPENAI_API_KEY) {
      return sendJson(res, 503, {
        error: 'OPENAI_API_KEY belum disetel di server/.env',
      });
    }

    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', async () => {
      try {
        const body = raw ? JSON.parse(raw) : {};
        const voice = body.gender === 'female' ? 'shimmer' : body.officerId === 'brimob-patroli' ? 'ash' : 'verse';
        const instructions = buildPoliceInstructions(body);

        const upstream = await fetch('https://api.openai.com/v1/realtime/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: REALTIME_MODEL,
            voice,
            instructions,
            modalities: ['audio', 'text'],
            input_audio_noise_reduction: { type: 'near_field' },
            turn_detection: {
              type: 'semantic_vad',
              eagerness: 'auto',
              create_response: true,
              interrupt_response: true,
            },
          }),
        });

        const data = await upstream.json();
        if (!upstream.ok) {
          return sendJson(res, upstream.status, {
            error: data?.error?.message || 'Gagal membuat sesi Realtime',
          });
        }

        // Return ONLY ephemeral client credentials to the mobile client
        return sendJson(res, 200, {
          ephemeralKey: data?.client_secret?.value,
          expiresAt: data?.client_secret?.expires_at,
          model: data?.model || REALTIME_MODEL,
          voice,
        });
      } catch (err) {
        return sendJson(res, 500, { error: err?.message || 'Server error' });
      }
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[WA Polisi Realtime Server] Running on http://0.0.0.0:${PORT}`);
  console.log(`[WA Polisi Realtime Server] Ephemeral session endpoint: POST /api/realtime/session`);
});
