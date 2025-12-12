import React, { useEffect, useRef } from 'react';
import { DialogueLine } from '../types';

interface TranscriptProps {
  lines: DialogueLine[];
  currentPlayingId: string | null;
}

const Transcript: React.FC<TranscriptProps> = ({ lines, currentPlayingId }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-6">
      {lines.map((line) => {
        const isAlex = line.speaker === 'Alex';
        const isPlaying = line.id === currentPlayingId;

        return (
          <div 
            key={line.id} 
            className={`flex w-full ${isAlex ? 'justify-start' : 'justify-end'}`}
          >
            <div 
              className={`
                max-w-[80%] md:max-w-[60%] rounded-2xl p-4 shadow-lg border relative transition-all duration-300
                ${isAlex 
                  ? 'bg-zinc-900/80 border-violet-900/50 text-violet-50 rounded-tl-sm' 
                  : 'bg-zinc-900/80 border-emerald-900/50 text-emerald-50 rounded-tr-sm'
                }
                ${isPlaying ? 'ring-2 ring-offset-2 ring-offset-zinc-950 scale-[1.02]' : 'opacity-80 hover:opacity-100'}
                ${isPlaying && isAlex ? 'ring-violet-500' : ''}
                ${isPlaying && !isAlex ? 'ring-emerald-500' : ''}
              `}
            >
              <div className="flex items-center gap-2 mb-1 opacity-50 text-xs font-bold uppercase tracking-wider">
                {isAlex ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-violet-400"></span>
                    Alex
                  </>
                ) : (
                  <>
                    Jamie
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  </>
                )}
              </div>
              <p className="leading-relaxed text-sm md:text-base">
                {line.text}
              </p>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
};

export default Transcript;