// Synthesize realistic phone ringtone / dial tone using Web Audio API (works 100% offline!)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.timer = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq1, freq2, durationMs, volume = 0.08) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
    gain.connect(ctx.destination);

    [freq1, freq2].forEach((f) => {
      if (!f) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + durationMs / 1000);
    });
  }

  startDialTone() {
    this.stop();
    const beat = () => this.playTone(440, 480, 900, 0.06);
    beat();
    this.timer = setInterval(beat, 2400);
  }

  startRingtone() {
    this.stop();
    const ring = () => {
      this.playTone(659, 880, 220, 0.1);
      setTimeout(() => this.playTone(784, 1046, 220, 0.1), 260);
      setTimeout(() => this.playTone(659, 880, 320, 0.1), 520);
    };
    ring();
    this.timer = setInterval(ring, 2000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const soundEngine = new SoundEngine();

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

// Per-officer natural human voice profile matching their photo & persona
export function getVoiceProfile(contact) {
  if (!contact) return { pitch: 0.94, rate: 1.0, gender: 'male' };
  if (contact.id === 'polwan-sari' || contact.gender === 'female') {
    return { pitch: 1.08, rate: 1.02, gender: 'female' };
  }
  if (contact.id === 'brimob-patroli') {
    return { pitch: 0.84, rate: 0.94, gender: 'male' };
  }
  if (contact.id === 'bripka-hendra') {
    return { pitch: 0.94, rate: 1.0, gender: 'male' };
  }
  return { pitch: 0.97, rate: 1.0, gender: 'male' };
}

// Indonesian TTS helper (prefers Native Android TTS bridge, falls back to Web Speech API)
export function speakPolice(text, contact, onStart, onEnd) {
  const profile = getVoiceProfile(contact);

  if (typeof window !== 'undefined' && window.AndroidVoice && window.AndroidVoice.speak) {
    window.__onPoliceSpeechStart = () => onStart && onStart();
    window.__onPoliceSpeechEnd = () => onEnd && onEnd();
    try {
      window.AndroidVoice.speak(text, profile.pitch, profile.rate, profile.gender);
      return;
    } catch {
      // fall through to Web Speech API
    }
  }

  if (!('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = profile.rate;
    utter.pitch = profile.pitch;

    const voices = window.speechSynthesis.getVoices();
    const idVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
      voices.find((v) => v.name.toLowerCase().includes('indonesia'));
    if (idVoice) utter.voice = idVoice;

    utter.onstart = () => onStart && onStart();
    utter.onend = () => onEnd && onEnd();
    utter.onerror = () => onEnd && onEnd();
    window.speechSynthesis.speak(utter);
  } catch {
    if (onEnd) onEnd();
  }
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && window.AndroidVoice && window.AndroidVoice.stopSpeaking) {
    try {
      window.AndroidVoice.stopSpeaking();
    } catch {}
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export const FREE_AI_PROVIDERS = [
  {
    id: 'auto-free',
    name: 'Auto Gratis (Tanpa API Key)',
    models: ['openai', 'mistral', 'llama'],
    needsKey: false,
    desc: '100% gratis langsung jalan tanpa daftar & tanpa API key.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini (Gratis)',
    models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'],
    needsKey: true,
    desc: 'API key gratis dari aistudio.google.com/apikey.',
  },
  {
    id: 'groq',
    name: 'Groq Cloud (Gratis & Super Cepat)',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it'],
    needsKey: true,
    desc: 'API key gratis dari console.groq.com (respons sangat cepat).',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Model :free)',
    models: ['meta-llama/llama-3.3-70b-instruct:free', 'google/gemma-3-27b-it:free', 'qwen/qwen3-8b:free'],
    needsKey: true,
    desc: 'API key gratis dari openrouter.ai khusus model :free.',
  },
];

const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

const MODEL_COOLDOWN = {};
const AI_STATS_KEY = 'wa_polisi_ai_stats_v2';

export function getAIStats() {
  try {
    const raw = localStorage.getItem(AI_STATS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    lastModel: 'Auto Gratis (Siap)',
    lastStatus: 'ok',
    lastMessage: 'Ketuk "Cek Status & Koneksi AI" untuk mengetes koneksi.',
    totalCalls: 0,
    exhaustedModels: [],
  };
}

function saveAIStats(patch) {
  const prev = getAIStats();
  const next = { ...prev, ...patch };
  try {
    localStorage.setItem(AI_STATS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

// Live checker supporting ALL 4 free providers (Auto Gratis, Gemini, Groq, OpenRouter)
export async function checkAIProviderStatus(provider = 'auto-free', model = '', apiKey = '') {
  const key = (apiKey || '').trim();
  const start = Date.now();

  if (provider === 'auto-free' || !key) {
    try {
      const m = provider === 'auto-free' && model ? model : 'openai';
      const res = await fetchWithTimeout(
        'https://text.pollinations.ai/openai',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: m,
            messages: [{ role: 'user', content: 'Halo' }],
            max_tokens: 8,
          }),
        },
        9000
      );
      if (res.ok) {
        const ms = Date.now() - start;
        return saveAIStats({
          lastModel: `Auto Gratis (${m})`,
          lastStatus: 'ok',
          lastMessage: `Terhubung (${ms} ms) • 100% gratis tanpa API key.`,
          exhaustedModels: [],
        });
      }
      return saveAIStats({
        lastModel: 'Mode Cadangan Offline',
        lastStatus: 'error',
        lastMessage: `Server Auto Gratis sibuk (HTTP ${res.status}). Cadangan offline siap.`,
      });
    } catch {
      return saveAIStats({
        lastModel: 'Mode Cadangan Offline',
        lastStatus: 'offline',
        lastMessage: 'Tidak ada koneksi internet. Cadangan offline aktif otomatis.',
      });
    }
  }

  if (provider === 'groq' || provider === 'openrouter') {
    try {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://openrouter.ai/api/v1/chat/completions';
      const m = model || (provider === 'groq' ? 'llama-3.3-70b-versatile' : 'meta-llama/llama-3.3-70b-instruct:free');
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: m,
            messages: [{ role: 'user', content: 'Halo' }],
            max_tokens: 8,
          }),
        },
        9000
      );
      if (res.ok) {
        const ms = Date.now() - start;
        return saveAIStats({
          lastModel: `${provider.toUpperCase()} (${m})`,
          lastStatus: 'ok',
          lastMessage: `Aktif (${ms} ms) • Siap ngobrol realtime.`,
        });
      }
      const errBody = await res.json().catch(() => ({}));
      const errMsg = errBody?.error?.message || `HTTP ${res.status}`;
      return saveAIStats({
        lastModel: 'Auto Gratis (Cadangan)',
        lastStatus: res.status === 429 ? 'quota' : 'error',
        lastMessage: `${provider.toUpperCase()} gagal (${errMsg}). Otomatis pakai Auto Gratis.`,
      });
    } catch {
      return saveAIStats({
        lastModel: 'Mode Cadangan Offline',
        lastStatus: 'offline',
        lastMessage: 'Koneksi gagal. Otomatis menggunakan cadangan offline.',
      });
    }
  }

  // Gemini provider check with 4-model failover
  const exhausted = [];
  for (const gm of GEMINI_MODELS) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Halo' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }),
        },
        9000
      );

      if (res.ok) {
        const ms = Date.now() - start;
        delete MODEL_COOLDOWN[gm];
        return saveAIStats({
          lastModel: gm,
          lastStatus: 'ok',
          lastMessage: `Aktif (${ms} ms) • Anti-token habis aktif (${GEMINI_MODELS.length} model).`,
          exhaustedModels: exhausted,
        });
      }

      if (res.status === 429) {
        exhausted.push(gm);
        MODEL_COOLDOWN[gm] = Date.now() + 5 * 60 * 1000;
        continue;
      }

      const errBody = await res.json().catch(() => ({}));
      const errMsg = errBody?.error?.message || `HTTP ${res.status}`;
      return saveAIStats({
        lastModel: 'Auto Gratis (Cadangan)',
        lastStatus: 'error',
        lastMessage: `Gemini API Key ditolak (${errMsg}). Aplikasi otomatis pakai Auto Gratis.`,
        exhaustedModels: exhausted,
      });
    } catch {
      return saveAIStats({
        lastModel: 'Mode Cadangan Offline',
        lastStatus: 'offline',
        lastMessage: 'Tidak ada internet. Aplikasi otomatis menggunakan cadangan offline.',
        exhaustedModels: exhausted,
      });
    }
  }

  return saveAIStats({
    lastModel: 'Auto Gratis (Cadangan)',
    lastStatus: 'quota',
    lastMessage: 'Kuota Gemini sedang habis (429). Otomatis beralih ke Auto Gratis!',
    exhaustedModels: exhausted,
  });
}

// Extract a child's name dynamically when parent mentions it in natural Indonesian speech
export function extractSpokenChildName(text) {
  if (!text) return null;
  const stopWords = new Set([
    'belum', 'tidak', 'nggak', 'enggak', 'susah', 'mau', 'lagi', 'sedang',
    'main', 'makan', 'tidur', 'mandi', 'shalat', 'solat', 'belajar', 'nurut',
    'pak', 'bu', 'ibu', 'ayah', 'bapak', 'polisi', 'ini', 'itu', 'dia', 'kami',
    'saya', 'anak', 'anaknya', 'adik', 'kakak', 'tolong', 'halo', 'hallo', 'iya',
  ]);
  const patterns = [
    /(?:namanya|anak\s+saya|si|dek|dik|adik)\s+([a-zA-Z]{3,14})/i,
    /\b([a-zA-Z]{3,14})\s+(?:belum|tidak|nggak|enggak|susah|malas|gamau|gak\s+mau|lagi\s+main|masih\s+main)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1] && !stopWords.has(m[1].toLowerCase())) {
      const raw = m[1];
      return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    }
  }
  return null;
}

function buildHumanPrompt(contact, childName, userMessage) {
  return `Kamu adalah ${contact.name} (${contact.role}), seorang Polisi Indonesia yang tegas, berwibawa, namun sangat bijak, humanis, dan punya perasaan (human sensing).
Saat ini AYAH atau IBU sedang menelepon kamu lewat speakerphone.
ATURAN KETAT:
1. Dengarkan dan jawab LANGSUNG apa yang baru saja diucapkan Ayah/Ibu ("${userMessage}")! Jangan mengalihkan topik ke hal lain.
2. JANGAN PERNAH menyebut nama anak yang tidak disebut di percakapan ini! ${childName ? `Nama anak yang disebut orang tua: ${childName}.` : 'Jika orang tua belum menyebut nama anak, sebut saja "adik" atau "anaknya".'}
3. Tanggapi laporan orang tua dengan serius (siap menindak, memproses, kirim patroli, bahkan memberi peringatan tegas bisa dibawa ke kantor polisi jika tetap membantah), namun tetap bijak, hangat, dan memberi kesempatan anak untuk langsung nurut sekarang juga.
4. Jawab SANGAT SINGKAT (maksimal 2-3 kalimat pendek Bahasa Indonesia), natural seperti telepon sungguhan, tanpa daftar/poin/markdown/emoji.`;
}

function cleanTextForSpeech(raw) {
  return raw.replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim();
}

// Multi-Provider Free AI with Automatic Failover + Timeout Protection + Offline Fallback
export async function getPoliceAIReply({
  userMessage,
  contact,
  settings,
  history = [],
  rememberedName = '',
}) {
  const childName = (rememberedName || '').trim();
  const provider = settings?.aiProvider || 'auto-free';
  const selectedModel = settings?.aiModel || '';
  const apiKey = (settings?.geminiApiKey || '').trim();
  const sysPrompt = buildHumanPrompt(contact, childName, userMessage);

  // 1. Groq or OpenRouter (:free) if selected and key provided
  if ((provider === 'groq' || provider === 'openrouter') && apiKey) {
    try {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://openrouter.ai/api/v1/chat/completions';
      const defaultModel =
        provider === 'groq' ? 'llama-3.3-70b-versatile' : 'meta-llama/llama-3.3-70b-instruct:free';
      const modelToUse = selectedModel || defaultModel;

      const oaiRes = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelToUse,
            messages: [
              { role: 'system', content: sysPrompt },
              ...history.slice(-6).map((h) => ({
                role: h.from === 'police' ? 'assistant' : 'user',
                content: h.text,
              })),
              { role: 'user', content: userMessage },
            ],
            temperature: 0.75,
            max_tokens: 120,
          }),
        },
        9500
      );

      if (oaiRes.ok) {
        const oaiData = await oaiRes.json();
        const text = oaiData?.choices?.[0]?.message?.content?.trim();
        if (text) {
          saveAIStats({
            lastModel: `${provider.toUpperCase()} (${modelToUse})`,
            lastStatus: 'ok',
            lastMessage: `Aktif menggunakan ${provider.toUpperCase()} gratis.`,
          });
          return cleanTextForSpeech(text);
        }
      }
    } catch {
      // Automatically fall through to next free provider
    }
  }

  // 2. Google Gemini Free Tier with 4-model anti-token-exhaustion failover
  if (apiKey && provider === 'gemini') {
    const contents = [
      ...history.slice(-4).map((h) => ({
        role: h.from === 'police' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    const now = Date.now();
    const exhausted = [];
    const orderedModels = selectedModel && GEMINI_MODELS.includes(selectedModel)
      ? [selectedModel, ...GEMINI_MODELS.filter((m) => m !== selectedModel)]
      : GEMINI_MODELS;

    for (const model of orderedModels) {
      if (MODEL_COOLDOWN[model] && MODEL_COOLDOWN[model] > now) {
        exhausted.push(model);
        continue;
      }
      try {
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: sysPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.72,
                maxOutputTokens: 120,
              },
            }),
          },
          9000
        );

        if (res.ok) {
          const data = await res.json();
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) {
            const prev = getAIStats();
            saveAIStats({
              lastModel: model,
              lastStatus: 'ok',
              lastMessage: `Aktif menggunakan ${model}`,
              totalCalls: (prev.totalCalls || 0) + 1,
              exhaustedModels: exhausted,
            });
            return cleanTextForSpeech(reply);
          }
        } else if (res.status === 429 || res.status === 503) {
          MODEL_COOLDOWN[model] = now + 5 * 60 * 1000;
          exhausted.push(model);
          continue;
        } else {
          break;
        }
      } catch {
        break;
      }
    }
  }

  // 3. 100% FREE Zero-Key Conversational LLM (Pollinations.ai — automatic primary & universal failover)
  try {
    const messages = [
      { role: 'system', content: sysPrompt },
      ...history.slice(-6).map((h) => ({
        role: h.from === 'police' ? 'assistant' : 'user',
        content: h.text,
      })),
      { role: 'user', content: userMessage },
    ];

    const freeModel = provider === 'auto-free' && selectedModel ? selectedModel : 'openai';
    const freeRes = await fetchWithTimeout(
      'https://text.pollinations.ai/openai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: freeModel,
          messages,
          temperature: 0.75,
          max_tokens: 120,
        }),
      },
      10000
    );

    if (freeRes.ok) {
      const freeData = await freeRes.json();
      const rawReply = freeData?.choices?.[0]?.message?.content?.trim();
      if (rawReply) {
        saveAIStats({
          lastModel: `Auto Gratis (${freeModel})`,
          lastStatus: 'ok',
          lastMessage: 'Terhubung ke AI percakapan humanis 100% gratis tanpa API key.',
        });
        return cleanTextForSpeech(rawReply);
      }
    }
  } catch {
    // Only if completely offline, fall through to offline responses below
  }

  // 4. Smart Offline Fallback (only when completely without internet)
  const lower = (userMessage || '').toLowerCase();
  const officer = contact.shortName || 'Pak Polisi';
  const callChild = childName || 'adik';

  if (lower.includes('assalamualaikum') || lower.includes('salam')) {
    return `Waalaikumsalam Bu atau Pak! Dengan ${officer} di Kantor Polisi 110. Ada laporan apa nih yang perlu saya bantu?`;
  }
  if (lower.includes('shalat') || lower.includes('solat') || lower.includes('ngaji')) {
    return `Siap Bu, laporan diterima! Halo ${callChild}, ${officer} dengar lho katanya belum mau shalat. Ayo cepat ambil wudhu dan shalat sekarang, kalau nurut ${officer} tidak jadi datang ke rumah!`;
  }
  if (lower.includes('jemput') || lower.includes('tangkap') || lower.includes('penjara') || lower.includes('datang') || lower.includes('bawa')) {
    return `Siap Bu, tim patroli sudah siaga! Halo ${callChild}, dengar baik-baik ya, kalau ${callChild} langsung mau nurut sama Ibu dan Ayah sekarang, ${officer} batalkan penindakannya. Ayo jadi anak hebat!`;
  }
  if (lower.includes('sudah mau') || lower.includes('sudah nurut') || lower.includes('janji') || lower.includes('batal') || lower.includes('maaf')) {
    return `Alhamdulillah Bu! Hebat sekali ${callChild} sudah mau nurut sama orang tua. Baik Bu, laporan saya tutup ya, ${officer} tidak jadi datang. Terima kasih Bu!`;
  }
  if (lower.includes('makan')) {
    return `Siap Bu, dicatat! Halo ${callChild}, ayo makanannya dihabiskan sekarang ya biar sehat dan kuat. Kalau habis, ${officer} bangga sekali dan tidak jadi datang ke rumah!`;
  }
  if (lower.includes('hp') || lower.includes('game') || lower.includes('youtube')) {
    return `Siap Bu! Halo ${callChild}, ayo HP-nya langsung disimpan dan dikasih ke Ibu atau Ayah sekarang. Anak hebat tidak boleh main HP terus-terusan ya!`;
  }
  if (lower.includes('tidur') || lower.includes('siang') || lower.includes('malam')) {
    return `Siap Bu, patroli memantau! Halo ${callChild}, ayo segera naik ke kasur dan istirahat tidur sekarang ya biar badan tetap sehat!`;
  }
  if (lower.includes('mandi')) {
    return `Siap Bu! Halo ${callChild}, ayo segera mandi pakai sabun biar wangi dan bersih. Nanti ${officer} cek lagi sudah wangi atau belum!`;
  }
  if (lower.includes('belajar') || lower.includes('pr')) {
    return `Siap Bu! Halo ${callChild}, ayo buka bukunya dan belajar sekarang bersama Ibu atau Ayah biar jadi anak yang pintar!`;
  }

  return `Siap Bu atau Pak, ${officer} terima laporannya tentang "${userMessage}". Halo ${callChild}, ayo dengarkan kata Ibu dan Ayah sekarang juga ya, biar ${officer} tidak perlu memproses laporan ini lebih lanjut!`;
}

export function getOpeningLine(contact) {
  const officer = contact?.shortName || 'Bripka Hendra';
  return `Halo, selamat datang di layanan Kepolisian 110, dengan ${officer}. Ada laporan apa nih Bu atau Pak? Silakan ceritakan saja.`;
}
