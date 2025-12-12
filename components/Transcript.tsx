import React, { useEffect, useRef } from 'react';
import { DialogueLine } from '../types';

interface TranscriptProps {
  lines: DialogueLine[];
  currentPlayingId: string | null;
}

const Transcript: React.FC<TranscriptProps> = ({ lines, currentPlayingId }) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logic
  useEffect(() => {
    // If audio is playing, strictly follow the active line (Karaoke style)
    if (currentPlayingId && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } 
    // If NOT playing (e.g., initial generation), follow the bottom so user sees text appearing
    else if (!currentPlayingId) {
       bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [lines.length, currentPlayingId]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-8 scroll-smooth">
      {/* Spacer for top visibility */}
      <div className="h-4"></div>

      {lines.map((line) => {
        const isAlex = line.speaker === 'Alex';
        const isPlaying = line.id === currentPlayingId;

        return (
          <div 
            key={line.id} 
            ref={isPlaying ? activeRef : null} // Attach ref to active line
            className={`flex w-full transition-all duration-500 ${isAlex ? 'justify-start' : 'justify-end'} ${isPlaying ? 'my-8' : 'my-2'}`}
          >
            <div 
              className={`
                max-w-[85%] md:max-w-[70%] rounded-2xl p-5 shadow-lg border relative transition-all duration-500
                ${isAlex 
                  ? 'bg-zinc-900/80 border-violet-900/30 text-zinc-100 rounded-tl-sm' 
                  : 'bg-zinc-900/80 border-emerald-900/30 text-zinc-100 rounded-tr-sm'
                }
                ${isPlaying 
                  ? 'scale-105 ring-1 shadow-2xl z-10 opacity-100' 
                  : 'opacity-60 grayscale-[0.5] hover:opacity-100 hover:grayscale-0 hover:scale-[1.01]'
                }
                ${isPlaying && isAlex ? 'ring-violet-500/50 shadow-violet-900/20' : ''}
                ${isPlaying && !isAlex ? 'ring-emerald-500/50 shadow-emerald-900/20' : ''}
              `}
            >
              <div className="flex items-center gap-2 mb-2 text-[10px] font-black uppercase tracking-widest opacity-70">
                {isAlex ? (
                  <>
                    <span className={`w-2 h-2 rounded-full bg-violet-500 ${isPlaying ? 'animate-pulse' : ''}`}></span>
                    <span className="text-violet-300">Alex</span>
                  </>
                ) : (
                  <>
                    <span className="text-emerald-300">Jamie</span>
                    <span className={`w-2 h-2 rounded-full bg-emerald-500 ${isPlaying ? 'animate-pulse' : ''}`}></span>
                  </>
                )}
              </div>
              <p className={`leading-relaxed ${isPlaying ? 'text-lg font-medium text-white' : 'text-sm md:text-base text-zinc-300'}`}>
                {line.text}
              </p>
            </div>
          </div>
        );
      })}
      
      {/* Spacer for bottom scrolling */}
      <div ref={bottomRef} className="h-24" />
    </div>
  );
};

export default Transcript;