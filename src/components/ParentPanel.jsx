import React, { useState } from 'react';
import {
  ArrowLeft,
  PhoneIncoming,
  Sparkles,
  ChevronRight,
  Check,
  Clock,
  ShieldCheck,
  Key,
  Phone,
  Video,
  Info,
  Code2,
  Globe,
} from 'lucide-react';
import { POLICE_CONTACTS } from '../data/policeData';
import { getAIStats, checkAIProviderStatus, FREE_AI_PROVIDERS } from '../utils/aiPolice';
import Avatar from './Avatar';

export default function ParentPanel({
  settings,
  onSaveSettings,
  onTriggerIncomingCall,
  onClose,
}) {
  const [aiProvider, setAiProvider] = useState(settings.aiProvider || 'auto-free');
  const [aiModel, setAiModel] = useState(settings.aiModel || 'openai');
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey || '');
  const [callerId, setCallerId] = useState(POLICE_CONTACTS[0].id);
  const [callType, setCallType] = useState('voice');
  const [delaySec, setDelaySec] = useState(0);
  const [section, setSection] = useState('main'); // main | panggilan | ai
  const [savedToast, setSavedToast] = useState('');
  const [aiStats, setAiStats] = useState(() => getAIStats());
  const [checkingAI, setCheckingAI] = useState(false);

  const notify = (msg) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 1800);
  };

  const handleSaveKey = () => {
    onSaveSettings({ ...settings, aiProvider, aiModel, geminiApiKey });
    notify('Pengaturan AI Gratis tersimpan');
  };

  const handleCheckAI = async () => {
    setCheckingAI(true);
    const result = await checkAIProviderStatus(aiProvider, aiModel, geminiApiKey);
    setAiStats(result);
    setCheckingAI(false);
  };

  const handleScheduleCall = () => {
    const contact = POLICE_CONTACTS.find((c) => c.id === callerId) || POLICE_CONTACTS[0];
    onTriggerIncomingCall(contact, callType, delaySec);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: '#F4F6F8',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Safe-area protected Header */}
      <div
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 10px)',
          background: '#FFFFFF',
          borderBottom: '1px solid #E9EDEF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px' }}>
          <button
            onClick={() => (section === 'main' ? onClose() : setSection('main'))}
            style={{
              background: '#F4F6F8',
              border: 'none',
              borderRadius: '50%',
              width: 36,
              height: 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#111B21',
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#111B21', lineHeight: 1.2 }}>
              {section === 'main'
                ? 'Setelan'
                : section === 'panggilan'
                ? 'Panggilan Masuk Polisi'
                : section === 'info'
                ? 'Info Aplikasi'
                : 'AI Polisi & API Key'}
            </div>
            {section === 'main' && (
              <div style={{ fontSize: 12, color: '#667781' }}>WA Polisi • Mode Bebas & Natural</div>
            )}
          </div>
        </div>
      </div>

      {savedToast && (
        <div
          style={{
            background: '#D8FDD2',
            color: '#0A332C',
            fontSize: 13,
            fontWeight: 600,
            padding: '9px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Check size={16} /> {savedToast}
        </div>
      )}

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px 14px 36px' }}>
        {section === 'main' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Menu Card */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 16,
                border: '1px solid #EAEEF2',
                overflow: 'hidden',
              }}
            >
              {[
                {
                  id: 'panggilan',
                  icon: <PhoneIncoming size={20} color="#1DAB61" />,
                  iconBg: '#ECFDF5',
                  title: 'Panggilan Masuk Polisi',
                  sub: 'Jadwalkan telepon suara atau video masuk',
                },
                {
                  id: 'ai',
                  icon: <Sparkles size={20} color="#7C3AED" />,
                  iconBg: '#F5F3FF',
                  title: 'AI Polisi & Gemini API Key',
                  sub: geminiApiKey ? 'Gemini API Key terpasang + AI Gratis aktif' : 'AI Gratis aktif otomatis',
                },
                {
                  id: 'info',
                  icon: <Info size={20} color="#0284C7" />,
                  iconBg: '#E0F2FE',
                  title: 'Info Aplikasi & Developer',
                  sub: 'Versi 1.0.2 • Dikembangkan oleh Fakhrurrazie Wali',
                },
              ].map((item, idx) => (
                <div
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '15px 16px',
                    cursor: 'pointer',
                    borderTop: idx > 0 ? '1px solid #F1F5F9' : 'none',
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: item.iconBg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {item.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15.5, fontWeight: 600, color: '#111B21', marginBottom: 2 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#667781' }}>{item.sub}</div>
                  </div>
                  <ChevronRight size={18} color="#94A3B8" />
                </div>
              ))}
            </div>

            {/* Quick Info */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 16,
                padding: 15,
                border: '1px solid #EAEEF2',
                fontSize: 12.5,
                color: '#64748B',
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: '#111B21' }}>Cara Pakai:</strong> Langsung telepon Pak Polisi / Ibu Polwan dan laporkan apa saja secara bebas. Polisi AI otomatis mengingat nama anak yang Anda sebut selama obrolan berlangsung.
            </div>

            {/* Quick Call CTA */}
            <button
              onClick={handleScheduleCall}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: 14,
                border: 'none',
                background: '#1DAB61',
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 4px 12px rgba(29,171,97,0.28)',
              }}
            >
              <PhoneIncoming size={18} />
              <span>Panggil Polisi Masuk Sekarang</span>
            </button>

            {/* Authentic WhatsApp-style Developer Footer */}
            <div
              onClick={() => setSection('info')}
              style={{ textAlign: 'center', paddingTop: 18, paddingBottom: 8, cursor: 'pointer' }}
            >
              <div style={{ fontSize: 12.5, color: '#8696A0', marginBottom: 2 }}>from</div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 15.5,
                  fontWeight: 700,
                  color: '#1DAB61',
                  letterSpacing: '0.2px',
                }}
              >
                <ShieldCheck size={16} color="#1DAB61" />
                <span>Fakhrurrazie Wali</span>
              </div>
              <div style={{ marginTop: 4, fontSize: 11.5, color: '#94A3B8' }}>
                WA Polisi • Versi 1.0.2 (Release)
              </div>
            </div>
          </div>
        )}

        {/* SUB-SCREEN 3: INFO APLIKASI & DEVELOPER */}
        {section === 'info' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 8 }}>
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 18,
                padding: '28px 20px',
                border: '1px solid #EAEEF2',
                textAlign: 'center',
              }}
            >
              <img
                src="./icon.png"
                alt="WA Polisi"
                style={{ width: 76, height: 76, objectFit: 'contain', margin: '0 auto 12px', display: 'block' }}
              />
              <div style={{ fontSize: 22, fontWeight: 700, color: '#111B21' }}>WA Polisi</div>
              <div style={{ fontSize: 13.5, color: '#667781', marginTop: 3 }}>Versi 1.0.2 (Production Release)</div>
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 16,
                  borderTop: '1px solid #F1F5F9',
                }}
              >
                <div style={{ fontSize: 12, color: '#8696A0', marginBottom: 3 }}>Dikembangkan oleh</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#1DAB61' }}>Fakhrurrazie Wali</div>
              </div>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 16,
                border: '1px solid #EAEEF2',
                overflow: 'hidden',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px' }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: '#ECFDF5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Code2 size={19} color="#1DAB61" />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#667781' }}>Developer</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#111B21' }}>Fakhrurrazie Wali</div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 16px',
                  borderTop: '1px solid #F1F5F9',
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: '#EFF6FF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Globe size={19} color="#2563EB" />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#667781' }}>Website Resmi</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#111B21' }}>
                    razieclikhere-ai.github.io/wa-polisi
                  </div>
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'center', fontSize: 12, color: '#94A3B8', paddingTop: 6 }}>
              &copy; 2026 Fakhrurrazie Wali • Semua Hak Dilindungi
            </div>
          </div>
        )}

        {/* SUB-SCREEN 1: PANGGILAN MASUK POLISI */}
        {section === 'panggilan' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 16, border: '1px solid #EAEEF2' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                Pilih Petugas Polisi
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {POLICE_CONTACTS.filter((c) => !c.isGroup).map((c) => {
                  const active = callerId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setCallerId(c.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: active ? '2px solid #1DAB61' : '1px solid #E9EDEF',
                        background: active ? '#ECFDF5' : '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <Avatar src={c.avatarImg} fallback={c.avatarIcon} size={42} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>{c.role}</div>
                      </div>
                      {active && <Check size={19} color="#1DAB61" />}
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 16, border: '1px solid #EAEEF2' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                Jenis Panggilan
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                {[
                  { id: 'voice', label: 'Telepon Suara', icon: <Phone size={16} /> },
                  { id: 'video', label: 'Telepon Video', icon: <Video size={16} /> },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setCallType(t.id)}
                    style={{
                      padding: '11px',
                      borderRadius: 12,
                      border: callType === t.id ? '2px solid #1DAB61' : '1px solid #E2E8F0',
                      background: callType === t.id ? '#ECFDF5' : '#FFFFFF',
                      color: callType === t.id ? '#0A332C' : '#111B21',
                      fontSize: 13.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 7,
                    }}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                <Clock size={15} /> Waktu Tunda Panggilan Masuk
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {[0, 5, 15, 30].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setDelaySec(sec)}
                    style={{
                      padding: '10px 4px',
                      borderRadius: 10,
                      border: 'none',
                      background: delaySec === sec ? '#1DAB61' : '#F1F5F9',
                      color: delaySec === sec ? '#FFFFFF' : '#111B21',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {sec === 0 ? 'Langsung' : `${sec} dtk`}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleScheduleCall}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: 14,
                border: 'none',
                background: '#1DAB61',
                color: '#FFFFFF',
                fontSize: 15.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 4px 12px rgba(29,171,97,0.28)',
              }}
            >
              <PhoneIncoming size={18} />
              <span>Mulai Panggilan Masuk</span>
            </button>
          </div>
        )}

        {/* SUB-SCREEN 2: AI & GEMINI API KEY */}
        {section === 'ai' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 16, border: '1px solid #EAEEF2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: '#475569' }}>
                  Status Model & Kuota AI
                </span>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: '#ECFDF5',
                    color: '#047857',
                  }}
                >
                  {aiStats.lastStatus === 'ok' ? 'Aktif' : 'Siaga (Gratis)'}
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#111B21', marginBottom: 4 }}>
                {aiStats.lastModel}
              </div>
              <div style={{ fontSize: 12.5, color: '#64748B', lineHeight: 1.45, marginBottom: 12 }}>
                {aiStats.lastMessage}
              </div>
              <button
                onClick={handleCheckAI}
                disabled={checkingAI}
                style={{
                  width: '100%',
                  padding: '11px',
                  borderRadius: 12,
                  border: '1.5px solid #1DAB61',
                  background: '#ECFDF5',
                  color: '#0A332C',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {checkingAI ? 'Sedang mengecek...' : 'Cek Status & Koneksi AI'}
              </button>
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: 16, padding: 16, border: '1px solid #EAEEF2' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 8 }}>
                Pilih Provider AI (Khusus Gratis)
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {FREE_AI_PROVIDERS.map((p) => {
                  const active = aiProvider === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setAiProvider(p.id);
                        setAiModel(p.models[0]);
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: active ? '2px solid #1DAB61' : '1px solid #E2E8F0',
                        background: active ? '#ECFDF5' : '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#111B21' }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{p.desc}</div>
                    </div>
                  );
                })}
              </div>

              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                Model Gratis
              </label>
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 12px',
                  borderRadius: 12,
                  border: '1.5px solid #E2E8F0',
                  fontSize: 13.5,
                  marginBottom: 14,
                  background: '#F8FAFC',
                }}
              >
                {(FREE_AI_PROVIDERS.find((p) => p.id === aiProvider)?.models || ['openai']).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 8 }}>
                <Key size={15} /> API Key (Opsional untuk Gemini / Groq / OpenRouter)
              </label>
              <input
                type="text"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="Kosongkan untuk Auto Gratis tanpa API key"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: '1.5px solid #E2E8F0',
                  fontSize: 13.5,
                  marginBottom: 10,
                  outline: 'none',
                  background: '#F8FAFC',
                }}
              />
              <div style={{ fontSize: 12, color: '#64748B', marginBottom: 14, lineHeight: 1.45 }}>
                Jika kuota provider pilihan habis, aplikasi otomatis beralih ke Auto Gratis tanpa putus.
              </div>
              <button
                onClick={handleSaveKey}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: 12,
                  border: 'none',
                  background: '#1DAB61',
                  color: '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Simpan Pengaturan AI
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
