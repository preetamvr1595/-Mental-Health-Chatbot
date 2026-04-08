import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, limit } from 'firebase/firestore';
import { ChatMessage } from '../types';
import { analyzeEmotion, generateEmpatheticResponse } from '../services/geminiService';
import { Send, Bot, User as UserIcon, AlertTriangle, Loader2, ArrowRight, Sparkles, Mic, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { VoiceInput } from '../components/VoiceAnalysis/VoiceInput';
import { VoiceEmotionPanel } from '../components/VoiceAnalysis/VoiceEmotionPanel';
import { VoiceAnalysis } from '../types';

export const ChatPage: React.FC<{ onNavigate?: (page: string) => void }> = ({ onNavigate }) => {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [crisisAlert, setCrisisAlert] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<{ style: string, reason: string } | null>(null);
  const [voiceAnalysis, setVoiceAnalysis] = useState<VoiceAnalysis | null>(null);
  const [showVoiceInput, setShowVoiceInput] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentStyle = profile?.responseStyle || 'friend';

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'chats'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ChatMessage[];
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const text = overrideText || inputText.trim();
    if (!text && !voiceAnalysis) return;

    setInputText('');
    setIsTyping(true);
    setCrisisAlert(null);

    try {
      const textAnalysis = await analyzeEmotion(text);
      let finalEmotion = textAnalysis.emotion;
      let fusionContext = "";

      if (voiceAnalysis) {
        fusionContext = `The user also sounds ${voiceAnalysis.tone} with ${voiceAnalysis.emotion} undertones. `;
        if (voiceAnalysis.confidence > 0.8 && voiceAnalysis.emotion !== textAnalysis.emotion) {
          finalEmotion = `${textAnalysis.emotion} (with ${voiceAnalysis.emotion} vocal cues)`;
        }
      }

      await addDoc(collection(db, 'chats'), {
        userId: user.uid,
        text,
        sender: 'user',
        emotion: finalEmotion,
        emotionConfidence: textAnalysis.confidence,
        isCrisis: textAnalysis.isCrisis,
        voiceAnalysis: voiceAnalysis,
        timestamp: serverTimestamp(),
      });

      if (voiceAnalysis) {
        await addDoc(collection(db, 'voice_history'), {
          ...voiceAnalysis,
          userId: user.uid,
          timestamp: serverTimestamp()
        });
      }

      if (textAnalysis.isCrisis) {
        setCrisisAlert("It sounds like you're going through a very difficult time. Please remember that you're not alone and help is available. Would you like to see some resources?");
      }

      const history = messages.slice(-5).map(m => ({ role: m.sender, text: m.text }));
      const aiResponse = await generateEmpatheticResponse(
        `${fusionContext}${text}`, 
        finalEmotion, 
        history, 
        currentStyle
      );

      await addDoc(collection(db, 'chats'), {
        userId: user.uid,
        text: aiResponse,
        sender: 'ai',
        timestamp: serverTimestamp(),
      });

      const today = format(new Date(), 'yyyy-MM-dd');
      await addDoc(collection(db, 'moods'), {
        userId: user.uid,
        date: today,
        dominantEmotion: textAnalysis.emotion,
        averageConfidence: textAnalysis.confidence,
        entryCount: 1,
        timestamp: serverTimestamp()
      });

      setVoiceAnalysis(null);
      setShowVoiceInput(false);
    } catch (error) {
      console.error("Error in chat flow:", error);
    } finally {
      setIsTyping(false);
    }
  };

  const handleVoiceAnalysisComplete = (analysis: VoiceAnalysis, text: string) => {
    setVoiceAnalysis(analysis);
    if (text) {
      setInputText(text);
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-80px)] overflow-hidden bg-[#fafafa] font-sans">
      {/* Graphical Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-200/30 blur-[120px] rounded-full z-0 animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-200/30 blur-[120px] rounded-full z-0 animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="relative z-10 max-w-4xl mx-auto h-full flex flex-col p-4">
        <div className="flex items-center justify-between mb-6 px-4">
          <div className="flex items-center gap-3">
            <div className="bg-[#7b39fc] p-2 rounded-xl shadow-lg shadow-purple-500/20">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#2b2344]">EmpathAI+ Chat</h2>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Style: {currentStyle}</span>
              </div>
            </div>
          </div>
          <button 
            onClick={() => onNavigate?.('personalize')}
            className="bg-white border border-stone-200 px-4 py-2 rounded-xl text-[12px] font-bold text-[#2b2344] hover:bg-stone-50 transition-all flex items-center gap-2 shadow-sm"
          >
            Change Style
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-6 mb-4 px-4 scroll-smooth scrollbar-hide" ref={scrollRef}>
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-4 max-w-[85%] ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm ${msg.sender === 'user' ? 'bg-[#2b2344]' : 'bg-white border border-stone-100'}`}>
                    {msg.sender === 'user' ? <UserIcon className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-[#7b39fc]" />}
                  </div>
                  <div className={`p-5 rounded-[2rem] shadow-sm ${
                    msg.sender === 'user' 
                      ? 'bg-[#7b39fc] text-white rounded-tr-none' 
                      : 'bg-white border border-stone-100 text-[#2b2344] rounded-tl-none'
                  }`}>
                    <p className="text-[15px] leading-relaxed font-medium">{msg.text}</p>
                    {msg.emotion && (
                      <div className={`mt-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest ${msg.sender === 'user' ? 'text-white/60' : 'text-stone-400'}`}>
                        <Sparkles className="w-3 h-3" />
                        Feeling: {msg.emotion}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {voiceAnalysis && (
            <div className="flex justify-end mb-4">
              <div className="w-72">
                <VoiceEmotionPanel analysis={voiceAnalysis} />
              </div>
            </div>
          )}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white border border-stone-100 p-5 rounded-[2rem] rounded-tl-none flex items-center gap-3 shadow-sm">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-[#7b39fc] rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                  <div className="w-1.5 h-1.5 bg-[#7b39fc] rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-1.5 h-1.5 bg-[#7b39fc] rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
                <span className="text-xs text-stone-400 font-bold uppercase tracking-widest">EmpathAI is typing</span>
              </div>
            </div>
          )}

          {crisisAlert && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-red-50 border border-red-100 p-6 rounded-[2rem] flex gap-4 items-start shadow-sm"
            >
              <div className="bg-red-500 p-2 rounded-xl">
                <AlertTriangle className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-[15px] text-red-900 font-bold mb-3">{crisisAlert}</p>
                <a href="https://988lifeline.org/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 bg-red-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-red-700 transition-all shadow-lg shadow-red-500/20">
                  Get Help Now
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </motion.div>
          )}
        </div>

        <div className="relative mt-auto pt-4">
          <AnimatePresence>
            {showVoiceInput && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-2xl mb-4"
              >
                <VoiceInput onAnalysisComplete={handleVoiceAnalysisComplete} disabled={isTyping} />
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={(e) => handleSendMessage(e)} className="relative flex gap-3">
            <div className="relative flex-1 group">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={showVoiceInput ? "Speak now..." : "How are you feeling today?"}
                className="w-full bg-white border border-stone-200 rounded-[2rem] py-5 pl-8 pr-16 shadow-lg shadow-stone-200/20 focus:outline-none focus:ring-4 focus:ring-purple-500/5 focus:border-[#7b39fc] transition-all text-[#2b2344] font-medium"
              />
              <button
                type="submit"
                disabled={(!inputText.trim() && !voiceAnalysis) || isTyping}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-[#7b39fc] text-white p-3 rounded-2xl hover:bg-purple-600 transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20 active:scale-95"
              >
                <Send className="w-6 h-6" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowVoiceInput(!showVoiceInput)}
              className={`p-5 rounded-[2rem] transition-all shadow-lg active:scale-95 ${
                showVoiceInput 
                  ? 'bg-[#2b2344] text-white shadow-stone-900/20' 
                  : 'bg-white border border-stone-200 text-stone-400 hover:text-[#7b39fc] shadow-stone-200/20'
              }`}
            >
              <Mic className="w-7 h-7" />
            </button>
          </form>
          <p className="text-center text-[10px] text-stone-400 font-bold uppercase tracking-[0.2em] mt-4">
            EmpathAI+ v2.0 • Secure & Private
          </p>
        </div>
      </div>
    </div>
  );
};
