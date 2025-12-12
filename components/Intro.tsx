import React, { useEffect } from 'react';

interface IntroProps {
  onComplete: () => void;
}

const Intro: React.FC<IntroProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 1800); // 1.8 seconds total duration

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 flex flex-col items-center justify-center text-white overflow-hidden">
        {/* Background Ambience */}
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-violet-500/10 rounded-full blur-[120px] opacity-50"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[120px] opacity-50"></div>

        <div className="relative z-10 text-center px-4">
            <h1 className="text-4xl md:text-6xl font-bold font-['Space_Grotesk'] tracking-tight mb-4 animate-[fadeIn_1s_ease-out_forwards] opacity-0">
                Infinite Context Podcast
            </h1>
            <p className="text-zinc-400 text-lg md:text-xl font-light animate-[slideUp_0.5s_ease-out_forwards_0.8s] opacity-0 transform translate-y-4">
                Turn any book into a podcast you can interrupt.
            </p>
        </div>

        <style>{`
            @keyframes fadeIn {
                from { opacity: 0; transform: scale(0.95); }
                to { opacity: 1; transform: scale(1); }
            }
            @keyframes slideUp {
                from { opacity: 0; transform: translateY(20px); }
                to { opacity: 1; transform: translateY(0); }
            }
        `}</style>
    </div>
  );
};

export default Intro;