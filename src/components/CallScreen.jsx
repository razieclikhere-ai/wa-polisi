import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Video,
  Lock,
} from 'lucide-react';
import {
  soundEngine,
  speakPolice,
  stopSpeaking,
  getOpeningLine,
  getPoliceAIReply,
  extractSpokenChildName,
} from '../utils/aiPolice';
import { RealtimeVoiceClient } from '../utils/realtimeVoice';
import Avatar from './Avatar';

const STATE_LABELS = {
  connecting: { text: 'Menghubungkan...', color: '#94A3B8', bg: 'rgba(148,163,184,0.16)' },
  listening: { text: 'Listening', color: '#86EFAC', bg: 'rgba(29,171,97,0.22)' },
  thinking: { text: 'Thinking...', color: '#FDE68A', bg: 'rgba(245,158,11,0.22)' },
  speaking: { text: 'Speaking', color: '#93C5FD', bg: 'rgba(59,130,246,0.22)' },
  interrupted: { text: 'Interrupted', color: '#FCA5A5', bg: 'rgba(239,68,68,0.22)' },
  reconnecting: { text: 'Reconnecting...', color: '#FDE68A', bg: 'rgba(245,158,11,0.22)' },
};

export default function CallScreen({
  contact,
  callType = 'voice',
  isIncoming = false,
  settings,
  onEndCall,
}) {
  const [status, setStatus] = useState(isIncoming ? 'incoming' : 'calling'); // incoming | calling | connected
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [voiceState, setVoiceState] = useState('connecting'); // connecting | listening | thinking | speaking | interrupted | reconnecting

  const rtClientRef = useRef(null);
  const mutedRef = useRef(false);
  const statusRef = useRef(status);
  const isEndedRef = useRef(false);
  const listenTimerRef = useRef(null);
  const historyRef = useRef([]);
  const turnIndexRef = useRef(0);
  const rememberedNameRef = useRef('');

  const clearVoiceCallbacks = () => {
    clearTimeout(listenTimerRef.current);
    listenTimerRef.current = null;
    if (typeof window !== 'undefined') {
      window.__onPoliceSpeechStart = null;
      window.__onPoliceSpeechEnd = null;
      window.__onUserSpeechStart = null;
      window.__onUserSpeechEnd = null;
      window.__onUserSpeechResult = null;
      window.__onUserPartialSpeech = null;
      window.__onVoiceStatus = null;
    }
  };

  // Activate native call screen wake lock + proximity sensor as soon as CallScreen mounts
  useEffect(() => {
    isEndedRef.current = false;
    if (window.AndroidVoice?.startCallSession) {
      try { window.AndroidVoice.startCallSession(); } catch {}
    }
    return () => {
      isEndedRef.current = true;
      statusRef.current = 'ended';
      clearVoiceCallbacks();
      soundEngine.stop();
      rtClientRef.current?.disconnect();
      rtClientRef.current = null;
      stopSpeaking();
      if (window.AndroidVoice?.endCallSession) {
        try { window.AndroidVoice.endCallSession(); } catch {}
      }
    };
  }, []);

  useEffect(() => {
    const wasMuted = mutedRef.current;
    mutedRef.current = muted;
    rtClientRef.current?.setMuted(muted);
    if (muted && window.AndroidVoice?.stopListening) {
      clearTimeout(listenTimerRef.current);
      try { window.AndroidVoice.stopListening(); } catch {}
    } else if (wasMuted && !muted && !isEndedRef.current && statusRef.current === 'connected' && !rtClientRef.current) {
      listenTimerRef.current = setTimeout(() => {
        if (!isEndedRef.current) startNativeListen();
      }, 250);
    }
  }, [muted]);

  useEffect(() => {
    rtClientRef.current?.setSpeaker(speaker);
  }, [speaker]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Ringtone / dial tone
  useEffect(() => {
    if (status === 'incoming') {
      soundEngine.startRingtone();
    } else if (status === 'calling') {
      soundEngine.startDialTone();
      const t = setTimeout(() => {
        soundEngine.stop();
        setStatus('connected');
      }, 2200);
      return () => clearTimeout(t);
    } else {
      soundEngine.stop();
    }
    return () => soundEngine.stop();
  }, [status]);

  // Connected: start WebRTC Realtime Speech-to-Speech if serverUrl configured, else fallback to Native Android Voice
  useEffect(() => {
    if (status !== 'connected') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);

    const serverUrl = (settings?.realtimeServerUrl || '').trim();

    if (serverUrl) {
      const client = new RealtimeVoiceClient({
        serverUrl,
        sessionPayload: {
          officerId: contact.id,
          officerName: contact.name,
          officerRole: contact.role,
          gender: contact.gender,
        },
        onStateChange: (st) => setVoiceState(st),
        onConnected: () => setVoiceState('listening'),
        onError: () => startNativeFallback(),
      });
      rtClientRef.current = client;
      client.connect().catch(() => startNativeFallback());
    } else {
      startNativeFallback();
    }

    return () => {
      clearInterval(timer);
      clearTimeout(listenTimerRef.current);
      rtClientRef.current?.disconnect();
      rtClientRef.current = null;
      stopSpeaking();
      if (window.AndroidVoice?.stopListening) {
        try { window.AndroidVoice.stopListening(); } catch {}
      }
    };
  }, [status]);

  const startNativeFallback = () => {
    if (isEndedRef.current) return;
    const opening = getOpeningLine(contact, settings);
    historyRef.current = [{ from: 'police', text: opening }];
    setVoiceState('speaking');
    speakPolice(
      opening,
      contact,
      () => { if (!isEndedRef.current) setVoiceState('speaking'); },
      () => {
        if (isEndedRef.current || statusRef.current !== 'connected') return;
        setVoiceState('listening');
        if (!mutedRef.current) {
          clearTimeout(listenTimerRef.current);
          listenTimerRef.current = setTimeout(() => {
            if (!isEndedRef.current && statusRef.current === 'connected') startNativeListen();
          }, 300);
        }
      }
    );
  };

  const startNativeListen = () => {
    if (isEndedRef.current || mutedRef.current || statusRef.current !== 'connected') return;
    if (window.AndroidVoice?.startListening) {
      window.__onUserSpeechStart = () => { if (!isEndedRef.current) setVoiceState('listening'); };
      window.__onUserSpeechEnd = () => {};
      window.__onUserSpeechResult = async (transcript) => {
        if (isEndedRef.current || statusRef.current !== 'connected' || !transcript || !transcript.trim()) return;
        const spokenName = extractSpokenChildName(transcript.trim());
        if (spokenName) rememberedNameRef.current = spokenName;

        setVoiceState('thinking');
        const nextTurn = turnIndexRef.current + 1;
        turnIndexRef.current = nextTurn;
        const reply = await getPoliceAIReply({
          userMessage: transcript.trim(),
          contact,
          settings,
          history: historyRef.current,
          turnIndex: nextTurn,
          rememberedName: rememberedNameRef.current,
        });
        if (isEndedRef.current || statusRef.current !== 'connected') return;
        historyRef.current = [
          ...historyRef.current,
          { from: 'user', text: transcript.trim() },
          { from: 'police', text: reply },
        ];
        speakPolice(
          reply,
          contact,
          () => { if (!isEndedRef.current) setVoiceState('speaking'); },
          () => {
            if (isEndedRef.current || statusRef.current !== 'connected') return;
            setVoiceState('listening');
            if (!mutedRef.current) {
              clearTimeout(listenTimerRef.current);
              listenTimerRef.current = setTimeout(() => {
                if (!isEndedRef.current && statusRef.current === 'connected') startNativeListen();
              }, 300);
            }
          }
        );
      };
      try {
        window.AndroidVoice.startListening();
      } catch {}
    }
  };

  const handleBargeIn = () => {
    if (isEndedRef.current) return;
    if (rtClientRef.current) {
      rtClientRef.current.sendEvent({ type: 'response.cancel' });
      setVoiceState('interrupted');
    } else {
      stopSpeaking();
      setVoiceState('interrupted');
      clearTimeout(listenTimerRef.current);
      listenTimerRef.current = setTimeout(() => {
        if (!isEndedRef.current && statusRef.current === 'connected') startNativeListen();
      }, 200);
    }
  };

  const handleHangup = () => {
    isEndedRef.current = true;
    statusRef.current = 'ended';
    clearVoiceCallbacks();
    soundEngine.stop();
    rtClientRef.current?.disconnect();
    rtClientRef.current = null;
    stopSpeaking();
    if (window.AndroidVoice?.endCallSession) {
      try { window.AndroidVoice.endCallSession(); } catch {}
    } else if (window.AndroidVoice?.stopListening) {
      try { window.AndroidVoice.stopListening(); } catch {}
    }
    onEndCall();
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const badge = STATE_LABELS[voiceState] || STATE_LABELS.listening;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'linear-gradient(180deg, #0B141A 0%, #102521 55%, #0B141A 100%)',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: 'max(env(safe-area-inset-top, 0px), 24px)',
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 28px)',
        paddingLeft: 20,
        paddingRight: 20,
      }}
    >
      {/* Minimalist WhatsApp Top Header */}
      <div style={{ textAlign: 'center', paddingTop: 10 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 12,
            color: '#8696A0',
            marginBottom: 14,
          }}
        >
          <Lock size={12} />
          <span>Terenkripsi secara end-to-end</span>
        </div>

        <h2 style={{ fontSize: 24, fontWeight: 500, marginBottom: 4, letterSpacing: '-0.2px' }}>
          {contact.name}
        </h2>
        <div style={{ fontSize: 15, color: '#94A3B8', marginBottom: 12 }}>
          {status === 'incoming'
            ? callType === 'video'
              ? 'Panggilan video WhatsApp'
              : 'Panggilan suara WhatsApp'
            : status === 'calling'
            ? 'Memanggil...'
            : formatTime(seconds)}
        </div>

        {/* Minimal Realtime State Pill (Listening / Thinking / Speaking / Interrupted) */}
        {status === 'connected' && (
          <div
            onClick={handleBargeIn}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              background: badge.bg,
              color: badge.color,
              fontSize: 12.5,
              fontWeight: 600,
              padding: '5px 14px',
              borderRadius: 999,
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: badge.color,
              }}
            />
            <span>{badge.text}</span>
          </div>
        )}
      </div>

      {/* Center Realistic Avatar (Clean WhatsApp Look) */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Avatar
          src={contact.avatarImg}
          fallback={contact.avatarIcon}
          bg={contact.avatarBg}
          size={152}
          border="2px solid rgba(255,255,255,0.16)"
          style={{
            animation:
              status !== 'connected' || voiceState === 'speaking'
                ? 'pulse-ring 1.8s infinite'
                : 'none',
          }}
        />
      </div>

      {/* Bottom Authentic WhatsApp Controls */}
      {status === 'incoming' ? (
        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', paddingBottom: 16 }}>
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={handleHangup}
              className="animate-pulse-red"
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: 'none',
                background: '#EF4444',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                marginBottom: 8,
              }}
            >
              <PhoneOff size={26} />
            </button>
            <div style={{ fontSize: 13, color: '#CBD5E1' }}>Tolak</div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <button
              onClick={() => {
                soundEngine.stop();
                setStatus('connected');
              }}
              className="animate-pulse-ring"
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                border: 'none',
                background: '#1DAB61',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                marginBottom: 8,
              }}
            >
              {callType === 'video' ? <Video size={26} /> : <Phone size={26} />}
            </button>
            <div style={{ fontSize: 13, color: '#CBD5E1' }}>Terima</div>
          </div>
        </div>
      ) : (
        <div
          style={{
            background: '#1F2C34',
            borderRadius: 28,
            padding: '14px 16px',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center',
          }}
        >
          <button
            onClick={() => {
              const next = !speaker;
              setSpeaker(next);
              if (!next) stopSpeaking();
            }}
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              border: 'none',
              background: speaker ? 'rgba(255,255,255,0.2)' : 'transparent',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {speaker ? <Volume2 size={22} /> : <VolumeX size={22} />}
          </button>

          <button
            onClick={handleBargeIn}
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              border: 'none',
              background: voiceState === 'listening' ? 'rgba(29,171,97,0.35)' : 'transparent',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Sela / Bicara"
          >
            <Video size={22} opacity={callType === 'video' ? 1 : 0.45} />
          </button>

          <button
            onClick={() => setMuted(!muted)}
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              border: 'none',
              background: muted ? '#FFFFFF' : 'transparent',
              color: muted ? '#111B21' : '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {muted ? <MicOff size={22} /> : <Mic size={22} />}
          </button>

          <button
            onClick={handleHangup}
            style={{
              width: 54,
              height: 54,
              borderRadius: '50%',
              border: 'none',
              background: '#EF4444',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <PhoneOff size={24} />
          </button>
        </div>
      )}
    </div>
  );
}
