import React, { useState, useEffect, useRef, useCallback } from 'react';
import { DialogueLine, ChatMessage, AudioQueueItem, Part, Source } from './types';
import { generatePodcastScript, generateSpeech } from './services/geminiService';
import { decode, decodeAudioData } from './services/audioUtils';
import Visualizer from './components/Visualizer';
import Transcript from './components/Transcript';
import Home from './components/Splash'; // Renamed Splash.tsx acts as Home Screen
import Intro from './components/Intro';
import Logo from './components/Logo';

// Simple UUID generator replacement
const generateId = () => Math.random().toString(36).substr(2, 9);

type AppScreen = 'intro' | 'home' | 'broadcast';

const App: React.FC = () => {
  // Navigation State
  const [screen, setScreen] = useState<AppScreen>('intro');
  const [isTransitioning, setIsTransitioning] = useState(false);

  // State
  const [contextInput, setContextInput] = useState('');
  const [producerInput, setProducerInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [script, setScript] = useState<DialogueLine[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  
  // Media Attachment State
  const [mediaAttachment, setMediaAttachment] = useState<{ name: string; mimeType: string; data: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Audio State
  const [isPlaying, setIsPlaying] = useState(false); // Controls Visualizer and Play/Pause icon
  const [currentPlayingId, setCurrentPlayingId] = useState<string | null>(null);
  const [isContextSuspended, setIsContextSuspended] = useState(false);
  
  // Refs for logic
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<AudioQueueItem[]>([]);
  const processingQueueRef = useRef<boolean>(false);
  const scriptIndexRef = useRef<number>(0); 
  
  // New Refs for Interruption Handling
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const generationEpochRef = useRef<number>(0); // Tracks "version" of audio generation to cancel stale tasks
  const currentRequestIdRef = useRef<string>(''); // Tracks API requests to ignore stale returns
  const scriptRef = useRef<DialogueLine[]>([]); // Keep track of latest script for callbacks
  
  // Refs for Speech Recognition
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<string>('');

  // Sync script ref
  useEffect(() => {
    scriptRef.current = script;
  }, [script]);

  // Transition Helpers
  const goToHome = () => {
      setScreen('home');
  };

  const goToBroadcast = () => {
    setIsTransitioning(true);
    setTimeout(() => {
        setScreen('broadcast');
        setIsTransitioning(false);
    }, 500);
  };

  // Initialize Audio Context
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    // Always ensure we try to resume if we are initializing or starting an action
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
      setIsContextSuspended(false);
    }
  }, []);

  // --- PLAY/PAUSE LOGIC (User Manual Control) ---
  const togglePlayback = useCallback(async () => {
    if (!audioContextRef.current) return;

    if (audioContextRef.current.state === 'running') {
      await audioContextRef.current.suspend();
      setIsContextSuspended(true);
      setIsPlaying(false);
    } else {
      await audioContextRef.current.resume();
      setIsContextSuspended(false);
      // isPlaying will be set to true by the playLoop if there are items, 
      // or if we are in the middle of a source, visualizer should update
      if (currentSourceRef.current) setIsPlaying(true);
    }
  }, []);

  // --- CANCEL LOGIC (Producer Interrupt) ---
  const cancelBroadcast = useCallback(() => {
    // 1. Stop active playback source
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch (e) { /* ignore */ }
      currentSourceRef.current = null;
    }

    // 2. Clear pending queue
    audioQueueRef.current = [];

    // 3. Reset UI state
    setIsPlaying(false);
    setCurrentPlayingId(null);
    
    // 4. Ensure context is running (in case we were paused before interrupting)
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
      setIsContextSuspended(false);
    }

    // 5. Invalidate currently processing TTS tasks
    generationEpochRef.current += 1;

    // 6. Skip ahead in the script so we don't generate audio for skipped lines later
    scriptIndexRef.current = scriptRef.current.length;

    // 7. Invalidate pending Script generation requests (if Gemini is thinking)
    currentRequestIdRef.current = generateId();
  }, []);

  // --- Core Logic: Generate Script ---
  // Modified to accept mediaOverride for immediate splash screen start
  const handleGenerateScript = async (input: string, isProducerInterrupt: boolean, mediaOverride?: any) => {
    // Input is required OR a media attachment is required (for initial context)
    // We check mediaOverride here as well
    if (!input.trim() && !mediaAttachment && !mediaOverride) return;
    
    initAudio();

    // Handle Interruptions
    if (isProducerInterrupt) {
      cancelBroadcast();
    } else {
        // Clear previous sources if this is a new context (not an interrupt)
        setSources([]);
    }

    setIsGenerating(true);
    const requestId = generateId();
    currentRequestIdRef.current = requestId;

    const userMessageText = isProducerInterrupt 
      ? `[PRODUCER INTERRUPT]: ${input}` 
      : `[NEW CONTEXT]: ${input || 'Here is a file. Create a detailed podcast episode discussing the specific content, arguments, and stories within this attached file.'}`;

    // Construct history update
    const currentParts: Part[] = [{ text: userMessageText }];
    
    let mediaToSend = undefined;
    const mediaToUse = mediaOverride || mediaAttachment;

    if (!isProducerInterrupt && mediaToUse) {
      mediaToSend = { mimeType: mediaToUse.mimeType, data: mediaToUse.data };
      currentParts.unshift({ 
        inlineData: mediaToSend
      });
    }

    const newHistory: ChatMessage[] = [
      ...chatHistory,
      { role: 'user', parts: currentParts }
    ];

    try {
      const result = await generatePodcastScript(chatHistory, userMessageText, mediaToSend);
      
      // Check if this request is still valid
      if (currentRequestIdRef.current !== requestId) {
        return; 
      }

      // Update Sources if found
      if (result.sources && result.sources.length > 0) {
        setSources(result.sources);
      }

      // Update History
      const assistantMessageText = JSON.stringify(result);
      setChatHistory([...newHistory, { role: 'model', parts: [{ text: assistantMessageText }] }]);

      // Append new lines to script with IDs
      const newLines = result.dialogue.map(line => ({ ...line, id: generateId(), speaker: line.speaker as 'Alex' | 'Jamie' }));
      setScript(prev => [...prev, ...newLines]);
      
      // Clear inputs
      if (isProducerInterrupt) {
        setProducerInput('');
      } else {
        setContextInput('');
        setMediaAttachment(null); // Clear attachment after sending
      }

    } catch (e) {
      console.error("Failed to generate script", e);
    } finally {
      // Only unset generating if we are still the active request
      if (currentRequestIdRef.current === requestId) {
        setIsGenerating(false);
      }
    }
  };

  // --- SPLASH START HANDLER ---
  const handleSplashStart = (startText: string, startMedia: { name: string; mimeType: string; data: string } | null) => {
    // 1. Initialize Audio immediately on user interaction
    initAudio();
    
    // 2. Set State
    setContextInput(startText);
    setMediaAttachment(startMedia);
    
    // 3. Transition Logic
    goToBroadcast();

    // 4. Trigger Generation
    handleGenerateScript(startText, false, startMedia);
  };


  // --- MICROPHONE LOGIC ---
  const toggleRecording = useCallback(() => {
    // 1. If currently recording, stop it (manual toggle off)
    if (isRecording) {
      recognitionRef.current?.stop();
      // onend callback will handle the submission
      return; 
    }

    // 2. Start Recording: Stop Audio First
    cancelBroadcast();

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true; 
    recognition.interimResults = true;

    recognitionRef.current = recognition;
    transcriptRef.current = ''; // Clear buffer

    recognition.onstart = () => {
        setIsRecording(true);
        setProducerInput(''); // Clear input box so user sees fresh transcription
    };
    
    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      if (final) transcriptRef.current += final + ' ';
      
      // Update UI with current buffer + interim
      setProducerInput(transcriptRef.current + interim);
    };

    recognition.onend = () => {
      setIsRecording(false);
      const fullText = transcriptRef.current.trim();
      
      // Auto-submit if we captured text
      if (fullText) {
        handleGenerateScript(fullText, true);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsRecording(false);
    };

    recognition.start();
  }, [isRecording, cancelBroadcast, chatHistory]); // Depend on chatHistory to ensure handleGenerateScript has latest context


  // --- FILE HANDLING LOGIC ---
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64Data = result.split(',')[1];
      const mimeType = file.type;

      setMediaAttachment({
        name: file.name,
        mimeType: mimeType,
        data: base64Data
      });
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const clearAttachment = () => {
    setMediaAttachment(null);
  };


  // --- Core Logic: Process Script to Audio ---
  useEffect(() => {
    const processScriptToAudio = async () => {
      if (processingQueueRef.current) return;
      
      const currentScript = scriptRef.current;
      if (scriptIndexRef.current >= currentScript.length) return;

      processingQueueRef.current = true;
      const currentEpoch = generationEpochRef.current;

      try {
        const lineIndex = scriptIndexRef.current;
        const line = currentScript[lineIndex];
        
        // Generate Audio with throttle delay
        const base64Audio = await generateSpeech(line.text, line.speaker);
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        if (generationEpochRef.current !== currentEpoch) {
          processingQueueRef.current = false;
          return;
        }
        
        if (base64Audio && audioContextRef.current) {
          const audioBuffer = await decodeAudioData(
            decode(base64Audio), 
            audioContextRef.current,
            24000
          );
          
          if (generationEpochRef.current === currentEpoch) {
            audioQueueRef.current.push({
              id: line.id,
              buffer: audioBuffer
            });
          }
        }
        
        if (generationEpochRef.current === currentEpoch) {
            scriptIndexRef.current += 1;
        }

      } catch (err) {
        if (generationEpochRef.current === currentEpoch) {
          scriptIndexRef.current += 1;
        }
      } finally {
        processingQueueRef.current = false;
        
        if (scriptIndexRef.current < scriptRef.current.length && generationEpochRef.current === currentEpoch) {
          processScriptToAudio();
        }
      }
    };

    processScriptToAudio();
  }, [script]);

  // --- Core Logic: Play Audio Queue ---
  useEffect(() => {
    const playLoop = async () => {
      if (isContextSuspended || !audioContextRef.current) return;
      if (isPlaying) return;
      if (audioQueueRef.current.length === 0) {
        if (isPlaying) setIsPlaying(false);
        return;
      }

      const item = audioQueueRef.current.shift();
      if (item) {
        setIsPlaying(true);
        setCurrentPlayingId(item.id);
        
        const source = audioContextRef.current.createBufferSource();
        source.buffer = item.buffer;
        source.connect(audioContextRef.current.destination);
        currentSourceRef.current = source;
        
        source.onended = () => {
          if (currentSourceRef.current === source) {
            setIsPlaying(false);
            setCurrentPlayingId(null);
            currentSourceRef.current = null;
          }
        };
        
        source.start();
      }
    };

    const interval = setInterval(playLoop, 100);
    return () => clearInterval(interval);
  }, [isPlaying, isContextSuspended]);

  // Helper to determine status display
  const getStatus = () => {
    if (isContextSuspended) return { text: 'PAUSED', color: 'text-amber-500', animate: false };
    if (isPlaying) return { text: 'ON AIR', color: 'text-rose-500', animate: true };
    if (isGenerating) return { text: 'GENERATING SCRIPT...', color: 'text-violet-400', animate: true };
    // If we have script lines but aren't playing, we are buffering audio
    if (script.length > 0) return { text: 'PROCESSING AUDIO...', color: 'text-violet-400', animate: true };
    return { text: 'STANDBY', color: 'text-zinc-500', animate: false };
  };

  const status = getStatus();

  // RENDER: Intro Screen
  if (screen === 'intro') {
      return <Intro onComplete={goToHome} />;
  }

  // RENDER: Home Screen (with slide out effect if transitioning)
  if (screen === 'home') {
    return (
      <div className={`w-full h-full transition-transform duration-500 ease-in-out ${isTransitioning ? '-translate-x-full' : 'translate-x-0'}`}>
         <Home onStart={handleSplashStart} />
      </div>
    );
  }

  // RENDER: Broadcast Screen
  return (
    <div className={`flex flex-col h-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans transition-transform duration-500 ease-in-out animate-[fadeIn_0.5s]`}>
      {/* Broadcast Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
           <Logo size="sm" />
           <div className="h-4 w-px bg-zinc-800"></div>
           <div className="flex flex-col">
              <span className="text-sm font-bold text-zinc-200 tracking-tight">Live Podcast Generation</span>
              <span className="text-[10px] text-zinc-500">Alex & Jamie</span>
           </div>
        </div>
        
        <div className="flex items-center gap-4">
             {/* Progress Animation */}
             {isGenerating && (
                <div className="hidden md:flex items-center gap-1 text-xs font-mono text-violet-400">
                    GENERATING
                    <span className="animate-[pulse_1s_infinite]">.</span>
                    <span className="animate-[pulse_1.2s_infinite]">.</span>
                    <span className="animate-[pulse_1.4s_infinite]">.</span>
                </div>
             )}
             
             {/* Back Button */}
             <button onClick={() => setScreen('home')} className="text-zinc-500 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
             </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Left: Visualization & Context Input */}
        <div className="hidden md:flex w-80 flex-col border-r border-zinc-800 bg-zinc-900/30">
           {/* Visualizer Area */}
           <div className="h-32 border-b border-zinc-800 p-4 flex flex-col justify-center items-center relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-zinc-900/50 z-10 pointer-events-none"></div>
              <Visualizer isPlaying={isPlaying && !isContextSuspended} />
              <div className={`absolute bottom-2 left-4 z-20 text-xs font-mono flex items-center gap-2 ${status.color} ${status.animate ? 'animate-pulse' : ''}`}>
                 {status.animate && !isPlaying && !isGenerating && (
                    <div className="w-2 h-2 bg-current rounded-full animate-bounce"></div>
                 )}
                 {status.text}
              </div>
              
              <button 
                onClick={togglePlayback}
                className={`absolute top-2 right-2 z-30 p-2 rounded-full transition-all ${isContextSuspended ? 'bg-amber-500 text-zinc-900 opacity-100' : 'bg-violet-500/20 text-violet-500 opacity-0 group-hover:opacity-100 hover:bg-violet-500 hover:text-white'}`}
                title={isContextSuspended ? "Resume Broadcast" : "Pause Broadcast"}
              >
                {isContextSuspended ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>
                )}
              </button>
           </div>

           {/* Initial Context Input */}
           <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Source Material</label>
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs text-violet-500 hover:text-violet-400 flex items-center gap-1"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                        Attach Media
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="video/*,image/*,application/pdf"
                        onChange={handleFileSelect}
                    />
                </div>
                
                {/* Media Attachment Preview */}
                {mediaAttachment && (
                    <div className="flex items-center justify-between bg-zinc-800 rounded p-2 text-xs border border-zinc-700">
                        <div className="flex items-center gap-2 truncate max-w-[80%]">
                             <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                             <span className="truncate">{mediaAttachment.name}</span>
                        </div>
                        <button onClick={clearAttachment} className="text-zinc-500 hover:text-red-400">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>
                )}
                
                {/* Sources List (Grounding) */}
                {sources.length > 0 && (
                  <div className="bg-zinc-900/80 rounded border border-zinc-800 p-2 space-y-1">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase">Found Sources</p>
                    <div className="space-y-1">
                      {sources.map((source, i) => (
                        <a 
                          key={i} 
                          href={source.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="block text-xs text-violet-600 hover:text-violet-400 truncate underline"
                        >
                          {source.title || source.uri}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <textarea 
                  className="w-full h-48 bg-zinc-900 border border-zinc-700 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50 resize-none placeholder-zinc-600 transition-all"
                  placeholder="Paste article text, YouTube link, or upload a PDF/Video..."
                  value={contextInput}
                  onChange={(e) => setContextInput(e.target.value)}
                  disabled={isGenerating && script.length === 0}
                ></textarea>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleGenerateScript(contextInput, false)}
                    disabled={isGenerating || (!contextInput && !mediaAttachment)}
                    className="flex-1 bg-zinc-100 hover:bg-white text-zinc-900 font-bold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  >
                    {isGenerating && script.length === 0 ? 'Analyzing...' : 'Start Broadcast'}
                  </button>
                </div>
              </div>

              {/* Tips */}
              <div className="bg-zinc-900/50 p-3 rounded border border-zinc-800 text-xs text-zinc-500">
                <p className="mb-2 font-semibold text-zinc-400">How to use:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Paste a link (web/YouTube) or text.</li>
                  <li>Upload a PDF or Video file.</li>
                  <li>Use the bottom bar to direct the hosts.</li>
                </ul>
              </div>
           </div>
        </div>

        {/* Center: Mobile Header + Transcript */}
        <div className="flex-1 flex flex-col min-w-0 bg-zinc-950 relative">
          {/* Mobile Visualizer Header */}
          <div className="md:hidden h-16 border-b border-zinc-800 flex items-center justify-center relative bg-zinc-900">
             <Visualizer isPlaying={isPlaying && !isContextSuspended} />
             <div className={`absolute bottom-1 right-2 text-[10px] font-mono px-1 rounded flex items-center gap-1 ${status.color} ${status.animate ? 'animate-pulse' : ''}`}>
                {status.text}
             </div>
          </div>

          <Transcript lines={script} currentPlayingId={currentPlayingId} />
          
          {/* Producer Interrupt Bar (Sticky Bottom) */}
          <div className="p-4 bg-zinc-950 border-t border-zinc-800">
            <div className="max-w-3xl mx-auto relative group">
              <div className="absolute -top-3 left-2 px-2 bg-zinc-950 text-xs font-bold text-amber-500 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                PRODUCER MODE
              </div>
              <div className="flex gap-2">
                {/* Play/Pause Button in Bar */}
                <button
                    onClick={togglePlayback}
                    className={`bg-zinc-800 border border-zinc-700 font-bold px-3 rounded-lg transition-colors flex items-center justify-center ${isContextSuspended ? 'text-amber-500 border-amber-500/50 hover:bg-amber-900/20' : 'text-zinc-400 hover:text-violet-400 hover:border-violet-800'}`}
                    title={isContextSuspended ? "Resume" : "Pause"}
                >
                   {isContextSuspended ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                   ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>
                   )}
                </button>
                
                {/* Microphone Button */}
                <button
                    onClick={toggleRecording}
                    className={`bg-zinc-800 border border-zinc-700 font-bold px-3 rounded-lg transition-all flex items-center justify-center ${isRecording ? 'text-red-500 border-red-500 animate-pulse bg-red-900/10' : 'text-zinc-400 hover:text-zinc-200'}`}
                    title="Voice Input"
                >
                   {isRecording ? (
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                   ) : (
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                   )}
                </button>

                <input
                  type="text"
                  className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all placeholder-zinc-600"
                  placeholder={isRecording ? "Listening..." : "Direct the hosts..."}
                  value={producerInput}
                  onChange={(e) => setProducerInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGenerateScript(producerInput, true)}
                />
                <button 
                  onClick={() => handleGenerateScript(producerInput, true)}
                  disabled={!producerInput || isGenerating}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-6 py-2 rounded-lg transition-colors disabled:opacity-50 text-sm whitespace-nowrap"
                >
                  Direct
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;