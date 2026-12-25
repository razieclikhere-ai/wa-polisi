package com.wapolisi.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private static final int REQ_AUDIO = 1001;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;
    private volatile boolean callActive = false;
    private volatile boolean keepListening = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock proximityWakeLock;

    // Queue pending speech if user places a call before TTS finishes cold-start init
    private String pendingText = null;
    private float pendingPitch = 0.94f;
    private float pendingRate = 1.0f;
    private String pendingGender = "male";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                tts.setLanguage(new Locale("id", "ID"));
                ttsReady = true;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        if (callActive) {
                            evalJs("window.__onPoliceSpeechStart && window.__onPoliceSpeechStart()");
                        }
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        if (callActive) {
                            evalJs("window.__onPoliceSpeechEnd && window.__onPoliceSpeechEnd()");
                        }
                    }

                    @Override
                    public void onError(String utteranceId) {
                        if (callActive) {
                            evalJs("window.__onPoliceSpeechEnd && window.__onPoliceSpeechEnd()");
                        }
                    }
                });

                if (pendingText != null && callActive) {
                    String textToSpeak = pendingText;
                    pendingText = null;
                    speakInternal(textToSpeak, pendingPitch, pendingRate, pendingGender);
                }
            }
        });

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new AndroidVoiceBridge(), "AndroidVoice");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_AUDIO && grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            if (callActive && keepListening) {
                startNativeListening();
            }
        }
    }

    private void evalJs(String script) {
        mainHandler.post(() -> {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                WebView wv = this.bridge.getWebView();
                wv.evaluateJavascript(script, null);
            }
        });
    }

    private void acquireCallScreenAndProximity() {
        mainHandler.post(() -> {
            try {
                // Keep screen awake while on a call
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

                // Turn screen off automatically when phone is held against ear (proximity sensor)
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
                    if (proximityWakeLock == null) {
                        proximityWakeLock = pm.newWakeLock(
                            PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK,
                            "wapolisi:ProximityCallLock"
                        );
                        proximityWakeLock.setReferenceCounted(false);
                    }
                    if (!proximityWakeLock.isHeld()) {
                        proximityWakeLock.acquire(30 * 60 * 1000L); // max 30 min safety timeout
                    }
                }
            } catch (Exception ignored) {}
        });
    }

    private void releaseCallScreenAndProximity() {
        mainHandler.post(() -> {
            try {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if (proximityWakeLock != null && proximityWakeLock.isHeld()) {
                    proximityWakeLock.release();
                }
            } catch (Exception ignored) {}
        });
    }

    private void destroySpeechRecognizerNow() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.stopListening();
            } catch (Exception ignored) {}
            try {
                speechRecognizer.cancel();
            } catch (Exception ignored) {}
            try {
                speechRecognizer.destroy();
            } catch (Exception ignored) {}
            speechRecognizer = null;
        }
    }

    private void selectHumanIndonesianVoice(String gender) {
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return;
            Voice bestVoice = null;
            int bestScore = -1;

            for (Voice v : voices) {
                if (!v.getLocale().getLanguage().equals("id")) continue;
                String name = v.getName().toLowerCase();
                int score = 0;

                if (v.getQuality() >= Voice.QUALITY_HIGH) score += 20;
                if (name.contains("network")) score += 15;

                if ("female".equals(gender)) {
                    if (name.contains("female") || name.contains("idc") || name.contains("idf") || name.contains("dfz")) {
                        score += 30;
                    }
                } else {
                    if (name.contains("male") || name.contains("ide") || name.contains("idm") || name.contains("idd")) {
                        score += 30;
                    }
                }

                if (score > bestScore) {
                    bestScore = score;
                    bestVoice = v;
                }
            }

            if (bestVoice != null) {
                tts.setVoice(bestVoice);
            }
        } catch (Exception ignored) {}
    }

    private void speakInternal(String text, float pitch, float rate, String gender) {
        mainHandler.post(() -> {
            if (!callActive) return;
            keepListening = false;
            mainHandler.removeCallbacksAndMessages(null);
            destroySpeechRecognizerNow();

            if (!ttsReady || tts == null) {
                pendingText = text;
                pendingPitch = pitch;
                pendingRate = rate;
                pendingGender = gender;
                return;
            }
            tts.stop();
            tts.setLanguage(new Locale("id", "ID"));
            selectHumanIndonesianVoice(gender);
            tts.setPitch(pitch);
            tts.setSpeechRate(rate);

            Bundle params = new Bundle();
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "wa_polisi_" + System.currentTimeMillis());
        });
    }

    private void startNativeListening() {
        mainHandler.post(() -> {
            if (!callActive) {
                destroySpeechRecognizerNow();
                return;
            }
            keepListening = true;
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                evalJs("window.__onVoiceStatus && window.__onVoiceStatus('Meminta izin mikrofon...')");
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO);
                return;
            }

            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                evalJs("window.__onVoiceStatus && window.__onVoiceStatus('Layanan suara Google tidak aktif di HP ini')");
                return;
            }

            try {
                destroySpeechRecognizerNow();
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
                speechRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        if (callActive) {
                            evalJs("window.__onUserSpeechStart && window.__onUserSpeechStart()");
                        }
                    }
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}

                    @Override
                    public void onError(int error) {
                        if (!callActive) {
                            destroySpeechRecognizerNow();
                            return;
                        }
                        evalJs("window.__onUserSpeechEnd && window.__onUserSpeechEnd()");
                        if (callActive && keepListening && (error == SpeechRecognizer.ERROR_NO_MATCH
                                || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                                || error == SpeechRecognizer.ERROR_CLIENT
                                || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY
                                || error == 11)) {
                            mainHandler.postDelayed(() -> {
                                if (callActive && keepListening) startNativeListening();
                            }, error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ? 800 : 500);
                        } else if (callActive && keepListening) {
                            evalJs("window.__onVoiceStatus && window.__onVoiceStatus('Ketuk status untuk bicara')");
                        }
                    }

                    @Override
                    public void onResults(Bundle results) {
                        keepListening = false;
                        destroySpeechRecognizerNow();
                        if (!callActive) return;
                        ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (matches != null && !matches.isEmpty()) {
                            String text = matches.get(0);
                            evalJs("window.__onUserSpeechResult && window.__onUserSpeechResult(" + JSONObject.quote(text) + ")");
                        } else {
                            evalJs("window.__onUserSpeechEnd && window.__onUserSpeechEnd()");
                        }
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {
                        if (!callActive) return;
                        ArrayList<String> partial = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (partial != null && !partial.isEmpty()) {
                            String text = partial.get(0);
                            evalJs("window.__onUserPartialSpeech && window.__onUserPartialSpeech(" + JSONObject.quote(text) + ")");
                        }
                    }

                    @Override public void onEvent(int eventType, Bundle params) {}
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "id-ID");
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L);
                speechRecognizer.startListening(intent);
            } catch (Exception e) {
                destroySpeechRecognizerNow();
                if (callActive) {
                    evalJs("window.__onUserSpeechEnd && window.__onUserSpeechEnd()");
                }
            }
        });
    }

    private void stopNativeListening() {
        mainHandler.post(() -> {
            keepListening = false;
            mainHandler.removeCallbacksAndMessages(null);
            destroySpeechRecognizerNow();
        });
    }

    private void endCallSessionInternal() {
        callActive = false;
        keepListening = false;
        pendingText = null;
        mainHandler.post(() -> {
            mainHandler.removeCallbacksAndMessages(null);
            destroySpeechRecognizerNow();
            if (tts != null) {
                try { tts.stop(); } catch (Exception ignored) {}
            }
        });
        releaseCallScreenAndProximity();
    }

    @Override
    public void onDestroy() {
        endCallSessionInternal();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
        }
        super.onDestroy();
    }

    public class AndroidVoiceBridge {
        @JavascriptInterface
        public void startCallSession() {
            callActive = true;
            acquireCallScreenAndProximity();
        }

        @JavascriptInterface
        public void endCallSession() {
            endCallSessionInternal();
        }

        @JavascriptInterface
        public void speak(String text, float pitch, float rate, String gender) {
            speakInternal(text, pitch, rate, gender);
        }

        @JavascriptInterface
        public void stopSpeaking() {
            mainHandler.post(() -> {
                pendingText = null;
                if (tts != null) tts.stop();
            });
        }

        @JavascriptInterface
        public void startListening() {
            startNativeListening();
        }

        @JavascriptInterface
        public void stopListening() {
            stopNativeListening();
        }
    }
}
