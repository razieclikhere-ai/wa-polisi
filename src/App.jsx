import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  MoreVertical,
  Search,
  Archive,
  Pin,
  MessageSquareText,
  CircleDot,
  Users,
  Phone,
  Video,
  Calendar,
  Grid3X3,
  Heart,
  Plus,
  Pencil,
  ArrowDownLeft,
  ArrowUpRight,
  PhoneCall,
  X,
  Delete,
  Sparkles,
  ShieldCheck,
  User,
  Info,
} from 'lucide-react';
import {
  POLICE_CONTACTS,
  INITIAL_CALL_LOGS,
  POLICE_STATUSES,
  POLICE_CHANNELS,
} from './data/policeData';
import ChatRoom from './components/ChatRoom';
import CallScreen from './components/CallScreen';
import ParentPanel from './components/ParentPanel';
import Avatar from './components/Avatar';

const STORAGE_KEY = 'wa_polisi_settings_v2';

const DEFAULT_GEMINI_KEY = '';

export default function App() {
  const [activeTab, setActiveTab] = useState('chat'); // chat | pembaruan | komunitas | panggilan
  const [contacts, setContacts] = useState(POLICE_CONTACTS);
  const [callLogs, setCallLogs] = useState(INITIAL_CALL_LOGS);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState('Semua');
  const [openChatId, setOpenChatId] = useState(null);
  const [activeCall, setActiveCall] = useState(null); // { contact, callType, isIncoming }
  const [showParentPanel, setShowParentPanel] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);
  const [dialNumber, setDialNumber] = useState('110');
  const [viewingStatus, setViewingStatus] = useState(null);
  const [previewContact, setPreviewContact] = useState(null);
  const [scheduledToast, setScheduledToast] = useState('');
  const [showSplash, setShowSplash] = useState(true);
  const [splashFade, setSplashFade] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setSplashFade(true), 1200);
    const t2 = setTimeout(() => setShowSplash(false), 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          geminiApiKey: parsed.geminiApiKey || DEFAULT_GEMINI_KEY,
        };
      }
    } catch {}
    return {
      geminiApiKey: DEFAULT_GEMINI_KEY,
    };
  });

  const tapCountRef = useRef(0);
  const tapTimerRef = useRef(null);

  const handleLogoTap = () => {
    tapCountRef.current += 1;
    clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      setShowParentPanel(true);
    } else {
      tapTimerRef.current = setTimeout(() => {
        tapCountRef.current = 0;
      }, 1200);
    }
  };

  const handleSaveSettings = (next) => {
    setSettings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const startCall = (contact, callType = 'voice', isIncoming = false) => {
    setActiveCall({ contact, callType, isIncoming });
    const d = new Date();
    const timeStr = `Hari ini ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
    setCallLogs((prev) => [
      {
        id: `c-${Date.now()}`,
        contactId: contact.id,
        type: callType,
        direction: isIncoming ? 'incoming' : 'outgoing',
        time: timeStr,
        missed: false,
      },
      ...prev,
    ]);
  };

  const triggerIncomingCall = (contact, callType, delaySec) => {
    if (delaySec <= 0) {
      startCall(contact, callType, true);
    } else {
      setScheduledToast(`Telepon dari ${contact.shortName} masuk dalam ${delaySec} detik...`);
      setTimeout(() => {
        setScheduledToast('');
        startCall(contact, callType, true);
      }, delaySec * 1000);
    }
  };

  const handleAddMessage = (contactId, msg) => {
    setContacts((prev) =>
      prev.map((c) =>
        c.id === contactId
          ? {
              ...c,
              messages: [...c.messages, msg],
              lastMsg: msg.text,
              lastTime: msg.time,
              unread: 0,
            }
          : c
      )
    );
  };

  const openChat = (contactId) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === contactId ? { ...c, unread: 0 } : c))
    );
    setOpenChatId(contactId);
  };

  const totalUnread = contacts.reduce((sum, c) => sum + (c.unread || 0), 0);

  const filteredContacts = contacts.filter((c) => {
    const matchSearch =
      !searchQuery ||
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMsg.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchSearch) return false;
    if (chatFilter === 'Belum dibaca') return c.unread > 0;
    if (chatFilter === 'Favorit') return c.favorite;
    if (chatFilter === 'Grup') return c.isGroup;
    return true;
  });

  const activeChatContact = contacts.find((c) => c.id === openChatId);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        maxWidth: 500,
        margin: '0 auto',
        background: '#FFFFFF',
        position: 'relative',
      }}
    >
      {/* WhatsApp-style Launch Splash Screen ("from Fakhrurrazie Wali") */}
      {showSplash && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            background: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 'max(env(safe-area-inset-top, 0px), 48px)',
            paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 44px)',
            opacity: splashFade ? 0 : 1,
            transition: 'opacity 0.35s ease',
            pointerEvents: splashFade ? 'none' : 'auto',
          }}
        >
          <div />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <img
              src="./icon.png"
              alt="WA Polisi"
              style={{ width: 88, height: 88, objectFit: 'contain' }}
            />
            <div style={{ fontSize: 22, fontWeight: 700, color: '#111B21', letterSpacing: '-0.3px' }}>
              WA Polisi
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: '#8696A0', marginBottom: 3 }}>from</div>
            <div
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: '#1DAB61',
                letterSpacing: '0.3px',
              }}
            >
              Fakhrurrazie Wali
            </div>
          </div>
        </div>
      )}

      {/* Scheduled Call Toast */}
      {scheduledToast && (
        <div
          style={{
            position: 'fixed',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 80,
            background: '#111B21',
            color: '#FFFFFF',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 12.5,
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
          }}
        >
          ⏱️ {scheduledToast}
        </div>
      )}

      {/* Active Call Overlay */}
      {activeCall && (
        <CallScreen
          contact={activeCall.contact}
          callType={activeCall.callType}
          isIncoming={activeCall.isIncoming}
          settings={settings}
          onEndCall={() => setActiveCall(null)}
        />
      )}

      {/* WhatsApp Profile Photo Quick Popup */}
      {previewContact && (
        <div
          onClick={() => setPreviewContact(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 92,
            background: 'rgba(0,0,0,0.48)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 272,
              background: '#FFFFFF',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(0,0,0,0.28)',
            }}
          >
            {/* Photo with top name overlay */}
            <div style={{ position: 'relative', width: 272, height: 272, background: previewContact.avatarBg }}>
              <img
                src={previewContact.avatarImg}
                alt={previewContact.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  padding: '9px 12px',
                  background: 'rgba(0,0,0,0.36)',
                  color: '#FFFFFF',
                  fontSize: 16.5,
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {previewContact.name}
              </div>
            </div>

            {/* Bottom 4 WhatsApp Green Action Icons */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                height: 48,
                background: '#FFFFFF',
                alignItems: 'center',
              }}
            >
              <button
                onClick={() => {
                  const id = previewContact.id;
                  setPreviewContact(null);
                  openChat(id);
                }}
                style={{ background: 'none', border: 'none', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#1DAB61' }}
              >
                <MessageSquareText size={22} />
              </button>
              <button
                onClick={() => {
                  const c = previewContact;
                  setPreviewContact(null);
                  startCall(c, 'voice', false);
                }}
                style={{ background: 'none', border: 'none', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#1DAB61' }}
              >
                <Phone size={21} />
              </button>
              <button
                onClick={() => {
                  const c = previewContact;
                  setPreviewContact(null);
                  startCall(c, 'video', false);
                }}
                style={{ background: 'none', border: 'none', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#1DAB61' }}
              >
                <Video size={22} />
              </button>
              <button
                onClick={() => {
                  setPreviewContact(null);
                  setShowParentPanel(true);
                }}
                style={{ background: 'none', border: 'none', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#1DAB61' }}
              >
                <Info size={22} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Viewer Overlay */}
      {viewingStatus && (
        <div
          onClick={() => setViewingStatus(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: viewingStatus.bg,
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '28px 20px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar src={viewingStatus.avatarImg} fallback={viewingStatus.avatarIcon} size={42} border="2px solid #FFFFFF" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{viewingStatus.name}</div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>{viewingStatus.time}</div>
            </div>
          </div>
          <div style={{ textAlign: 'center', fontSize: 22, fontWeight: 600, lineHeight: 1.45, padding: '0 10px' }}>
            {viewingStatus.caption}
          </div>
          <div style={{ textAlign: 'center', fontSize: 12, opacity: 0.7 }}>Ketuk layar untuk menutup</div>
        </div>
      )}

      {/* Hidden Parent Panel */}
      {showParentPanel && (
        <ParentPanel
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onTriggerIncomingCall={triggerIncomingCall}
          onClose={() => setShowParentPanel(false)}
        />
      )}

      {/* Dial Keypad Modal */}
      {showKeypad && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 85,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 480,
              background: '#FFFFFF',
              borderRadius: '22px 22px 0 0',
              padding: '16px 22px 28px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#667781' }}>Panggil Nomor Polisi</span>
              <button onClick={() => setShowKeypad(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <div
              style={{
                textAlign: 'center',
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: 2,
                padding: '10px 0 18px',
                color: '#111B21',
                minHeight: 54,
              }}
            >
              {dialNumber || '110'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 18 }}>
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                <button
                  key={k}
                  onClick={() => setDialNumber((n) => (n + k).slice(0, 15))}
                  style={{
                    height: 54,
                    borderRadius: 14,
                    border: 'none',
                    background: '#F6F5F3',
                    fontSize: 22,
                    fontWeight: 600,
                    color: '#111B21',
                    cursor: 'pointer',
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24 }}>
              <button
                onClick={() => {
                  setShowKeypad(false);
                  startCall(contacts[0], 'voice', false);
                }}
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: '50%',
                  border: 'none',
                  background: '#1DAB61',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <Phone size={26} />
              </button>
              <button
                onClick={() => setDialNumber((n) => n.slice(0, -1))}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#667781',
                  cursor: 'pointer',
                  padding: 10,
                }}
              >
                <Delete size={24} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* If Chat Room is Open */}
      {activeChatContact ? (
        <ChatRoom
          contact={activeChatContact}
          settings={settings}
          onBack={() => setOpenChatId(null)}
          onStartCall={(c, type) => startCall(c, type, false)}
          onAddMessage={handleAddMessage}
        />
      ) : (
        <>
          {/* MAIN TAB CONTENT */}
          <div style={{ flex: 1, overflowY: 'auto', position: 'relative' }}>
            {/* ================= TAB 1: CHAT ================= */}
            {activeTab === 'chat' && (
              <div>
                {/* Header */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 16px 10px',
                    position: 'relative',
                  }}
                >
                  <div
                    onClick={handleLogoTap}
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: '#1DAB61',
                      letterSpacing: '-0.5px',
                      cursor: 'pointer',
                    }}
                    title="Ketuk 5x untuk Panel Orang Tua"
                  >
                    WhatsApp
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <Camera size={22} color="#111B21" />
                    <button
                      onClick={() => setShowMenu((s) => !s)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#111B21' }}
                    >
                      <MoreVertical size={22} />
                    </button>
                  </div>

                  {/* Dropdown Menu (WhatsApp style) */}
                  {showMenu && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 48,
                        right: 12,
                        zIndex: 50,
                        background: '#FFFFFF',
                        borderRadius: 12,
                        boxShadow: '0 4px 20px rgba(0,0,0,0.16)',
                        padding: '6px 0',
                        minWidth: 195,
                        border: '1px solid #E9EDEF',
                      }}
                    >
                      <button
                        onClick={() => {
                          setShowMenu(false);
                          openChat('grup-patroli');
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 18px',
                          background: 'none',
                          border: 'none',
                          fontSize: 15,
                          color: '#111B21',
                          cursor: 'pointer',
                        }}
                      >
                        Grup baru
                      </button>
                      <button
                        onClick={() => {
                          setShowMenu(false);
                          startCall(contacts[0], 'voice', true);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 18px',
                          background: 'none',
                          border: 'none',
                          fontSize: 15,
                          color: '#111B21',
                          cursor: 'pointer',
                        }}
                      >
                        Panggilan masuk
                      </button>
                      <button
                        onClick={() => {
                          setShowMenu(false);
                          setShowParentPanel(true);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 18px',
                          background: 'none',
                          border: 'none',
                          fontSize: 15,
                          color: '#111B21',
                          cursor: 'pointer',
                          fontWeight: 500,
                        }}
                      >
                        Setelan
                      </button>
                    </div>
                  )}
                </div>

                {/* Search Pill */}
                <div style={{ padding: '0 14px 10px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      background: '#F6F5F3',
                      borderRadius: 999,
                      padding: '10px 16px',
                    }}
                  >
                    <Search size={18} color="#667781" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tanya Meta AI atau cari"
                      style={{
                        flex: 1,
                        border: 'none',
                        outline: 'none',
                        background: 'transparent',
                        fontSize: 15,
                        color: '#111B21',
                      }}
                    />
                  </div>
                </div>

                {/* Filter Chips */}
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    padding: '2px 14px 12px',
                    overflowX: 'auto',
                  }}
                >
                  {[
                    { key: 'Semua', label: 'Semua' },
                    { key: 'Belum dibaca', label: `Belum dibaca ${totalUnread > 0 ? totalUnread : ''}` },
                    { key: 'Favorit', label: 'Favorit' },
                    { key: 'Grup', label: 'Grup 1' },
                  ].map((chip) => {
                    const active = chatFilter === chip.key;
                    return (
                      <button
                        key={chip.key}
                        onClick={() => setChatFilter(chip.key)}
                        style={{
                          flexShrink: 0,
                          padding: '6px 14px',
                          borderRadius: 999,
                          border: active ? '1px solid #B7F4B0' : '1px solid #E5E7EB',
                          background: active ? '#D8FDD2' : '#FFFFFF',
                          color: active ? '#0A332C' : '#54656F',
                          fontSize: 13.5,
                          fontWeight: active ? 600 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                {/* Diarsipkan Row */}
                <div
                  onClick={() => setShowParentPanel(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 18px',
                    gap: 18,
                    cursor: 'pointer',
                  }}
                >
                  <Archive size={20} color="#54656F" />
                  <span style={{ flex: 1, fontSize: 15.5, fontWeight: 600, color: '#111B21' }}>Diarsipkan</span>
                  <span style={{ fontSize: 12.5, color: '#1DAB61', fontWeight: 600 }}>1</span>
                </div>

                {/* Chat List */}
                <div style={{ paddingBottom: 88 }}>
                  {filteredContacts.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => openChat(c.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '11px 16px',
                        gap: 14,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewContact(c);
                        }}
                      >
                        <Avatar
                          src={c.avatarImg}
                          fallback={c.avatarIcon}
                          bg={c.avatarBg}
                          size={50}
                          border={c.online ? '2px solid #1DAB61' : 'none'}
                        />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                            <span
                              style={{
                                fontSize: 16,
                                fontWeight: 600,
                                color: '#111B21',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {c.name}
                            </span>
                            <ShieldCheck size={14} color="#1DAB61" style={{ flexShrink: 0 }} />
                          </div>
                          <span
                            style={{
                              fontSize: 12,
                              color: c.unread > 0 ? '#1DAB61' : '#667781',
                              fontWeight: c.unread > 0 ? 600 : 400,
                              flexShrink: 0,
                              marginLeft: 8,
                            }}
                          >
                            {c.lastTime}
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span
                            style={{
                              fontSize: 14,
                              color: '#667781',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              paddingRight: 8,
                            }}
                          >
                            {c.lastMsg}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                            {c.pinned && <Pin size={14} color="#8696A0" style={{ transform: 'rotate(45deg)' }} />}
                            {c.unread > 0 && (
                              <span
                                style={{
                                  minWidth: 20,
                                  height: 20,
                                  borderRadius: 999,
                                  background: '#1DAB61',
                                  color: '#FFFFFF',
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '0 6px',
                                }}
                              >
                                {c.unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Floating Buttons (Meta AI + New Chat) */}
                <button
                  onClick={() => openChat(contacts[0].id)}
                  style={{
                    position: 'fixed',
                    right: 20,
                    bottom: 162,
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    border: '1px solid #E9EDEF',
                    background: '#FFFFFF',
                    boxShadow: '0 3px 10px rgba(0,0,0,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  title="Tanya AI Polisi"
                >
                  <Sparkles size={22} color="#6366F1" />
                </button>
                <button
                  onClick={() => startCall(contacts[0], 'voice', false)}
                  style={{
                    position: 'fixed',
                    right: 16,
                    bottom: 96,
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    border: 'none',
                    background: '#1DAB61',
                    color: '#FFFFFF',
                    boxShadow: '0 4px 12px rgba(29,171,97,0.38)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  title="Telepon Pak Polisi"
                >
                  <MessageSquareText size={24} />
                </button>
              </div>
            )}

            {/* ================= TAB 2: PEMBARUAN ================= */}
            {activeTab === 'pembaruan' && (
              <div style={{ paddingBottom: 90 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px' }}>
                  <span style={{ fontSize: 22, fontWeight: 500 }}>Pembaruan</span>
                  <div style={{ display: 'flex', gap: 18 }}>
                    <Search size={22} />
                    <button onClick={() => setShowParentPanel(true)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#111B21' }}>
                      <MoreVertical size={22} />
                    </button>
                  </div>
                </div>

                <div style={{ padding: '4px 16px 10px', fontSize: 18, fontWeight: 600 }}>Status</div>

                {/* Horizontal Status Cards */}
                <div style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 16px 18px' }}>
                  {/* My Status */}
                  <div
                    onClick={() => setShowParentPanel(true)}
                    style={{
                      width: 102,
                      height: 168,
                      borderRadius: 16,
                      background: 'linear-gradient(160deg, #334155 0%, #0F172A 100%)',
                      flexShrink: 0,
                      padding: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        background: '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                      }}
                    >
                      <User size={21} color="#E2E8F0" />
                      <span
                        style={{
                          position: 'absolute',
                          right: -2,
                          bottom: -2,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          background: '#1DAB61',
                          border: '2px solid #FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Plus size={11} color="#FFF" />
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>Status saya</div>
                  </div>

                  {POLICE_STATUSES.map((st) => (
                    <div
                      key={st.id}
                      onClick={() => setViewingStatus(st)}
                      style={{
                        width: 102,
                        height: 168,
                        borderRadius: 16,
                        backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.72) 100%), url(${st.avatarImg})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        flexShrink: 0,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        color: '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <Avatar
                        src={st.avatarImg}
                        fallback={st.avatarIcon}
                        size={40}
                        border="2.5px solid #1DAB61"
                      />
                      <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2 }}>{st.name}</div>
                    </div>
                  ))}
                </div>

                {/* Saluran */}
                <div style={{ padding: '4px 16px 8px', fontSize: 18, fontWeight: 600 }}>Saluran</div>
                {POLICE_CHANNELS.map((ch) => (
                  <div
                    key={ch.id}
                    onClick={() => openChat(contacts[1].id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '11px 16px',
                      gap: 14,
                      cursor: 'pointer',
                    }}
                  >
                    <Avatar src={ch.avatarImg} bg={ch.bg} size={48} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <span style={{ fontWeight: 600, fontSize: 15.5 }}>{ch.name}</span>
                        <span style={{ fontSize: 12, color: '#1DAB61', fontWeight: 600 }}>{ch.time}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span
                          style={{
                            fontSize: 13.5,
                            color: '#667781',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            paddingRight: 8,
                          }}
                        >
                          {ch.msg}
                        </span>
                        <span
                          style={{
                            minWidth: 22,
                            height: 20,
                            borderRadius: 999,
                            background: '#1DAB61',
                            color: '#FFFFFF',
                            fontSize: 11.5,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '0 6px',
                          }}
                        >
                          {ch.unread}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* FABs */}
                <button
                  onClick={() => setShowParentPanel(true)}
                  style={{
                    position: 'fixed',
                    right: 20,
                    bottom: 162,
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    border: 'none',
                    background: '#F0F2F5',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Pencil size={20} color="#111B21" />
                </button>
                <button
                  style={{
                    position: 'fixed',
                    right: 16,
                    bottom: 96,
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    border: 'none',
                    background: '#1DAB61',
                    color: '#FFFFFF',
                    boxShadow: '0 4px 12px rgba(29,171,97,0.38)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Camera size={24} />
                </button>
              </div>
            )}

            {/* ================= TAB 3: KOMUNITAS ================= */}
            {activeTab === 'komunitas' && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px' }}>
                  <span style={{ fontSize: 22, fontWeight: 500 }}>Komunitas</span>
                  <button onClick={() => setShowParentPanel(true)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#111B21' }}>
                    <MoreVertical size={22} />
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    padding: '32px 28px',
                  }}
                >
                  <img
                    src="./avatars/komunitas-art.svg"
                    alt="Komunitas"
                    style={{
                      width: 168,
                      height: 168,
                      objectFit: 'contain',
                      borderRadius: 24,
                      marginBottom: 24,
                    }}
                  />

                  <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>
                    Tetap terhubung dengan komunitas
                  </h2>
                  <p style={{ fontSize: 14.5, color: '#54656F', lineHeight: 1.5, marginBottom: 26 }}>
                    Komunitas menyatukan orang tua dan petugas polisi dalam grup berdasarkan wilayah untuk membantu mendisiplinkan anak secara positif.
                  </p>

                  <button
                    onClick={() => openChat('grup-patroli')}
                    style={{
                      width: '100%',
                      padding: '13px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#1DAB61',
                      color: '#FFFFFF',
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: 'pointer',
                      marginBottom: 20,
                    }}
                  >
                    Mulai komunitas Anda
                  </button>

                  <p style={{ fontSize: 13, color: '#667781', lineHeight: 1.4 }}>
                    Ketuk Grup Patroli Wilayah 110 di tab Chat untuk menghubungi seluruh petugas.
                  </p>
                </div>
              </div>
            )}

            {/* ================= TAB 4: PANGGILAN ================= */}
            {activeTab === 'panggilan' && (
              <div style={{ paddingBottom: 90 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px' }}>
                  <span style={{ fontSize: 22, fontWeight: 500 }}>Panggilan</span>
                  <div style={{ display: 'flex', gap: 18 }}>
                    <Search size={22} />
                    <button onClick={() => setShowParentPanel(true)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#111B21' }}>
                      <MoreVertical size={22} />
                    </button>
                  </div>
                </div>

                {/* 4 Quick Action Circles (Telepon, Jadwal, Keypad, Favorit) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    padding: '8px 14px 18px',
                    textAlign: 'center',
                  }}
                >
                  {[
                    {
                      label: 'Telepon',
                      icon: <Phone size={22} />,
                      action: () => startCall(contacts[0], 'voice', false),
                    },
                    {
                      label: 'Jadwal',
                      icon: <Calendar size={22} />,
                      action: () => setShowParentPanel(true),
                    },
                    {
                      label: 'Keypad',
                      icon: <Grid3X3 size={22} />,
                      action: () => setShowKeypad(true),
                    },
                    {
                      label: 'Favorit',
                      icon: <Heart size={22} />,
                      action: () => startCall(contacts[2], 'video', false),
                    },
                  ].map((btn, i) => (
                    <div
                      key={i}
                      onClick={btn.action}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, cursor: 'pointer' }}
                    >
                      <div
                        style={{
                          width: 54,
                          height: 54,
                          borderRadius: '50%',
                          background: '#F6F5F3',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#111B21',
                        }}
                      >
                        {btn.icon}
                      </div>
                      <span style={{ fontSize: 12.5, color: '#54656F' }}>{btn.label}</span>
                    </div>
                  ))}
                </div>

                <div style={{ padding: '4px 16px 8px', fontSize: 17, fontWeight: 700 }}>Terbaru</div>

                {callLogs.map((log) => {
                  const c = contacts.find((x) => x.id === log.contactId) || contacts[0];
                  return (
                    <div
                      key={log.id}
                      onClick={() => startCall(c, log.type, false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '11px 16px',
                        gap: 14,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewContact(c);
                        }}
                      >
                        <Avatar
                          src={c.avatarImg}
                          fallback={c.avatarIcon}
                          bg={c.avatarBg}
                          size={48}
                        />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 500, color: '#111B21', marginBottom: 2 }}>
                          {c.name}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5, color: '#667781' }}>
                          {log.direction === 'incoming' ? (
                            <ArrowDownLeft size={16} color="#1DAB61" />
                          ) : (
                            <ArrowUpRight size={16} color="#1DAB61" />
                          )}
                          <span>{log.time}</span>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startCall(c, log.type, false);
                        }}
                        style={{ background: 'none', border: 'none', padding: 8, cursor: 'pointer', color: '#111B21' }}
                      >
                        {log.type === 'video' ? <Video size={21} /> : <Phone size={20} />}
                      </button>
                    </div>
                  );
                })}

                {/* Call FAB */}
                <button
                  onClick={() => startCall(contacts[0], 'voice', false)}
                  style={{
                    position: 'fixed',
                    right: 16,
                    bottom: 96,
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    border: 'none',
                    background: '#1DAB61',
                    color: '#FFFFFF',
                    boxShadow: '0 4px 12px rgba(29,171,97,0.38)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  title="Panggil Pak Polisi Sekarang"
                >
                  <PhoneCall size={24} />
                </button>
              </div>
            )}
          </div>

          {/* BOTTOM NAVIGATION BAR */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              borderTop: '1px solid #E9EDEF',
              background: '#FFFFFF',
              padding: '8px 4px 10px',
              flexShrink: 0,
            }}
          >
            {[
              { id: 'chat', label: 'Chat', icon: MessageSquareText, badge: totalUnread },
              { id: 'pembaruan', label: 'Pembaruan', icon: CircleDot, dot: true },
              { id: 'komunitas', label: 'Komunitas', icon: Users },
              { id: 'panggilan', label: 'Panggilan', icon: Phone },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      width: 60,
                      height: 32,
                      borderRadius: 999,
                      background: active ? '#D8FDD2' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      color: active ? '#0A332C' : '#111B21',
                    }}
                  >
                    <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />
                    {tab.badge > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: -2,
                          right: 10,
                          minWidth: 18,
                          height: 18,
                          borderRadius: 999,
                          background: '#1DAB61',
                          color: '#FFFFFF',
                          fontSize: 10.5,
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0 4px',
                        }}
                      >
                        {tab.badge}
                      </span>
                    )}
                    {tab.dot && !active && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 2,
                          right: 14,
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: '#1DAB61',
                        }}
                      />
                    )}
                  </div>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: active ? 700 : 500,
                      color: '#111B21',
                    }}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
