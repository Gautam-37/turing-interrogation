'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, TerminalSquare, UserCheck, Cpu, RefreshCw, AlertTriangle, ShieldCheck, Volume2, VolumeX } from 'lucide-react';

const INITIAL_SUSPECTS = [
  { id: 1, name: 'Subject 808', isAI: true, status: 'pending' },
  { id: 2, name: 'Subject 404', isAI: false, status: 'pending' },
  { id: 3, name: 'Subject 777', isAI: false, status: 'pending' },
  { id: 4, name: 'Subject 101', isAI: true, status: 'pending' },
  { id: 5, name: 'Subject 999', isAI: true, status: 'pending' },
  { id: 6, name: 'Subject 256', isAI: false, status: 'pending' },
];

// Audio Context helper
let audioCtx = null;
const initAudio = () => {
  if (!audioCtx && typeof window !== 'undefined') {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
};

const playBeep = (freq, type, duration, vol = 0.05) => {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
};

export default function TerminalApp() {
  const [suspects, setSuspects] = useState(INITIAL_SUSPECTS);
  const [suspect, setSuspect] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  
  // Game progression state
  const [gameOver, setGameOver] = useState(false);
  const [roundResult, setRoundResult] = useState(null); // 'win' | 'lose'
  const [score, setScore] = useState(0);
  const [interrogatedCount, setInterrogatedCount] = useState(0);
  
  const [apiError, setApiError] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleKeySound = () => {
    if (soundEnabled) playBeep(800, 'square', 0.05, 0.02);
  };

  const selectSuspect = (s) => {
    initAudio();
    if (soundEnabled) playBeep(400, 'sawtooth', 0.3, 0.1);
    setSuspect(s);
    setMessages([
      { sender: 'System', text: `Connection established with ${s.name}...`, isComplete: true },
      { sender: s.name, text: 'Hello? Who is this?', isComplete: false }
    ]);
    setGameOver(false);
    setRoundResult(null);
    setApiError(null);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputValue.trim() || isTyping || gameOver) return;

    if (soundEnabled) playBeep(600, 'sine', 0.1, 0.05);

    const userMsg = inputValue.trim();
    // Mark previous messages as complete so they don't re-type
    const historyWithCompletion = messages.map(m => ({...m, isComplete: true}));
    const newHistory = [...historyWithCompletion, { sender: 'Player', text: userMsg, isComplete: true }];
    
    setMessages(newHistory);
    setInputValue('');
    setIsTyping(true);
    setApiError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          history: newHistory.filter(m => m.sender !== 'System'),
          suspectName: suspect.name,
          isAI: suspect.isAI,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch response');
      }

      setMessages((prev) => [...prev, { sender: suspect.name, text: data.response, isComplete: false }]);
      if (soundEnabled) playBeep(800, 'sine', 0.2, 0.05);
    } catch (err) {
      console.error(err);
      setApiError(err.message);
      setMessages((prev) => [...prev, { sender: 'System', text: '[CONNECTION ERROR: Failed to reach subject]', isComplete: true }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleGuess = (guessAsAI) => {
    setGameOver(true);
    const correct = guessAsAI === suspect.isAI;
    if (correct) {
      setRoundResult('win');
      setScore(s => s + 1);
      if (soundEnabled) {
        playBeep(440, 'sine', 0.1, 0.1);
        setTimeout(() => playBeep(554, 'sine', 0.1, 0.1), 100);
        setTimeout(() => playBeep(659, 'sine', 0.3, 0.1), 200);
      }
    } else {
      setRoundResult('lose');
      if (soundEnabled) {
        playBeep(300, 'sawtooth', 0.5, 0.1);
        setTimeout(() => playBeep(250, 'sawtooth', 0.8, 0.1), 300);
      }
    }
    
    setSuspects(prev => prev.map(s => 
      s.id === suspect.id ? { ...s, status: correct ? 'cleared' : 'failed' } : s
    ));
    setInterrogatedCount(c => c + 1);
  };

  const returnToMenu = () => {
    setSuspect(null);
  };

  // Typing Effect Component
  const TypewriterText = ({ text, isComplete, onComplete, sender }) => {
    const [displayedText, setDisplayedText] = useState(isComplete ? text : '');
    
    useEffect(() => {
      if (isComplete) return;
      
      let i = 0;
      const interval = setInterval(() => {
        setDisplayedText(text.substring(0, i + 1));
        if (soundEnabled && i % 3 === 0) playBeep(1200, 'square', 0.02, 0.01);
        i++;
        if (i >= text.length) {
          clearInterval(interval);
          if (onComplete) onComplete();
        }
      }, 30);
      
      return () => clearInterval(interval);
    }, [text, isComplete]);

    return <span>{displayedText}{!isComplete && <span className="typing-cursor"></span>}</span>;
  };

  const markMessageComplete = useCallback((idx) => {
    setMessages(prev => {
      const newMsgs = [...prev];
      if (newMsgs[idx]) newMsgs[idx].isComplete = true;
      return newMsgs;
    });
  }, []);

  if (interrogatedCount === INITIAL_SUSPECTS.length && !suspect) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="glass-panel max-w-2xl w-full p-8 space-y-8 text-center border-[#33ff00] shadow-[0_0_30px_rgba(51,255,0,0.3)]">
          <ShieldCheck className="w-20 h-20 mx-auto mb-4 text-[#33ff00]" />
          <h1 className="text-4xl font-bold tracking-widest text-shadow">OPERATION CONCLUDED</h1>
          <p className="text-xl">
            You successfully identified <strong className="text-white bg-black px-2">{score} out of {INITIAL_SUSPECTS.length}</strong> subjects.
          </p>
          <div className="py-6 border-t border-b border-[#33ff0055]">
            <p className="text-2xl font-bold">
              {score === 6 ? "RANK: ALAN TURING (MASTER INTERROGATOR)" : 
               score >= 4 ? "RANK: SENIOR ANALYST" : 
               "RANK: RECRUIT (REQUIRES RETRAINING)"}
            </p>
          </div>
          <button onClick={() => window.location.reload()} className="premium-btn">
            Restart Operation
          </button>
        </div>
      </div>
    );
  }

  if (!suspect) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-4xl flex justify-end mb-4">
          <button onClick={() => setSoundEnabled(!soundEnabled)} className="text-[#33ff00] opacity-70 hover:opacity-100 flex items-center gap-2">
            {soundEnabled ? <Volume2 className="w-5 h-5"/> : <VolumeX className="w-5 h-5"/>}
            {soundEnabled ? 'AUDIO ON' : 'AUDIO OFF'}
          </button>
        </div>
        <div className="glass-panel max-w-4xl w-full p-8 space-y-8 text-center">
          <TerminalSquare className="w-16 h-16 mx-auto mb-4" />
          <h1 className="text-4xl font-bold tracking-widest text-shadow">THE TURING INTERROGATION</h1>
          <p className="text-lg opacity-80 max-w-md mx-auto">
            You are stationed at Bletchley Park. We have intercepted several subjects. 
            Your mission is to interrogate them and determine if they are Human or an Artificial Intelligence.
          </p>
          
          <div className="bg-black/50 p-4 border border-[#33ff0055] rounded flex justify-between items-center max-w-md mx-auto">
            <span className="font-bold tracking-wider">CLEARANCE SCORE</span>
            <span className="text-2xl font-bold bg-[#33ff00] text-black px-3 py-1 rounded">{score} / {INITIAL_SUSPECTS.length}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
            {suspects.map((s) => (
              <button
                key={s.id}
                onClick={() => selectSuspect(s)}
                disabled={s.status !== 'pending'}
                className={`premium-btn py-6 flex flex-col items-center justify-center gap-2 ${
                  s.status === 'cleared' ? 'border-green-500 text-green-500 opacity-50' : 
                  s.status === 'failed' ? 'border-red-500 text-red-500 opacity-50' : ''
                }`}
              >
                <span>{s.name}</span>
                {s.status === 'cleared' && <span className="text-xs bg-green-500 text-black px-2 py-1 rounded mt-2">IDENTIFIED</span>}
                {s.status === 'failed' && <span className="text-xs bg-red-500 text-black px-2 py-1 rounded mt-2">FAILED</span>}
                {s.status === 'pending' && <span className="text-xs opacity-50 mt-2">AWAITING INTERROGATION</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full p-4 md:p-8 h-screen">
      <div className="flex justify-between items-center mb-4 border-b border-[#33ff0033] pb-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <TerminalSquare className="w-6 h-6" />
            Terminal: {suspect.name}
          </h2>
          <p className="text-sm opacity-70">Secure Connection: Active</p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm border border-[#33ff0055] px-3 py-1 rounded bg-black/50">Score: {score}</span>
          <button onClick={returnToMenu} className="premium-btn text-sm px-4 py-2 flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> Abort
          </button>
        </div>
      </div>

      {apiError && (
        <div className="bg-red-900/50 border border-red-500 text-red-200 p-4 mb-4 rounded-md flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <div>
            <p className="font-bold">API Configuration Error</p>
            <p className="text-sm">{apiError}</p>
          </div>
        </div>
      )}

      <div className="flex-1 glass-panel overflow-y-auto p-6 mb-6 space-y-4">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.sender === 'Player' ? 'items-end' : 'items-start'}`}>
            <span className="text-xs opacity-50 mb-1">{msg.sender}</span>
            <div className={`px-4 py-2 rounded-md max-w-[80%] ${
              msg.sender === 'Player' ? 'border border-[#33ff00] text-[#33ff00]' : 
              msg.sender === 'System' ? 'text-yellow-500 italic' : 'bg-[#33ff0022] text-[#33ff00]'
            }`}>
              {msg.sender === 'Player' || msg.sender === 'System' ? (
                msg.text
              ) : (
                <TypewriterText 
                  text={msg.text} 
                  isComplete={msg.isComplete} 
                  onComplete={() => markMessageComplete(idx)}
                />
              )}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex flex-col items-start">
            <span className="text-xs opacity-50 mb-1">{suspect.name}</span>
            <div className="px-4 py-2 rounded-md bg-[#33ff0022] text-[#33ff00] typing-cursor">
              Receiving transmission
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {!gameOver ? (
        <div className="space-y-4">
          <form onSubmit={handleSendMessage} className="flex gap-4">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeySound}
              disabled={isTyping}
              placeholder="Type your question..."
              className="flex-1 glass-panel px-4 py-3 bg-transparent border-[#33ff0055] focus:outline-none focus:border-[#33ff00] text-[#33ff00] placeholder:text-[#33ff0055]"
              autoFocus
            />
            <button type="submit" disabled={isTyping || !inputValue.trim()} className="premium-btn px-6 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </button>
          </form>
          
          <div className="flex gap-4 pt-4 border-t border-[#33ff0033]">
            <p className="flex-1 self-center text-sm opacity-80 text-center">Ready to make your decision?</p>
            <button onClick={() => handleGuess(false)} className="premium-btn px-6 flex items-center gap-2 hover:bg-blue-900 border-blue-500 text-blue-400 hover:text-white">
              <UserCheck className="w-5 h-5" /> Human
            </button>
            <button onClick={() => handleGuess(true)} className="premium-btn px-6 flex items-center gap-2 hover:bg-red-900 border-red-500 text-red-400 hover:text-white">
              <Cpu className="w-5 h-5" /> AI
            </button>
          </div>
        </div>
      ) : (
        <div className={`glass-panel p-8 text-center space-y-6 ${roundResult === 'win' ? 'border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)]' : 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)]'}`}>
          <h3 className={`text-4xl font-bold ${roundResult === 'win' ? 'text-blue-400' : 'text-red-400'}`}>
            {roundResult === 'win' ? 'CORRECT ASSESSMENT' : 'CRITICAL FAILURE'}
          </h3>
          <p className="text-xl">
            {suspect.name} was an <strong className="text-white bg-black px-2">{suspect.isAI ? 'ARTIFICIAL INTELLIGENCE' : 'ACTUAL HUMAN'}</strong>.
          </p>
          <p className="opacity-80">
            {roundResult === 'win' 
              ? 'Excellent deductive skills, investigator.' 
              : 'You were fooled. We cannot afford such mistakes.'}
          </p>
          <button onClick={returnToMenu} className="premium-btn mt-4">
            Return to Subject Menu
          </button>
        </div>
      )}
    </div>
  );
}
