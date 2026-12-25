/**
 * WebRTC Real-Time Speech-to-Speech Voice Client for WA Polisi
 * - Full-duplex audio streaming via RTCPeerConnection
 * - Echo cancellation, noise suppression, auto gain control
 * - Semantic VAD + automatic response + barge-in (Interrupted)
 * - Auto-reconnect on temporary network drops
 */
export class RealtimeVoiceClient {
  constructor({ serverUrl, sessionPayload, onStateChange, onConnected, onError }) {
    this.serverUrl = (serverUrl || '').replace(/\/+$/, '');
    this.sessionPayload = sessionPayload;
    this.onStateChange = onStateChange || (() => {});
    this.onConnected = onConnected || (() => {});
    this.onError = onError || (() => {});

    this.pc = null;
    this.dc = null;
    this.localStream = null;
    this.remoteAudio = null;
    this.closed = false;
    this.reconnectAttempts = 0;
    this.isAiSpeaking = false;
  }

  async connect() {
    if (this.closed) return;
    if (!this.serverUrl) {
      throw new Error('Server Realtime belum diatur');
    }

    this.onStateChange('connecting');

    // 1. Request ephemeral token from our backend (API key stays on server)
    const tokenRes = await fetch(`${this.serverUrl}/api/realtime/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.sessionPayload),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.json().catch(() => ({}));
      throw new Error(err?.error || `HTTP ${tokenRes.status}`);
    }

    const { ephemeralKey, model } = await tokenRes.json();
    if (!ephemeralKey) throw new Error('Ephemeral token kosong');

    // 2. Capture microphone with hardware echo cancellation & noise suppression
    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    // 3. Create WebRTC PeerConnection
    this.pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    // Remote AI audio stream
    this.remoteAudio = document.createElement('audio');
    this.remoteAudio.autoplay = true;
    this.remoteAudio.playsInline = true;
    this.pc.ontrack = (e) => {
      this.remoteAudio.srcObject = e.streams[0];
    };

    // Add local mic track for continuous streaming
    this.localStream.getTracks().forEach((track) => {
      this.pc.addTrack(track, this.localStream);
    });

    // DataChannel for Realtime events (VAD, barge-in, state indicators)
    this.dc = this.pc.createDataChannel('oai-events');
    this.dc.onopen = () => {
      this.reconnectAttempts = 0;
      this.onStateChange('listening');
      this.onConnected();
      // Trigger natural opening greeting automatically
      this.sendEvent({
        type: 'response.create',
        response: {
          instructions: `Sapa ${this.sessionPayload.childName || 'Adik'} dengan ramah namun tegas sebagai ${this.sessionPayload.officerName}, dan tanyakan tentang ${this.sessionPayload.scenarioSummary || this.sessionPayload.scenarioLabel}.`,
        },
      });
    };

    this.dc.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        this._handleServerEvent(evt);
      } catch {}
    };

    // Auto-reconnect on temporary network drop
    this.pc.oniceconnectionstatechange = () => {
      if (this.closed || !this.pc) return;
      const st = this.pc.iceConnectionState;
      if (st === 'disconnected' || st === 'failed') {
        this._scheduleReconnect();
      }
    };

    // 4. SDP Offer/Answer exchange with Realtime Speech-to-Speech endpoint
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    const sdpRes = await fetch(
      `https://api.openai.com/v1/realtime?model=${encodeURIComponent(model || 'gpt-4o-realtime-preview')}`,
      {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          'Content-Type': 'application/sdp',
        },
      }
    );

    if (!sdpRes.ok) {
      throw new Error(`WebRTC SDP error (${sdpRes.status})`);
    }

    const answerSdp = await sdpRes.text();
    await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  }

  _handleServerEvent(evt) {
    switch (evt.type) {
      case 'input_audio_buffer.speech_started':
        // Barge-in! User started speaking while AI was talking
        if (this.isAiSpeaking) {
          this.isAiSpeaking = false;
          this.onStateChange('interrupted');
          this.sendEvent({ type: 'response.cancel' });
        } else {
          this.onStateChange('listening');
        }
        break;
      case 'input_audio_buffer.speech_stopped':
        this.onStateChange('thinking');
        break;
      case 'output_audio_buffer.started':
      case 'response.audio.delta':
        this.isAiSpeaking = true;
        this.onStateChange('speaking');
        break;
      case 'output_audio_buffer.stopped':
      case 'response.done':
        this.isAiSpeaking = false;
        this.onStateChange('listening');
        break;
      default:
        break;
    }
  }

  sendEvent(payload) {
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(JSON.stringify(payload));
    }
  }

  setMuted(muted) {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
  }

  setSpeaker(enabled) {
    if (this.remoteAudio) {
      this.remoteAudio.muted = !enabled;
    }
  }

  _scheduleReconnect() {
    if (this.closed || this.reconnectAttempts >= 4) return;
    this.reconnectAttempts += 1;
    this.onStateChange('reconnecting');
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 8000);
    setTimeout(() => {
      if (!this.closed) {
        this._cleanupConnectionOnly();
        this.connect().catch((err) => this.onError(err));
      }
    }, delay);
  }

  _cleanupConnectionOnly() {
    try { this.dc?.close(); } catch {}
    try { this.pc?.close(); } catch {}
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
    }
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
    }
    this.dc = null;
    this.pc = null;
    this.localStream = null;
  }

  disconnect() {
    this.closed = true;
    this._cleanupConnectionOnly();
  }
}
