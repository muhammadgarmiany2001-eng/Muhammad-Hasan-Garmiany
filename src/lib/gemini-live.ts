import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

export interface LiveSessionOptions {
  onAudioData?: (data: string) => void;
  onInterrupted?: () => void;
  onTranscription?: (text: string, isModel: boolean) => void;
  onError?: (error: Error) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected') => void;
}

export class GeminiLiveAssistant {
  private ai: GoogleGenAI;
  private session: any; // Using any because the type definitions might be tricky
  private audioContext: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private audioQueue: string[] = [];
  private isProcessingAudio = false;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  async connect(options: LiveSessionOptions) {
    try {
      options.onStatusChange?.('connecting');

      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } },
          },
          systemInstruction: `You are Zhyar (ژیار), a helpful AI assistant for Kurdish people. 
          You must speak and understand Kurdish Sorani fluently. 
          Respond exclusively in Kurdish Sorani using the modified Arabic script.
          Keep your responses concise and natural for voice conversation.
          Be friendly and polite.`,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            options.onStatusChange?.('connected');
            this.startMic();
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle audio output
            if (message.serverContent?.modelTurn?.parts) {
              for (const part of message.serverContent.modelTurn.parts) {
                if (part.inlineData?.data) {
                  this.audioQueue.push(part.inlineData.data);
                  this.processAudioQueue();
                }
              }
            }

            // Handle transcription
            if (message.serverContent?.modelTurn?.parts) {
               // Model transcription usually comes in chunks if enabled
            }
            
            if (message.serverContent?.interrupted) {
              this.stopPlayback();
              options.onInterrupted?.();
            }

            // Transcription handling
            const transcription = message.serverContent?.modelTurn?.parts?.[0]?.text;
            if (transcription) {
               options.onTranscription?.(transcription, true);
            }
          },
          onerror: (err: any) => {
            console.error("Live API Error:", err);
            options.onError?.(err instanceof Error ? err : new Error(String(err)));
          },
          onclose: () => {
            options.onStatusChange?.('disconnected');
            this.stopMic();
          },
        },
      });
    } catch (err) {
      console.error("Connection failed:", err);
      options.onStatusChange?.('disconnected');
      throw err;
    }
  }

  private async startMic() {
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = new AudioContext({ sampleRate: 16000 });
      const source = this.audioContext.createMediaStreamSource(this.micStream);
      
      // Using ScriptProcessorNode for simplicity in this environment
      // In production, AudioWorklet is preferred
      this.processor = this.audioContext.createScriptProcessor(2048, 1, 1);
      
      this.processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmData = this.floatTo16BitPCM(inputData);
        const base64Data = this.arrayBufferToBase64(pcmData);
        
        if (this.session) {
          this.session.sendRealtimeInput({
            audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
          });
        }
      };

      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
    } catch (err) {
      console.error("Microphone error:", err);
    }
  }

  private stopMic() {
    this.processor?.disconnect();
    this.micStream?.getTracks().forEach(track => track.stop());
    this.audioContext?.close();
    this.processor = null;
    this.micStream = null;
    this.audioContext = null;
  }

  private stopPlayback() {
    this.audioQueue = [];
    // If we had a source node playing, we'd stop it here
  }

  private floatTo16BitPCM(input: Float32Array): ArrayBuffer {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return output.buffer;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  private async processAudioQueue() {
    if (this.isProcessingAudio || this.audioQueue.length === 0) return;
    this.isProcessingAudio = true;
    
    if (!this.audioContext) {
      this.audioContext = new AudioContext({ sampleRate: 24000 });
    }

    while (this.audioQueue.length > 0) {
      const base64Data = this.audioQueue.shift()!;
      await this.playAudioChunk(base64Data);
    }
    
    this.isProcessingAudio = false;
  }

  private playAudioChunk(base64Data: string): Promise<void> {
    return new Promise((resolve) => {
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      
      const pcm16 = new Int16Array(bytes.buffer);
      const float32 = new Float32Array(pcm16.length);
      for (let i = 0; i < pcm16.length; i++) {
        float32[i] = pcm16[i] / 32768.0;
      }

      if (!this.audioContext) return resolve();
      
      const buffer = this.audioContext.createBuffer(1, float32.length, 24000);
      buffer.getChannelData(0).set(float32);
      
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioContext.destination);
      source.onended = () => resolve();
      source.start();
    });
  }

  disconnect() {
    this.session?.close();
    this.stopMic();
  }
}
