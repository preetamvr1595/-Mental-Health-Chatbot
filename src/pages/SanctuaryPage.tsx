import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  limit,
  updateDoc,
  doc
} from 'firebase/firestore';
import { 
  CBTEntry, 
  Habit, 
  VentingMessage, 
  MoodEntry 
} from '../types';
import { 
  Wind, 
  Heart, 
  Sparkles, 
  Music, 
  Cloud, 
  Sun, 
  Leaf, 
  Plus, 
  Loader2,
  Mic,
  Brain,
  ShieldAlert,
  Flame,
  Trophy,
  PenTool,
  MessageCircle,
  Clock,
  Moon,
  Volume2,
  VolumeX,
  Palette,
  Smile,
  Frown,
  Meh,
  Zap,
  Coffee,
  Waves,
  Trees,
  CloudRain,
  ArrowRight,
  CheckCircle2,
  Circle,
  XCircle,
  AlertTriangle,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, startOfDay, endOfDay } from 'date-fns';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  AreaChart, 
  Area 
} from 'recharts';

export const SanctuaryPage: React.FC = () => {
  const { user, profile } = useAuth();
  
  // --- State Management ---
  const [activeTab, setActiveTab] = useState('home');
  const [mood, setMood] = useState<string | null>(null);
  const [moodIntensity, setMoodIntensity] = useState(5);
  const [moodColor, setMoodColor] = useState('#E6E6FA');
  const [moodHistory, setMoodHistory] = useState<MoodEntry[]>([]);
  
  const [journalText, setJournalText] = useState('');
  const [journalPrompt, setJournalPrompt] = useState('What made you feel good today?');
  const [isRecording, setIsRecording] = useState(false);
  
  const [cbt, setCbt] = useState({ negative: '', challenge: '', positive: '' });
  const [cbtHistory, setCbtHistory] = useState<CBTEntry[]>([]);
  
  const [breathingMode, setBreathingMode] = useState<'calm' | 'sleep'>('calm');
  const [breathingState, setBreathingState] = useState<'inhale' | 'hold' | 'exhale' | 'idle'>('idle');
  const [breathingTimer, setBreathingTimer] = useState(0);
  
  const [activeSound, setActiveSound] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  
  const [habits, setHabits] = useState<Habit[]>([]);
  const [streak, setStreak] = useState(7);
  
  const [ventingMessages, setVentingMessages] = useState<VentingMessage[]>([]);
  const [newVent, setNewVent] = useState('');
  
  const [pomodoroTime, setPomodoroTime] = useState(25 * 60);
  const [isPomodoroActive, setIsPomodoroActive] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // --- Data Fetching ---
  useEffect(() => {
    if (!user) return;

    // Mood History
    const qMoods = query(
      collection(db, 'moods'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(7)
    );
    const unsubMoods = onSnapshot(qMoods, (snapshot) => {
      setMoodHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as MoodEntry[]);
    });

    // CBT History
    const qCbt = query(
      collection(db, 'cbt'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(5)
    );
    const unsubCbt = onSnapshot(qCbt, (snapshot) => {
      setCbtHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as CBTEntry[]);
    });

    // Habits
    const today = format(new Date(), 'yyyy-MM-dd');
    const qHabits = query(
      collection(db, 'habits'),
      where('userId', '==', user.uid),
      where('date', '==', today)
    );
    const unsubHabits = onSnapshot(qHabits, (snapshot) => {
      const h = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Habit[];
      if (h.length === 0) {
        // Initialize default habits for today
        const defaults = ['Morning Meditation', 'Hydrate (2L)', 'Journal Entry', 'Digital Detox (1h)'];
        defaults.forEach(title => {
          addDoc(collection(db, 'habits'), {
            userId: user.uid,
            title,
            completed: false,
            date: today
          });
        });
      } else {
        setHabits(h);
      }
    });

    // Venting Space (Public-ish)
    const qVents = query(
      collection(db, 'vents'),
      orderBy('timestamp', 'desc'),
      limit(20)
    );
    const unsubVents = onSnapshot(qVents, (snapshot) => {
      setVentingMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as VentingMessage[]);
    });

    return () => {
      unsubMoods();
      unsubCbt();
      unsubHabits();
      unsubVents();
    };
  }, [user]);

  // --- Handlers ---
  const handleMoodSubmit = async () => {
    if (!user || !mood) return;
    await addDoc(collection(db, 'moods'), {
      userId: user.uid,
      dominantEmotion: mood,
      intensity: moodIntensity,
      color: moodColor,
      date: format(new Date(), 'yyyy-MM-dd'),
      timestamp: serverTimestamp()
    });
    setMood(null);
  };

  const handleCbtSubmit = async () => {
    if (!user || !cbt.negative || !cbt.challenge || !cbt.positive) return;
    await addDoc(collection(db, 'cbt'), {
      userId: user.uid,
      ...cbt,
      timestamp: serverTimestamp()
    });
    setCbt({ negative: '', challenge: '', positive: '' });
  };

  const toggleHabit = async (habit: Habit) => {
    if (!habit.id) return;
    await updateDoc(doc(db, 'habits', habit.id), {
      completed: !habit.completed
    });
  };

  const handleVentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVent.trim()) return;
    await addDoc(collection(db, 'vents'), {
      text: newVent,
      timestamp: serverTimestamp()
    });
    setNewVent('');
  };

  // --- Breathing Logic ---
  useEffect(() => {
    let interval: any;
    if (breathingState !== 'idle') {
      interval = setInterval(() => {
        setBreathingTimer(prev => {
          if (prev <= 1) {
            if (breathingState === 'inhale') {
              const next = breathingMode === 'calm' ? 'hold' : 'hold';
              setBreathingState(next);
              return breathingMode === 'calm' ? 4 : 7;
            } else if (breathingState === 'hold') {
              setBreathingState('exhale');
              return breathingMode === 'calm' ? 4 : 8;
            } else {
              setBreathingState('inhale');
              return 4;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [breathingState, breathingMode]);

  // --- Pomodoro Logic ---
  useEffect(() => {
    let interval: any;
    if (isPomodoroActive && pomodoroTime > 0) {
      interval = setInterval(() => {
        setPomodoroTime(prev => prev - 1);
      }, 1000);
    } else if (pomodoroTime === 0) {
      setIsPomodoroActive(false);
      // Play sound or notification
    }
    return () => clearInterval(interval);
  }, [isPomodoroActive, pomodoroTime]);

  // --- Drawing Logic ---
  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.beginPath();
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : (e as React.MouseEvent).clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : (e as React.MouseEvent).clientY - rect.top;

    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = moodColor;
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // --- Render Helpers ---
  const renderMoodTracker = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6 relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-50 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform"></div>
      
      <div className="relative z-10 flex items-center gap-3">
        <div className="bg-purple-100 p-2 rounded-xl">
          <Smile className="w-6 h-6 text-[#7b39fc]" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">How are you feeling?</h2>
      </div>
      
      <div className="relative z-10 grid grid-cols-3 gap-3">
        {[
          { icon: Smile, label: 'happy', color: 'text-green-500', bg: 'bg-green-50' },
          { icon: Meh, label: 'calm', color: 'text-blue-500', bg: 'bg-blue-50' },
          { icon: Frown, label: 'sad', color: 'text-stone-500', bg: 'bg-stone-50' },
          { icon: Zap, label: 'anxious', color: 'text-amber-500', bg: 'bg-amber-50' },
          { icon: Flame, label: 'angry', color: 'text-red-500', bg: 'bg-red-50' },
          { icon: Moon, label: 'tired', color: 'text-indigo-500', bg: 'bg-indigo-50' }
        ].map((m) => (
          <button
            key={m.label}
            onClick={() => setMood(m.label)}
            className={`flex flex-col items-center gap-2 p-4 rounded-2xl transition-all ${
              mood === m.label 
                ? 'bg-[#2b2344] text-white shadow-lg scale-105' 
                : `${m.bg} hover:bg-white border border-transparent hover:border-stone-100`
            }`}
          >
            <m.icon className={`w-8 h-8 ${mood === m.label ? 'text-white' : m.color}`} />
            <span className={`text-[10px] font-bold uppercase tracking-widest ${mood === m.label ? 'text-white/60' : 'text-stone-500'}`}>{m.label}</span>
          </button>
        ))}
      </div>

      <div className="relative z-10 space-y-4">
        <div className="flex justify-between text-xs font-bold text-stone-400 uppercase tracking-widest">
          <span>Intensity</span>
          <span className="text-[#7b39fc]">{moodIntensity}/10</span>
        </div>
        <input 
          type="range" min="1" max="10" 
          value={moodIntensity} 
          onChange={(e) => setMoodIntensity(parseInt(e.target.value))}
          className="w-full h-2 bg-stone-100 rounded-lg appearance-none cursor-pointer accent-[#7b39fc]"
        />
      </div>

      <div className="relative z-10 flex items-center gap-4">
        <div className="flex-1 h-12 rounded-2xl border border-stone-100 flex items-center px-4 gap-3 bg-stone-50">
          <Palette className="w-4 h-4 text-stone-400" />
          <input 
            type="color" 
            value={moodColor} 
            onChange={(e) => setMoodColor(e.target.value)}
            className="w-full h-8 bg-transparent border-none cursor-pointer"
          />
        </div>
        <button 
          onClick={handleMoodSubmit}
          disabled={!mood}
          className="bg-[#7b39fc] text-white px-8 py-4 rounded-2xl font-bold hover:bg-purple-600 transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20 active:scale-95"
        >
          Check-in
        </button>
      </div>

      {/* Mood Graph */}
      <div className="relative z-10 pt-6 border-t border-stone-100">
        <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-4">Mood Trends</p>
        <div className="h-24 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={moodHistory.map(m => ({ intensity: m.intensity || 5, date: m.date }))}>
              <defs>
                <linearGradient id="colorIntensity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7b39fc" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#7b39fc" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="intensity" stroke="#7b39fc" fill="url(#colorIntensity)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );

  const renderAIInsights = () => (
    <div className="bg-[#2b2344] text-white p-8 rounded-[2.5rem] shadow-2xl space-y-6 relative overflow-hidden">
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/10 blur-[80px] rounded-full -ml-24 -mb-24"></div>
      
      <div className="relative z-10 flex items-center gap-3">
        <div className="bg-white/10 p-2 rounded-xl">
          <Sparkles className="w-6 h-6 text-amber-400" />
        </div>
        <h2 className="text-xl font-bold">AI Emotional Insights</h2>
      </div>
      <div className="relative z-10 space-y-5">
        <div className="p-5 bg-white/5 rounded-2xl border border-white/5 backdrop-blur-sm">
          <p className="text-[15px] text-white/80 leading-relaxed italic font-medium">
            "Your mood has been improving over the last 3 days. Engaging in more creative activities seems to correlate with higher energy levels."
          </p>
        </div>
        <div className="flex gap-3">
          <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-4 py-1.5 rounded-full uppercase tracking-widest border border-emerald-500/20">Improving</span>
          <span className="bg-blue-500/20 text-blue-400 text-[10px] font-bold px-4 py-1.5 rounded-full uppercase tracking-widest border border-blue-500/20">Stable</span>
        </div>
      </div>
    </div>
  );

  const renderBreathing = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm flex flex-col items-center text-center space-y-8 relative overflow-hidden group">
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-50 rounded-full -ml-16 -mb-16 group-hover:scale-110 transition-transform"></div>
      
      <div className="relative z-10 flex items-center gap-3">
        <div className="bg-blue-100 p-2 rounded-xl">
          <Wind className="w-6 h-6 text-blue-500" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">Breathing</h2>
      </div>

      <div className="relative z-10 flex gap-2 bg-stone-50 p-1.5 rounded-2xl border border-stone-100">
        <button 
          onClick={() => setBreathingMode('calm')}
          className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${breathingMode === 'calm' ? 'bg-white text-[#7b39fc] shadow-md' : 'text-stone-400 hover:text-stone-600'}`}
        >
          Calm (4-4-4)
        </button>
        <button 
          onClick={() => setBreathingMode('sleep')}
          className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${breathingMode === 'sleep' ? 'bg-white text-[#7b39fc] shadow-md' : 'text-stone-400 hover:text-stone-600'}`}
        >
          Sleep (4-7-8)
        </button>
      </div>
      
      <div className="relative w-56 h-56 flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={breathingState}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ 
              scale: breathingState === 'inhale' ? 1.6 : breathingState === 'exhale' ? 0.8 : 1.2,
              opacity: 1 
            }}
            transition={{ duration: breathingState === 'inhale' ? 4 : breathingState === 'hold' ? (breathingMode === 'calm' ? 4 : 7) : (breathingMode === 'calm' ? 4 : 8), ease: "easeInOut" }}
            className={`absolute inset-0 rounded-full shadow-inner ${
              breathingState === 'inhale' ? 'bg-blue-500/10' : 
              breathingState === 'hold' ? 'bg-blue-400/10' : 
              breathingState === 'exhale' ? 'bg-blue-600/10' : 'bg-stone-50'
            }`}
          />
        </AnimatePresence>
        <div className="relative z-10 flex flex-col items-center">
          <span className="text-3xl font-bold text-[#2b2344] capitalize tracking-tight">{breathingState === 'idle' ? 'Ready?' : breathingState}</span>
          {breathingState !== 'idle' && (
            <div className="mt-2 bg-white px-4 py-1 rounded-full shadow-sm border border-stone-100">
              <span className="text-[#7b39fc] font-mono font-bold text-lg">{breathingTimer}s</span>
            </div>
          )}
        </div>
      </div>

      <button 
        onClick={() => setBreathingState(breathingState === 'idle' ? 'inhale' : 'idle')}
        className={`relative z-10 w-full py-5 rounded-[2rem] font-bold transition-all shadow-lg active:scale-95 ${
          breathingState === 'idle' 
            ? 'bg-[#7b39fc] text-white hover:bg-purple-600 shadow-purple-500/20' 
            : 'bg-white text-[#7b39fc] border border-stone-200 shadow-stone-200/20'
        }`}
      >
        {breathingState === 'idle' ? 'Start Session' : 'End Session'}
      </button>
    </div>
  );

  const renderCBT = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center gap-3">
        <div className="bg-emerald-100 p-2 rounded-xl">
          <Brain className="w-6 h-6 text-emerald-500" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">Thought Reframing</h2>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Negative Thought</label>
          <textarea 
            value={cbt.negative}
            onChange={(e) => setCbt({...cbt, negative: e.target.value})}
            placeholder="What's on your mind?"
            className="w-full bg-stone-50 border border-stone-100 rounded-2xl p-5 text-[14px] focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all h-24 resize-none font-medium"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">The Challenge</label>
          <textarea 
            value={cbt.challenge}
            onChange={(e) => setCbt({...cbt, challenge: e.target.value})}
            placeholder="Is there evidence for this?"
            className="w-full bg-stone-50 border border-stone-100 rounded-2xl p-5 text-[14px] focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all h-24 resize-none font-medium"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Positive Reframe</label>
          <textarea 
            value={cbt.positive}
            onChange={(e) => setCbt({...cbt, positive: e.target.value})}
            placeholder="A more balanced perspective..."
            className="w-full bg-stone-50 border border-stone-100 rounded-2xl p-5 text-[14px] focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all h-24 resize-none font-medium"
          />
        </div>
        <button 
          onClick={handleCbtSubmit}
          className="w-full bg-emerald-500 text-white py-5 rounded-2xl font-bold hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
        >
          Save Reframe
        </button>
      </div>
    </div>
  );

  const renderHabits = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-stone-100 p-2 rounded-xl">
            <CheckCircle2 className="w-6 h-6 text-stone-600" />
          </div>
          <h2 className="text-xl font-bold text-[#2b2344]">Daily Routine</h2>
        </div>
        <div className="flex items-center gap-1 bg-stone-50 px-3 py-1 rounded-full border border-stone-100">
          <Flame className="w-4 h-4 text-orange-500" />
          <span className="text-[10px] font-bold text-stone-600 uppercase tracking-widest">{streak} Day Streak</span>
        </div>
      </div>

      <div className="space-y-3">
        {habits.map((habit) => (
          <button
            key={habit.id}
            onClick={() => toggleHabit(habit)}
            className={`w-full flex items-center justify-between p-5 rounded-2xl transition-all ${
              habit.completed 
                ? 'bg-stone-50 text-stone-400' 
                : 'bg-white text-[#2b2344] shadow-sm border border-stone-100 hover:shadow-md hover:border-[#7b39fc]/30'
            }`}
          >
            <div className="flex items-center gap-4">
              {habit.completed 
                ? <CheckCircle2 className="w-6 h-6 text-green-500" /> 
                : <Circle className="w-6 h-6 text-stone-200 group-hover:text-[#7b39fc]" />}
              <span className={`text-[15px] font-semibold ${habit.completed ? 'line-through opacity-50' : ''}`}>{habit.title}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="pt-6 border-t border-stone-100">
        <div className="flex justify-between items-center mb-3">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Daily Progress</span>
          <span className="text-xs font-bold text-[#7b39fc]">
            {Math.round((habits.filter(h => h.completed).length / habits.length) * 100)}%
          </span>
        </div>
        <div className="h-2.5 w-full bg-stone-100 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${(habits.filter(h => h.completed).length / habits.length) * 100}%` }}
            className="h-full bg-[#7b39fc] rounded-full shadow-lg shadow-purple-500/20"
          />
        </div>
      </div>
    </div>
  );

  const renderAudio = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-stone-100 p-2 rounded-xl">
            <Music className="w-6 h-6 text-stone-600" />
          </div>
          <h2 className="text-xl font-bold text-[#2b2344]">Soundscapes</h2>
        </div>
        <button onClick={() => setIsMuted(!isMuted)} className="text-stone-400 hover:text-[#7b39fc] transition-colors">
          {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {[
          { id: 'rain', label: 'Rainfall', icon: CloudRain, color: 'text-blue-500', bg: 'bg-blue-50' },
          { id: 'forest', label: 'Forest', icon: Trees, color: 'text-emerald-500', bg: 'bg-emerald-50' },
          { id: 'waves', label: 'Ocean', icon: Waves, color: 'text-cyan-500', bg: 'bg-cyan-50' },
          { id: 'focus', label: 'Binaural', icon: Zap, color: 'text-purple-500', bg: 'bg-purple-50' },
        ].map(sound => (
          <button
            key={sound.id}
            onClick={() => setActiveSound(activeSound === sound.id ? null : sound.id)}
            className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3 shadow-sm active:scale-95 ${
              activeSound === sound.id 
                ? 'bg-[#2b2344] border-[#2b2344] text-white shadow-stone-900/20' 
                : `${sound.bg} border-transparent hover:border-stone-200 ${sound.color}`
            }`}
          >
            <sound.icon className="w-8 h-8" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{sound.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderVenting = () => (
    <div className="bg-[#2b2344] text-white p-8 rounded-[2.5rem] shadow-2xl space-y-6 h-[500px] flex flex-col relative overflow-hidden">
      <div className="absolute top-0 right-0 w-48 h-48 bg-purple-500/10 blur-[80px] rounded-full -mr-24 -mt-24"></div>
      
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-white/10 p-2 rounded-xl">
            <MessageCircle className="w-6 h-6 text-purple-300" />
          </div>
          <h2 className="text-xl font-bold">Anonymous Venting</h2>
        </div>
        <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">12 Online</span>
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-hide">
        {ventingMessages.map((vent) => (
          <motion.div 
            key={vent.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 p-5 rounded-2xl border border-white/5 hover:bg-white/10 transition-all"
          >
            <p className="text-[15px] text-white/80 leading-relaxed font-medium">{vent.text}</p>
            <div className="flex items-center gap-2 mt-3">
              <Clock className="w-3 h-3 text-white/30" />
              <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest">
                {vent.timestamp ? format(vent.timestamp.toDate(), 'h:mm a') : 'Just now'}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      <form onSubmit={handleVentSubmit} className="relative z-10 mt-4">
        <input 
          type="text" 
          value={newVent}
          onChange={(e) => setNewVent(e.target.value)}
          placeholder="Release your thoughts..."
          className="w-full bg-white/10 border border-white/10 rounded-[2rem] py-5 pl-8 pr-16 text-[15px] focus:outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-500/10 transition-all text-white placeholder:text-white/30 font-medium"
        />
        <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 bg-white text-[#2b2344] p-3 rounded-2xl hover:bg-purple-50 transition-all shadow-lg active:scale-95">
          <ArrowRight className="w-6 h-6" />
        </button>
      </form>
    </div>
  );

  const renderPomodoro = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm flex flex-col items-center text-center space-y-6">
      <div className="flex items-center gap-3">
        <div className="bg-stone-100 p-2 rounded-xl">
          <Clock className="w-6 h-6 text-stone-600" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">Focus Timer</h2>
      </div>

      <div className="text-6xl font-mono font-bold text-[#2b2344] tracking-tighter">
        {Math.floor(pomodoroTime / 60)}:{(pomodoroTime % 60).toString().padStart(2, '0')}
      </div>

      <div className="flex gap-3 w-full">
        <button 
          onClick={() => setIsPomodoroActive(!isPomodoroActive)}
          className={`flex-1 py-4 rounded-2xl font-bold transition-all shadow-lg active:scale-95 ${
            isPomodoroActive 
              ? 'bg-stone-100 text-stone-600 shadow-stone-200/20' 
              : 'bg-[#2b2344] text-white hover:bg-stone-800 shadow-stone-900/20'
          }`}
        >
          {isPomodoroActive ? 'Pause' : 'Start Focus'}
        </button>
        <button 
          onClick={() => { setPomodoroTime(25 * 60); setIsPomodoroActive(false); }}
          className="p-4 bg-stone-50 text-stone-400 rounded-2xl hover:bg-stone-100 hover:text-stone-600 transition-all active:scale-95"
        >
          Reset
        </button>
      </div>
    </div>
  );

  const renderCreative = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-stone-100 p-2 rounded-xl">
            <PenTool className="w-6 h-6 text-stone-600" />
          </div>
          <h2 className="text-xl font-bold text-[#2b2344]">Creative Expression</h2>
        </div>
        <button onClick={clearCanvas} className="text-stone-400 hover:text-red-500 text-[10px] font-bold uppercase tracking-widest transition-colors">
          Clear
        </button>
      </div>

      <div className="relative aspect-video bg-stone-50 rounded-3xl overflow-hidden border border-stone-100 cursor-crosshair shadow-inner">
        <canvas
          ref={canvasRef}
          width={800}
          height={450}
          onMouseDown={startDrawing}
          onMouseUp={stopDrawing}
          onMouseMove={draw}
          onTouchStart={startDrawing}
          onTouchEnd={stopDrawing}
          onTouchMove={draw}
          className="w-full h-full"
        />
        <div className="absolute bottom-4 right-4 flex gap-2 bg-white/80 backdrop-blur-md p-2 rounded-2xl border border-stone-100 shadow-sm">
          {['#7b39fc', '#2b2344', '#10b981', '#ef4444'].map(c => (
            <button 
              key={c}
              onClick={() => setMoodColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition-all ${moodColor === c ? 'border-stone-900 scale-110' : 'border-transparent hover:scale-105'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      
      <div className="pt-4 border-t border-stone-100 space-y-3">
        <button className="w-full flex items-center justify-between p-4 bg-stone-50 rounded-2xl hover:bg-stone-100 transition-all group">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-stone-400 group-hover:text-[#7b39fc] transition-colors" />
            <span className="text-sm font-bold text-stone-700">Write a letter to yourself</span>
          </div>
          <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-[#7b39fc] transition-all" />
        </button>
        <button className="w-full flex items-center justify-between p-4 bg-stone-50 rounded-2xl hover:bg-stone-100 transition-all group">
          <div className="flex items-center gap-3">
            <Music className="w-5 h-5 text-stone-400 group-hover:text-[#7b39fc] transition-colors" />
            <span className="text-sm font-bold text-stone-700">Music-to-mood generator</span>
          </div>
          <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-[#7b39fc] transition-all" />
        </button>
      </div>
    </div>
  );

  const renderAICompanion = () => (
    <div className="bg-gradient-to-br from-[#7b39fc] to-[#2b2344] text-white p-8 rounded-[2.5rem] shadow-2xl space-y-6 relative overflow-hidden group">
      <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 blur-[60px] rounded-full -mr-24 -mt-24 group-hover:scale-110 transition-transform"></div>
      
      <div className="relative z-10 flex items-center gap-3">
        <div className="bg-white/10 p-2 rounded-xl">
          <Sparkles className="w-6 h-6 text-amber-300" />
        </div>
        <h2 className="text-xl font-bold">AI Companion</h2>
      </div>
      <p className="relative z-10 text-[15px] text-purple-100 leading-relaxed font-medium">
        Your empathetic AI therapist is here to listen and support you 24/7.
      </p>
      <button className="relative z-10 w-full bg-white text-[#7b39fc] py-5 rounded-2xl font-bold hover:bg-purple-50 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95">
        <MessageCircle className="w-5 h-5" />
        Start Empathetic Chat
      </button>
    </div>
  );

  const renderBadges = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center gap-3">
        <div className="bg-amber-50 p-2 rounded-xl">
          <Trophy className="w-6 h-6 text-amber-500" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">Achievements</h2>
      </div>
      <div className="flex gap-5 overflow-x-auto pb-4 scrollbar-hide">
        {[
          { icon: Wind, label: 'Calm Master', color: 'bg-blue-50 text-blue-500' },
          { icon: Flame, label: '7-Day Streak', color: 'bg-orange-50 text-orange-500' },
          { icon: Heart, label: 'Self-Love', color: 'bg-rose-50 text-rose-500' },
          { icon: Brain, label: 'Mindful', color: 'bg-purple-50 text-purple-500' }
        ].map((badge, i) => (
          <div key={i} className="flex flex-col items-center gap-3 min-w-[90px] group cursor-pointer">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm transition-all group-hover:scale-110 group-hover:shadow-md ${badge.color}`}>
              <badge.icon className="w-7 h-7" />
            </div>
            <span className="text-[9px] font-bold uppercase tracking-widest text-stone-400 text-center group-hover:text-[#2b2344] transition-colors">{badge.label}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSmartJournal = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-blue-100 p-2 rounded-xl">
            <BookOpen className="w-6 h-6 text-blue-500" />
          </div>
          <h2 className="text-xl font-bold text-[#2b2344]">Smart Journal</h2>
        </div>
        <button 
          onClick={() => setIsRecording(!isRecording)}
          className={`p-3 rounded-xl transition-all shadow-sm ${isRecording ? 'bg-red-500 text-white animate-pulse shadow-red-500/20' : 'bg-blue-50 text-blue-500 hover:bg-blue-100'}`}
        >
          <Mic className="w-5 h-5" />
        </button>
      </div>

      <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100/50">
        <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-2">Guided Prompt</p>
        <p className="text-[15px] text-[#2b2344] font-semibold italic leading-relaxed">"{journalPrompt}"</p>
      </div>

      <textarea 
        value={journalText}
        onChange={(e) => setJournalText(e.target.value)}
        placeholder="Write your heart out..."
        className="w-full bg-stone-50 border border-stone-100 rounded-2xl p-6 text-[15px] focus:outline-none focus:border-[#7b39fc] focus:ring-4 focus:ring-purple-500/5 transition-all h-40 resize-none font-medium"
      />

      <div className="flex gap-3">
        <button className="flex-1 bg-[#7b39fc] text-white py-4 rounded-2xl font-bold hover:bg-purple-600 transition-all shadow-lg shadow-purple-500/20 active:scale-95">
          Save Entry
        </button>
        <button 
          onClick={() => setJournalPrompt(journalPrompt === 'What made you feel good today?' ? 'What is bothering you?' : 'What made you feel today?')}
          className="p-4 bg-white text-[#7b39fc] border border-stone-100 rounded-2xl hover:bg-stone-50 transition-all shadow-sm active:scale-95"
        >
          <Sparkles className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  const renderGrounding = () => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-6">
      <div className="flex items-center gap-3">
        <div className="bg-emerald-50 p-2 rounded-xl">
          <Leaf className="w-6 h-6 text-emerald-500" />
        </div>
        <h2 className="text-xl font-bold text-[#2b2344]">5-4-3-2-1 Grounding</h2>
      </div>
      
      <div className="grid grid-cols-1 gap-3">
        {[
          { n: 5, t: 'Things you can see', c: 'bg-emerald-50/50', tc: 'text-emerald-600' },
          { n: 4, t: 'Things you can touch', c: 'bg-emerald-100/30', tc: 'text-emerald-700' },
          { n: 3, t: 'Things you can hear', c: 'bg-emerald-200/20', tc: 'text-emerald-800' },
          { n: 2, t: 'Things you can smell', c: 'bg-emerald-300/10', tc: 'text-emerald-900' },
          { n: 1, t: 'Thing you can taste', c: 'bg-emerald-400/5', tc: 'text-emerald-950' }
        ].map((step) => (
          <div key={step.n} className={`flex items-center gap-5 p-5 rounded-2xl border border-transparent hover:border-emerald-100 transition-all ${step.c}`}>
            <span className={`text-2xl font-bold ${step.tc}`}>{step.n}</span>
            <span className="text-[15px] font-semibold text-[#2b2344]">{step.t}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSOS = () => (
    <div className="bg-red-50 p-8 rounded-[2.5rem] border border-red-100 shadow-sm flex flex-col items-center text-center space-y-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-32 h-32 bg-red-500/5 blur-[40px] rounded-full -ml-16 -mt-16"></div>
      
      <div className="bg-red-500 p-4 rounded-2xl shadow-lg shadow-red-500/20 relative z-10">
        <ShieldAlert className="w-10 h-10 text-white" />
      </div>
      <div className="relative z-10">
        <h2 className="text-xl font-bold text-red-900 mb-2">Need Urgent Help?</h2>
        <p className="text-[14px] text-red-700 leading-relaxed font-medium">
          If you are in immediate danger or experiencing a crisis, please reach out to professional help.
        </p>
      </div>
      <div className="flex gap-3 w-full relative z-10">
        <a 
          href="tel:988" 
          className="flex-1 bg-red-600 text-white py-5 rounded-2xl font-bold hover:bg-red-700 transition-all flex items-center justify-center gap-3 shadow-lg shadow-red-500/20 active:scale-95"
        >
          Call 988
        </a>
        <button className="flex-1 bg-white text-red-600 border border-red-200 py-5 rounded-2xl font-bold hover:bg-red-50 transition-all active:scale-95">
          Local Help
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#fafafa] font-sans">
      {/* Graphical Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-200/20 blur-[120px] rounded-full z-0 animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-200/20 blur-[120px] rounded-full z-0 animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="relative z-10 max-w-7xl mx-auto p-6 space-y-10 pb-32 overflow-y-auto h-full scrollbar-hide">
        {/* Top Section: Greeting & Status */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <h1 className="text-4xl font-bold text-[#2b2344] tracking-tight">
              Hello, {profile?.displayName || 'Friend'}
            </h1>
            <p className="text-stone-500 text-lg font-medium">Welcome to your Sanctuary. You are safe here.</p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="bg-white p-4 rounded-2xl border border-stone-100 shadow-sm flex items-center gap-4">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Daily Goal</span>
                <span className="text-sm font-bold text-[#2b2344]">75% Complete</span>
              </div>
              <div className="w-12 h-12 rounded-full border-4 border-[#7b39fc] border-t-stone-100 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-[#7b39fc]" />
              </div>
            </div>
            <button 
              onClick={() => setActiveTab('sos')}
              className="bg-red-500 text-white p-4 rounded-2xl shadow-lg shadow-red-500/20 hover:bg-red-600 transition-all animate-pulse"
            >
              <ShieldAlert className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* Main Feature Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Column 1: Core Tracking & Breathing */}
          <div className="lg:col-span-4 space-y-8">
            {renderMoodTracker()}
            {renderSmartJournal()}
            {renderBreathing()}
            {renderPomodoro()}
          </div>

          {/* Column 2: Therapy & Routine */}
          <div className="lg:col-span-4 space-y-8">
            {renderCBT()}
            {renderGrounding()}
            {renderHabits()}
            {renderAudio()}
          </div>

          {/* Column 3: Creative & Social */}
          <div className="lg:col-span-4 space-y-8">
            {renderAICompanion()}
            {renderAIInsights()}
            {renderBadges()}
            {renderVenting()}
            {renderCreative()}
            {renderSOS()}
          </div>

        </div>

        {/* Bottom Navigation (Floating) */}
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur-xl border border-stone-100 px-8 py-5 rounded-[2.5rem] shadow-2xl flex items-center gap-10 z-50">
          {[
            { id: 'home', icon: Sun, label: 'Home' },
            { id: 'mood', icon: Smile, label: 'Mood' },
            { id: 'journal', icon: BookOpen, label: 'Journal' },
            { id: 'insights', icon: Brain, label: 'Insights' },
            { id: 'sos', icon: ShieldAlert, label: 'Help' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1.5 transition-all ${
                activeTab === tab.id ? 'text-[#7b39fc] scale-110' : 'text-stone-400 hover:text-[#2b2344]'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className="text-[9px] font-bold uppercase tracking-widest">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
