import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Logo: React.FC<LogoProps> = ({ className = "", size = 'md' }) => {
  const sizeClasses = {
    sm: "w-6 h-6",
    md: "w-8 h-8",
    lg: "w-12 h-12",
    xl: "w-20 h-20"
  };

  const textSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-2xl",
    xl: "text-4xl"
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className={`relative flex items-center justify-center bg-zinc-900 rounded-xl border border-zinc-800 shadow-lg overflow-hidden group ${sizeClasses[size]}`}>
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 to-emerald-600/20 opacity-50 group-hover:opacity-100 transition-opacity duration-500"></div>
        
        {/* Icon: Abstract Audio Wave / Connectivity */}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-[60%] h-[60%] text-white relative z-10">
          <path d="M7 9v6" className="text-violet-400 drop-shadow-[0_0_3px_rgba(167,139,250,0.5)]" />
          <path d="M12 5v14" className="text-white drop-shadow-[0_0_3px_rgba(255,255,255,0.5)]" />
          <path d="M17 9v6" className="text-emerald-400 drop-shadow-[0_0_3px_rgba(52,211,153,0.5)]" />
        </svg>
      </div>
      <span className={`font-bold tracking-tight font-['Space_Grotesk'] text-white ${textSizes[size]}`}>
        LiveContext
      </span>
    </div>
  );
};

export default Logo;