import React, { useState, useRef, useMemo, useEffect } from 'react';

interface HomeProps {
  onStart: (text: string, media: { name: string; mimeType: string; data: string } | null) => void;
}

const Home: React.FC<HomeProps> = ({ onStart }) => {
  const [activeTab, setActiveTab] = useState<'link' | 'file' | 'demo'>('link');
  const [inputText, setInputText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{ name: string; mimeType: string; data: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Entrance Animation State
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => setIsVisible(true), []);

  // Particles for background
  const particles = useMemo(() => {
    return Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: Math.random() * 3 + 1,
      duration: Math.random() * 20 + 10,
      delay: Math.random() * -20,
      opacity: Math.random() * 0.3 + 0.1
    }));
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64Data = result.split(',')[1];
        setSelectedFile({
          name: file.name,
          mimeType: file.type,
          data: base64Data
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleStart = () => {
    if (activeTab === 'demo') {
      onStart("Generate a podcast about the future of Generative AI. Discuss the impact on creative jobs, the potential for new art forms, and the ethical considerations of copyright.", null);
    } else if (activeTab === 'file' && selectedFile) {
      onStart(inputText || "Analyze this file and create a detailed podcast episode about it.", selectedFile);
    } else if (activeTab === 'link' && inputText.trim()) {
      onStart(inputText, null);
    }
  };

  const isButtonDisabled = () => {
    if (activeTab === 'link') return !inputText.trim();
    if (activeTab === 'file') return !selectedFile;
    return false;
  };

  return (
    <div className={`min-h-screen bg-zinc-950 text-white font-sans overflow-x-hidden relative transition-opacity duration-700 ${isVisible ? 'opacity-100' : 'opacity-0'}`}>
      <style>{`
        @keyframes floatUp {
          0% { transform: translateY(100vh) scale(0.5); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateY(-10vh) scale(1); opacity: 0; }
        }
        .particle {
          position: absolute;
          background: white;
          border-radius: 50%;
          animation-name: floatUp;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
      `}</style>
      
      {/* Background Ambience & Particles */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-violet-500/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[120px] animate-pulse delay-1000"></div>
        
        {particles.map((p) => (
          <div 
            key={p.id}
            className="particle"
            style={{
              left: `${p.left}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.opacity,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
          </div>
          <span className="text-xl font-bold tracking-tight font-['Space_Grotesk']">LiveContext<span className="text-zinc-500 font-light">.fm</span></span>
        </div>
        <div className="flex items-center gap-6 text-sm font-medium text-zinc-400">
           {/* Placeholder for About/Github if needed */}
        </div>
      </header>

      {/* Main Home Content */}
      <main className="relative z-10 flex flex-col items-center justify-center pt-8 pb-20 px-4 text-center max-w-4xl mx-auto">
        
        {/* Abstract Animation */}
        <div className="relative w-full h-24 mb-6 flex items-center justify-center opacity-80">
            <div className="absolute w-64 h-1 bg-gradient-to-r from-transparent via-zinc-800 to-transparent"></div>
            <div className="flex gap-1 items-center justify-center h-full">
               <div className="w-1 h-10 bg-violet-500 rounded-full animate-[pulse_1.5s_ease-in-out_infinite]"></div>
               <div className="w-1 h-12 bg-zinc-700 rounded-full animate-[pulse_1.1s_ease-in-out_infinite]"></div>
               <div className="w-1 h-8 bg-emerald-500 rounded-full animate-[pulse_1.3s_ease-in-out_infinite]"></div>
            </div>
        </div>

        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-4 drop-shadow-2xl font-['Space_Grotesk']">
          Start Your Broadcast
        </h1>
        <p className="text-lg text-zinc-400 font-light mb-10 max-w-xl mx-auto">
          Choose a source to begin analyzing with Gemini.
        </p>

        {/* Input Deck */}
        <div className="w-full max-w-2xl bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 rounded-3xl p-2 shadow-2xl relative overflow-hidden ring-1 ring-white/5 animate-[fadeIn_0.4s_ease-out]">
            {/* Tabs (Acting as Buttons) */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-950/50 rounded-2xl mb-4">
                <button 
                  onClick={() => setActiveTab('link')}
                  className={`py-3 rounded-xl text-sm font-bold transition-all duration-300 ${activeTab === 'link' ? 'bg-zinc-800 text-white shadow-lg scale-[1.02]' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'}`}
                >
                  Paste YouTube Link
                </button>
                <button 
                  onClick={() => setActiveTab('file')}
                  className={`py-3 rounded-xl text-sm font-bold transition-all duration-300 ${activeTab === 'file' ? 'bg-zinc-800 text-white shadow-lg scale-[1.02]' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'}`}
                >
                  Upload PDF
                </button>
                <button 
                  onClick={() => setActiveTab('demo')}
                  className={`py-3 rounded-xl text-sm font-bold transition-all duration-300 ${activeTab === 'demo' ? 'bg-zinc-800 text-white shadow-lg scale-[1.02]' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'}`}
                >
                  Try Demo File
                </button>
            </div>

            {/* Input Area */}
            <div className="px-4 pb-4">
                {activeTab === 'link' && (
                  <div className="h-32 flex flex-col justify-center animate-[fadeIn_0.3s_ease-out]">
                    <textarea 
                      className="w-full bg-transparent border-none text-lg text-white placeholder-zinc-600 focus:ring-0 resize-none text-center"
                      placeholder="https://youtube.com/watch?v=..."
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                    />
                  </div>
                )}

                {activeTab === 'file' && (
                   <div className="h-32 border-2 border-dashed border-zinc-700 rounded-2xl flex flex-col items-center justify-center hover:border-zinc-500 transition-all cursor-pointer bg-zinc-950/30 animate-[fadeIn_0.3s_ease-out]"
                        onClick={() => fileInputRef.current?.click()}
                   >
                     <input type="file" ref={fileInputRef} className="hidden" accept="application/pdf,video/*,text/*" onChange={handleFileSelect} />
                     {selectedFile ? (
                        <div className="flex items-center gap-3 text-violet-400 font-medium bg-violet-950/30 px-4 py-2 rounded-lg">
                           <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path></svg>
                           {selectedFile.name}
                        </div>
                     ) : (
                        <>
                           <svg className="mb-3 text-zinc-500" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                           <p className="text-zinc-500 text-sm">Click to upload PDF or Video</p>
                        </>
                     )}
                   </div>
                )}

                {activeTab === 'demo' && (
                  <div className="h-32 flex flex-col items-center justify-center text-center px-8 animate-[fadeIn_0.3s_ease-out]">
                     <p className="text-zinc-300 font-medium">"The Future of Generative AI"</p>
                     <p className="text-zinc-500 text-xs mt-2">Loads a preset context about creative jobs & ethics.</p>
                  </div>
                )}

                <button 
                  onClick={handleStart}
                  disabled={isButtonDisabled()}
                  className="w-full mt-4 bg-gradient-to-r from-violet-600 to-emerald-600 hover:from-violet-500 hover:to-emerald-500 text-white font-bold py-4 rounded-xl shadow-xl shadow-violet-900/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-violet-900/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  Generate Broadcast
                </button>
            </div>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-16 w-full text-left">
           <div className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/50 backdrop-blur-sm hover:bg-zinc-800/60 transition-colors">
              <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center mb-4 text-violet-400">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
              </div>
              <h3 className="text-white font-bold mb-1">Real-time Interrupts</h3>
              <p className="text-zinc-500 text-sm">Don't just listen. Speak up to direct the show.</p>
           </div>
           <div className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/50 backdrop-blur-sm hover:bg-zinc-800/60 transition-colors">
              <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center mb-4 text-emerald-400">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
              </div>
              <h3 className="text-white font-bold mb-1">Long-Context Reasoning</h3>
              <p className="text-zinc-500 text-sm">Built on Gemini 3 Pro for deep analysis.</p>
           </div>
           <div className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/50 backdrop-blur-sm hover:bg-zinc-800/60 transition-colors">
              <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center mb-4 text-amber-400">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              </div>
              <h3 className="text-white font-bold mb-1">Evidence Citations</h3>
              <p className="text-zinc-500 text-sm">Every claim is grounded in your source.</p>
           </div>
        </div>
      </main>

    </div>
  );
};

export default Home;