/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Volume2, Info, MessageSquare, Languages } from 'lucide-react';
import { GeminiLiveAssistant } from './lib/gemini-live';

export default function App() {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [transcription, setTranscription] = useState<{ text: string; isModel: boolean }[]>([]);
  const assistantRef = useRef<GeminiLiveAssistant | null>(null);

  const toggleConnection = async () => {
    if (status === 'connected' || status === 'connecting') {
      assistantRef.current?.disconnect();
      setStatus('idle');
      return;
    }

    try {
      if (!assistantRef.current) {
        assistantRef.current = new GeminiLiveAssistant();
      }

      await assistantRef.current.connect({
        onStatusChange: (s) => {
          if (s === 'connected') setStatus('connected');
          if (s === 'connecting') setStatus('connecting');
          if (s === 'disconnected') setStatus('idle');
        },
        onTranscription: (text, isModel) => {
          setTranscription(prev => [...prev.slice(-3), { text, isModel }]);
        },
        onError: (err) => {
          console.error(err);
          setStatus('error');
        }
      });
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  const lastTranscription = transcription[transcription.length - 1];

  return (
    <div className="min-h-screen bg-[#050505] text-[#e0e0e0] font-sans flex flex-col overflow-hidden relative selection:bg-[#c9a86a]/30" dir="rtl">
      {/* Background Ambient Glow */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#1a1a2e] rounded-full blur-[120px] opacity-30"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[#2a1b10] rounded-full blur-[120px] opacity-20"></div>
      <div className="absolute inset-0 noise-overlay z-0"></div>

      {/* Top Navigation */}
      <nav className="flex justify-between items-center px-10 py-8 z-10 relative">
        <div className="flex items-center gap-4">
          <motion.div 
            animate={status === 'connected' ? { opacity: [1, 0.4, 1] } : {}}
            transition={{ duration: 1.5, repeat: Infinity }}
            className={`w-3 h-3 rounded-full ${status === 'connected' ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-slate-700'}`} 
          />
          <span className="text-[10px] uppercase tracking-[0.2em] font-medium text-slate-500">بە ڕاستەوخۆ (LIVE)</span>
        </div>
        <h1 className="text-xl font-serif italic text-[#c9a86a] tracking-wide">ژیریی دەستکردی سۆرانی</h1>
        <div className="flex gap-6 text-xs uppercase tracking-widest font-medium text-slate-500">
          <button className="hover:text-white transition-colors cursor-pointer">ڕێکخستنەکان</button>
          <button className="hover:text-white transition-colors cursor-pointer">مێژوو</button>
        </div>
      </nav>

      {/* Main Interaction Area */}
      <main className="flex-1 flex flex-col justify-center items-center relative z-10">
        <div className="relative flex justify-center items-center w-[300px] h-[300px] md:w-[400px] md:h-[400px]">
          {/* Concentric Rings */}
          <motion.div 
            animate={status === 'connected' ? { scale: [1, 1.05, 1], opacity: [0.1, 0.2, 0.1] } : {}}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="absolute w-full h-full border border-[#c9a86a]/10 rounded-full" 
          />
          <motion.div 
            animate={status === 'connected' ? { scale: [1, 1.03, 1], opacity: [0.2, 0.3, 0.2] } : {}}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
            className="absolute w-[80%] h-[80%] border border-[#c9a86a]/20 rounded-full" 
          />
          <motion.div 
            animate={status === 'connected' ? { scale: [1, 1.02, 1], opacity: [0.3, 0.4, 0.3] } : {}}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
            className="absolute w-[60%] h-[60%] border border-[#c9a86a]/30 rounded-full" 
          />
          
          {/* The Core Button */}
          <button 
            onClick={toggleConnection}
            disabled={status === 'connecting'}
            className={`group relative w-44 h-44 rounded-full flex items-center justify-center transition-all duration-700 cursor-pointer ${
              status === 'connected' 
              ? 'bg-gradient-to-br from-[#c9a86a] to-[#7c6335] shadow-[0_0_80px_rgba(201,168,106,0.3)] scale-100' 
              : status === 'connecting'
              ? 'bg-slate-800 scale-95 opacity-50'
              : 'bg-white/5 border border-white/10 hover:bg-white/10 scale-90'
            }`}
          >
            {status === 'connecting' ? (
              <div className="w-8 h-8 border-2 border-[#c9a86a]/30 border-t-[#c9a86a] rounded-full animate-spin" />
            ) : status === 'connected' ? (
              <svg className="w-16 h-16 text-[#050505]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
              </svg>
            ) : (
              <Mic className="w-12 h-12 text-slate-400 group-hover:text-white transition-colors" />
            )}
          </button>

          {/* Floating Status Particles */}
          <AnimatePresence>
            {status === 'connected' && (
              <>
                <motion.div 
                  animate={{ y: [-5, 5, -5], opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="absolute top-10 right-20 w-1.5 h-1.5 bg-[#c9a86a] rounded-full" 
                />
                <motion.div 
                  animate={{ y: [5, -5, 5], opacity: [0.2, 0.5, 0.2] }}
                  transition={{ duration: 5, repeat: Infinity, delay: 1 }}
                  className="absolute bottom-20 left-10 w-1 h-1 bg-[#c9a86a] rounded-full" 
                />
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Subtitles / Current Status */}
        <div className="mt-16 text-center max-w-xl px-4 min-h-[140px] flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.p 
              key={status}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-[#c9a86a] font-serif text-2xl mb-4 italic"
            >
              {status === 'connected' ? 'گوێدەگرم...' : status === 'connecting' ? 'پەیوەست دەبێت...' : 'دەستپێبکە'}
            </motion.p>
          </AnimatePresence>
          
          <div className="h-16 overflow-hidden">
            <AnimatePresence mode="wait">
              {lastTranscription ? (
                <motion.p 
                  key={lastTranscription.text}
                  initial={{ opacity: 0, opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`${lastTranscription.isModel ? 'text-[#e0e0e0]' : 'text-slate-400'} text-lg leading-relaxed font-light italic`}
                >
                  "{lastTranscription.text}"
                </motion.p>
              ) : (
                <p className="text-slate-500 text-sm tracking-widest uppercase font-medium">
                  ژیار، ئامادەیە بۆ وەڵامدانەوەی پرسیارەکانت
                </p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="px-10 py-10 flex justify-between items-end z-10 relative">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">جۆری دەنگ</span>
          <span className="text-sm font-medium tracking-wide">پیاو - پەک (Puck)</span>
        </div>

        <div className="flex gap-4">
          <button className="w-14 h-14 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer text-white/70">
            <Info size={20} />
          </button>
          <button 
            onClick={() => setTranscription([])}
            className="w-14 h-14 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer text-white/70"
          >
            <MessageSquare size={20} />
          </button>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">مۆدێلی ژیریی</span>
          <span className="text-sm font-medium tracking-wide">Gemini Live Flash</span>
        </div>
      </footer>
    </div>
  );
}

