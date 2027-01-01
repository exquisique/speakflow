import type { AccentPreference, SpeechSpeed } from '../types';

export interface RecordedAudio {
  base64: string;
  mimeType: string;
  durationSec: number;
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/aac',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

export function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of PREFERRED_MIME_TYPES) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function normalizeMimeTypeForGemini(mimeType: string): string {
  const base = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp4' || base === 'video/mp4') return 'audio/mp4';
  if (base === 'audio/aac' || base === 'audio/x-m4a') return 'audio/aac';
  if (base === 'audio/ogg') return 'audio/ogg';
  if (base === 'audio/wav' || base === 'audio/x-wav') return 'audio/wav';
  return 'audio/webm';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export class VoiceRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private cancelled = false;
  private onLevel?: (level: number, bars: number[]) => void;

  async start(onLevel?: (level: number, bars: number[]) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        'Microphone recording needs HTTPS (or localhost) and a modern mobile browser. You can still type below!',
      );
    }

    this.onLevel = onLevel;
    this.cancelled = false;
    this.chunks = [];

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow mic access in your browser settings, or type your message below.'
          : 'Could not access your microphone. Make sure no other app is using it, or type below.';
      throw new Error(msg);
    }

    const mimeType = getSupportedAudioMimeType();
    this.mediaRecorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType })
      : new MediaRecorder(this.stream);

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    // Live audio level metering for waveform + speaking orb
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor && this.onLevel) {
        this.audioCtx = new AudioContextCtor();
        const source = this.audioCtx.createMediaStreamSource(this.stream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.72;
        source.connect(this.analyser);
        this.pumpLevels();
      }
    } catch {
      // Waveform metering is optional; recording still works cleanly
    }

    this.startedAt = Date.now();
    this.mediaRecorder.start(200);
  }

  private pumpLevels = () => {
    if (!this.analyser || !this.onLevel) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);

    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    const avg = sum / (data.length * 255);

    const barCount = 12;
    const step = Math.max(1, Math.floor(data.length / barCount));
    const bars: number[] = [];
    for (let b = 0; b < barCount; b++) {
      const val = data[Math.min(data.length - 1, b * step)] / 255;
      bars.push(Math.max(0.14, Math.min(1, val * 1.45)));
    }
    this.onLevel(Math.min(1, avg * 2.2), bars);
    this.rafId = requestAnimationFrame(this.pumpLevels);
  };

  async stop(): Promise<RecordedAudio | null> {
    if (!this.mediaRecorder) {
      this.cleanup();
      return null;
    }

    const recorder = this.mediaRecorder;
    const durationSec = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));

    return new Promise((resolve, reject) => {
      recorder.onstop = async () => {
        try {
          if (this.cancelled) {
            this.cleanup();
            resolve(null);
            return;
          }
          const mimeType = recorder.mimeType || getSupportedAudioMimeType() || 'audio/webm';
          const blob = new Blob(this.chunks, { type: mimeType });
          this.cleanup();
          if (blob.size < 250) {
            resolve(null);
            return;
          }
          const base64 = await blobToBase64(blob);
          resolve({
            base64,
            mimeType: normalizeMimeTypeForGemini(mimeType),
            durationSec,
          });
        } catch (err) {
          this.cleanup();
          reject(err);
        }
      };

      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        this.cleanup();
        resolve(null);
      }
    });
  }

  cancel(): void {
    this.cancelled = true;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
      this.analyser = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.mediaRecorder = null;
    this.chunks = [];
  }
}

// --- Web Speech Synthesis (Phone TTS) ---

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function pickVoiceForAccent(
  voices: SpeechSynthesisVoice[],
  accent: AccentPreference,
  preferredURI?: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }

  const langPrefix: Record<AccentPreference, string[]> = {
    neutral: ['en-us', 'en-gb', 'en-au', 'en-in'],
    us: ['en-us'],
    uk: ['en-gb'],
    in: ['en-in', 'en-gb'],
  };

  const targets = langPrefix[accent];
  for (const target of targets) {
    // Prefer natural/Google/Samantha/Aria voices when present
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(target));
    if (matching.length > 0) {
      const preferred =
        matching.find((v) => /google|natural|samantha|aria|jenny|daniel|rishi|veena/i.test(v.name)) ??
        matching[0];
      return preferred;
    }
  }
  return voices[0];
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(
  text: string,
  options: {
    speed: SpeechSpeed;
    accent: AccentPreference;
    preferredVoiceURI?: string;
    onStart?: () => void;
    onEnd?: () => void;
  },
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    options.onEnd?.();
    return;
  }

  stopSpeaking();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = options.speed;
  utterance.pitch = 1;

  const voices = getEnglishVoices();
  const chosen = pickVoiceForAccent(voices, options.accent, options.preferredVoiceURI);
  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  } else {
    utterance.lang =
      options.accent === 'uk'
        ? 'en-GB'
        : options.accent === 'in'
          ? 'en-IN'
          : 'en-US';
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    options.onEnd?.();
  }
}
