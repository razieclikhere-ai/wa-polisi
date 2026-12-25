import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Video,
  Phone,
  MoreVertical,
  Smile,
  Paperclip,
  Camera,
  Send,
  Mic,
  CheckCheck,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { getPoliceAIReply, extractSpokenChildName } from '../utils/aiPolice';
import Avatar from './Avatar';

export default function ChatRoom({
  contact,
  settings,
  onBack,
  onStartCall,
  onAddMessage,
}) {
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const rememberedNameRef = useRef('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [contact.messages, typing]);

  const nowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const handleSend = async (customText) => {
    const text = (customText ?? input).trim();
    if (!text) return;
    setInput('');

    const userMsg = {
      id: `u-${Date.now()}`,
      from: 'user',
      text,
      time: nowTime(),
    };
    onAddMessage(contact.id, userMsg);

    const spokenName = extractSpokenChildName(text);
    if (spokenName) rememberedNameRef.current = spokenName;

    setTyping(true);
    const replyText = await getPoliceAIReply({
      userMessage: text,
      contact,
      settings,
      history: contact.messages,
      rememberedName: rememberedNameRef.current,
    });

    setTimeout(() => {
      setTyping(false);
      onAddMessage(contact.id, {
        id: `p-${Date.now()}`,
        from: 'police',
        senderName: contact.isGroup ? 'Bripka Hendra' : undefined,
        text: replyText,
        time: nowTime(),
      });
    }, 850);
  };

  const quickPrompts = [
    'Pak Polisi, anak saya belum mau shalat',
    'Anak saya susah makan Pak',
    'Anak saya tidak mau belajar',
    'Sudah mau nurut Pak!',
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          paddingTop: 'max(env(safe-area-inset-top, 0px), 10px)',
          paddingBottom: 10,
          paddingLeft: 8,
          paddingRight: 8,
          background: '#FFFFFF',
          borderBottom: '1px solid #E9EDEF',
          gap: 8,
        }}
      >
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', padding: 6, cursor: 'pointer', color: '#111B21' }}
        >
          <ArrowLeft size={22} />
        </button>

        <Avatar
          src={contact.avatarImg}
          fallback={contact.avatarIcon}
          bg={contact.avatarBg}
          size={38}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span
              style={{
                fontWeight: 600,
                fontSize: 15,
                color: '#111B21',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {contact.name}
            </span>
            <ShieldCheck size={15} color="#1DAB61" style={{ flexShrink: 0 }} />
          </div>
          <div style={{ fontSize: 12, color: typing ? '#1DAB61' : '#667781' }}>
            {typing ? 'mengetik...' : contact.online ? 'online' : contact.phone}
          </div>
        </div>

        <button
          onClick={() => onStartCall(contact, 'video')}
          style={{ background: 'none', border: 'none', padding: 8, cursor: 'pointer', color: '#111B21' }}
          title="Panggilan Video AI Polisi"
        >
          <Video size={21} />
        </button>
        <button
          onClick={() => onStartCall(contact, 'voice')}
          style={{ background: 'none', border: 'none', padding: 8, cursor: 'pointer', color: '#111B21' }}
          title="Panggilan Suara AI Polisi"
        >
          <Phone size={20} />
        </button>
        <button
          style={{ background: 'none', border: 'none', padding: 6, cursor: 'pointer', color: '#111B21' }}
        >
          <MoreVertical size={20} />
        </button>
      </div>

      {/* Messages Area */}
      <div
        className="chat-wallpaper"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 12px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div
          style={{
            alignSelf: 'center',
            background: '#FFF7E0',
            color: '#5C4B21',
            fontSize: 11.5,
            padding: '5px 12px',
            borderRadius: 8,
            textAlign: 'center',
            marginBottom: 6,
            boxShadow: '0 1px 1px rgba(0,0,0,0.06)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Lock size={11} />
          <span>Pesan terenkripsi secara end-to-end dengan {contact.shortName}.</span>
        </div>

        {contact.messages.map((m) => {
          const isUser = m.from === 'user';
          return (
            <div
              key={m.id}
              style={{
                alignSelf: isUser ? 'flex-end' : 'flex-start',
                maxWidth: '82%',
                background: isUser ? '#D9FDD3' : '#FFFFFF',
                padding: '7px 10px 6px',
                borderRadius: isUser ? '12px 2px 12px 12px' : '2px 12px 12px 12px',
                boxShadow: '0 1px 1px rgba(0,0,0,0.08)',
              }}
            >
              {m.senderName && !isUser && (
                <div style={{ fontSize: 12, fontWeight: 600, color: '#1DAB61', marginBottom: 2 }}>
                  {m.senderName}
                </div>
              )}
              <div style={{ fontSize: 14.5, lineHeight: 1.38, color: '#111B21', whiteSpace: 'pre-wrap' }}>
                {m.text}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: 3,
                  marginTop: 2,
                  fontSize: 10.5,
                  color: '#667781',
                }}
              >
                <span>{m.time}</span>
                {isUser && <CheckCheck size={14} color="#53BDEB" />}
              </div>
            </div>
          );
        })}

        {typing && (
          <div
            style={{
              alignSelf: 'flex-start',
              background: '#FFFFFF',
              padding: '8px 14px',
              borderRadius: '2px 12px 12px 12px',
              fontSize: 13,
              color: '#667781',
              boxShadow: '0 1px 1px rgba(0,0,0,0.08)',
            }}
          >
            Pak Polisi sedang mengetik...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts for Parents */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          padding: '6px 10px',
          background: '#EFEAE2',
        }}
      >
        {quickPrompts.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSend(qp)}
            style={{
              flexShrink: 0,
              background: '#FFFFFF',
              border: '1px solid #D1D7DB',
              borderRadius: 999,
              padding: '5px 11px',
              fontSize: 12,
              color: '#111B21',
              cursor: 'pointer',
            }}
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 8px 10px',
          background: '#EFEAE2',
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '6px 12px',
            gap: 8,
            boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
          }}
        >
          <Smile size={21} color="#667781" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ketik pesan ke Pak Polisi..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: 15,
              background: 'transparent',
              color: '#111B21',
            }}
          />
          <Paperclip size={20} color="#667781" />
          {!input && <Camera size={20} color="#667781" />}
        </div>

        <button
          onClick={() => (input.trim() ? handleSend() : onStartCall(contact, 'voice'))}
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: 'none',
            background: '#1DAB61',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: '0 2px 5px rgba(0,0,0,0.18)',
          }}
        >
          {input.trim() ? <Send size={19} /> : <Mic size={20} />}
        </button>
      </div>
    </div>
  );
}
