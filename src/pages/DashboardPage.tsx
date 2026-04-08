import React, { useEffect, useState } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { MoodEntry, ChatMessage, VoiceAnalysis } from '../types';
import { 
  analyzePersonality, 
  analyzeConversationInsights, 
  generateWeeklySummary 
} from '../services/geminiService';
import { Line, Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { 
  Brain, TrendingUp, Calendar, Sparkles, Loader2, 
  AlertTriangle, Activity, PieChart, BarChart3, 
  MessageSquare, ShieldAlert, Smile, Frown, Meh, Mic, Zap
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  BarChart as RechartsBarChart,
  Bar as RechartsBar,
  Cell
} from 'recharts';
import { motion } from 'motion/react';
import { format, subDays, isSameDay, startOfWeek, endOfWeek } from 'date-fns';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [moods, setMoods] = useState<MoodEntry[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [personality, setPersonality] = useState<any>(null);
  const [convInsights, setConvInsights] = useState<any>(null);
  const [weeklySummary, setWeeklySummary] = useState<string>('');
  const [voiceHistory, setVoiceHistory] = useState<VoiceAnalysis[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    // Fetch Moods
    const qMoods = query(
      collection(db, 'moods'),
      where('userId', '==', user.uid),
      orderBy('date', 'asc'),
      limit(30)
    );
    const unsubMoods = onSnapshot(qMoods, (snapshot) => {
      setMoods(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as MoodEntry[]);
    });

    // Fetch Chats for Analysis
    const qChats = query(
      collection(db, 'chats'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(50)
    );
    const unsubChats = onSnapshot(qChats, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as ChatMessage[]);
    });

    // Fetch Voice History
    const qVoice = query(
      collection(db, 'voice_history'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'asc'),
      limit(50)
    );
    const unsubVoice = onSnapshot(qVoice, (snapshot) => {
      setVoiceHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as unknown as VoiceAnalysis[]);
    });

    return () => {
      unsubMoods();
      unsubChats();
      unsubVoice();
    };
  }, [user]);

  useEffect(() => {
    if (moods.length > 3 && messages.length > 5 && loading) {
      runAdvancedAnalysis();
    }
  }, [moods, messages]);

  const runAdvancedAnalysis = async () => {
    try {
      const emotions = moods.slice(-10).map(m => m.dominantEmotion);
      const msgTexts = messages.slice(0, 20).map(m => m.text);
      
      const [pProfile, cInsights, wSummary] = await Promise.all([
        analyzePersonality(emotions, msgTexts),
        analyzeConversationInsights(msgTexts),
        generateWeeklySummary(moods.slice(-7))
      ]);

      setPersonality(pProfile);
      setConvInsights(cInsights);
      setWeeklySummary(wSummary);
    } catch (err) {
      console.error("Analysis error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickCheckin = async (emotion: string) => {
    if (!user) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    await addDoc(collection(db, 'moods'), {
      userId: user.uid,
      date: today,
      dominantEmotion: emotion,
      averageConfidence: 1.0,
      entryCount: 1,
      timestamp: serverTimestamp()
    });
  };

  const emotionToValue = (emotion: string) => {
    const map: Record<string, number> = {
      'happy': 5, 'neutral': 3, 'sad': 1, 'angry': 1, 'anxious': 2, 'overwhelmed': 2, 'lonely': 2
    };
    return map[emotion.toLowerCase()] || 3;
  };

  // 1. Emotion Distribution (Pie Chart)
  const emotionCounts = moods.reduce((acc: any, m) => {
    acc[m.dominantEmotion] = (acc[m.dominantEmotion] || 0) + 1;
    return acc;
  }, {});

  const pieData = {
    labels: Object.keys(emotionCounts),
    datasets: [{
      data: Object.values(emotionCounts),
      backgroundColor: ['#7b39fc', '#2b2344', '#a855f7', '#4c1d95', '#d8b4fe'],
      borderWidth: 0,
    }]
  };

  // 2. Trend Analysis (Line Chart)
  const lineData = {
    labels: moods.map(m => m.date),
    datasets: [{
      label: 'Emotion Level',
      data: moods.map(m => emotionToValue(m.dominantEmotion)),
      borderColor: '#7b39fc',
      backgroundColor: 'rgba(123, 57, 252, 0.05)',
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#7b39fc',
      pointBorderColor: '#fff',
      pointBorderWidth: 2,
      pointRadius: 4,
    }]
  };

  // 3. Voice Stress Analysis (Recharts)
  const voiceStressData = voiceHistory.map(v => ({
    time: v.timestamp ? format(v.timestamp.toDate(), 'HH:mm') : '',
    stress: Math.round(v.stressLevel * 100),
    energy: Math.round(v.energyLevel * 100)
  }));

  const voiceEmotionCounts = voiceHistory.reduce((acc: any, v) => {
    acc[v.emotion] = (acc[v.emotion] || 0) + 1;
    return acc;
  }, {});

  const voiceEmotionData = Object.entries(voiceEmotionCounts).map(([name, value]) => ({ name, value }));
  const COLORS = ['#7b39fc', '#2b2344', '#a855f7', '#4c1d95', '#d8b4fe'];

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-10 pb-24 font-sans">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#2b2344] tracking-tight">AI Intelligence Panel</h1>
          <p className="text-stone-500 mt-3 text-lg font-medium">Advanced behavioral analytics and personality profiling.</p>
        </div>
        
        {/* Daily Check-in Component */}
        <div className="bg-white p-5 rounded-[2rem] border border-stone-100 shadow-sm flex items-center gap-6">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Quick Check-in</span>
          <div className="flex gap-3">
            <button onClick={() => handleQuickCheckin('happy')} className="p-3 hover:bg-stone-50 rounded-2xl transition-all hover:scale-110"><Smile className="w-6 h-6 text-green-500" /></button>
            <button onClick={() => handleQuickCheckin('neutral')} className="p-3 hover:bg-stone-50 rounded-2xl transition-all hover:scale-110"><Meh className="w-6 h-6 text-stone-400" /></button>
            <button onClick={() => handleQuickCheckin('sad')} className="p-3 hover:bg-stone-50 rounded-2xl transition-all hover:scale-110"><Frown className="w-6 h-6 text-stone-600" /></button>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="h-[60vh] flex flex-col items-center justify-center gap-6">
          <div className="relative">
            <Loader2 className="w-12 h-12 animate-spin text-[#7b39fc]" />
            <div className="absolute inset-0 blur-xl bg-purple-500/20 animate-pulse"></div>
          </div>
          <p className="text-stone-500 font-bold tracking-widest uppercase text-xs animate-pulse">Synthesizing Intelligence Panel...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Row 1: Key Metrics & Risk Meter */}
          <div className="lg:col-span-4 space-y-8">
            {/* Personality Profile */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-50 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform"></div>
              
              <div className="relative z-10 flex items-center gap-3 mb-8">
                <div className="bg-purple-100 p-2 rounded-xl">
                  <Brain className="w-5 h-5 text-[#7b39fc]" />
                </div>
                <h2 className="text-xl font-bold text-[#2b2344]">Personality Profile</h2>
              </div>
              <div className="relative z-10 space-y-4">
                <div className="flex justify-between items-center p-4 bg-stone-50 rounded-2xl border border-stone-100/50">
                  <span className="text-sm font-bold text-stone-500 uppercase tracking-widest text-[10px]">Stress Level</span>
                  <span className={`text-[10px] font-bold uppercase px-3 py-1 rounded-full ${
                    personality?.stressLevel === 'high' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                  }`}>{personality?.stressLevel}</span>
                </div>
                <div className="flex justify-between items-center p-4 bg-stone-50 rounded-2xl border border-stone-100/50">
                  <span className="text-sm font-bold text-stone-500 uppercase tracking-widest text-[10px]">Positivity Score</span>
                  <span className="text-sm font-bold text-[#2b2344]">{Math.round(personality?.positivityScore * 100)}%</span>
                </div>
                <div className="flex justify-between items-center p-4 bg-stone-50 rounded-2xl border border-stone-100/50">
                  <span className="text-sm font-bold text-stone-500 uppercase tracking-widest text-[10px]">Stability</span>
                  <span className="text-sm font-bold text-[#2b2344] capitalize">{personality?.emotionalStability}</span>
                </div>
              </div>
            </div>

            {/* Risk Meter */}
            <div className="bg-[#2b2344] text-white p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/10 blur-[80px] rounded-full -ml-24 -mb-24"></div>
              
              <div className="relative z-10 flex items-center gap-3 mb-8">
                <div className="bg-white/10 p-2 rounded-xl">
                  <ShieldAlert className="w-5 h-5 text-purple-300" />
                </div>
                <h2 className="text-xl font-bold">Risk Meter</h2>
              </div>
              <div className="relative z-10 flex flex-col items-center gap-6">
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <div className={`absolute inset-0 rounded-full border-[10px] ${
                    personality?.riskLevel === 'high' ? 'border-red-500' : 
                    personality?.riskLevel === 'medium' ? 'border-amber-500' : 'border-emerald-500'
                  } opacity-20`}></div>
                  <div className={`absolute inset-0 rounded-full border-[10px] ${
                    personality?.riskLevel === 'high' ? 'border-red-500' : 
                    personality?.riskLevel === 'medium' ? 'border-amber-500' : 'border-emerald-500'
                  } border-t-transparent animate-spin-slow`}></div>
                  <div className="text-2xl font-bold uppercase tracking-widest text-white">{personality?.riskLevel}</div>
                </div>
                <p className="text-xs text-stone-400 text-center leading-relaxed font-medium px-4">
                  {personality?.riskReason || "No immediate risks detected. Continue your mindfulness practice."}
                </p>
              </div>
            </div>
          </div>

          {/* Row 1: Charts */}
          <div className="lg:col-span-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Emotion Distribution */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm">
                <div className="flex items-center gap-3 mb-8">
                  <div className="bg-stone-100 p-2 rounded-xl">
                    <PieChart className="w-5 h-5 text-stone-600" />
                  </div>
                  <h2 className="text-lg font-bold text-[#2b2344]">Emotion Distribution</h2>
                </div>
                <div className="h-[220px] flex items-center justify-center">
                  <Pie data={pieData} options={{ maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20, font: { size: 10, weight: 'bold' } } } } }} />
                </div>
              </div>

              {/* Conversation Insights */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm">
                <div className="flex items-center gap-3 mb-8">
                  <div className="bg-stone-100 p-2 rounded-xl">
                    <MessageSquare className="w-5 h-5 text-stone-600" />
                  </div>
                  <h2 className="text-lg font-bold text-[#2b2344]">Word Frequency</h2>
                </div>
                <div className="space-y-4">
                  {convInsights?.topWords.map((w: any, i: number) => (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-sm font-bold text-stone-600">{w.word}</span>
                      <div className="flex-1 mx-6 h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${(w.count / convInsights.topWords[0].count) * 100}%` }}
                          className="h-full bg-[#7b39fc] rounded-full shadow-sm"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">{w.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Trend Analysis */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm">
              <div className="flex items-center gap-3 mb-10">
                <div className="bg-stone-100 p-2 rounded-xl">
                  <TrendingUp className="w-5 h-5 text-stone-600" />
                </div>
                <h2 className="text-xl font-bold text-[#2b2344]">Trend Analysis</h2>
              </div>
              <div className="h-[320px]">
                <Line data={lineData} options={{ 
                  responsive: true, 
                  maintainAspectRatio: false,
                  scales: {
                    y: { grid: { display: false }, ticks: { font: { weight: 'bold', size: 10 } } },
                    x: { grid: { display: false }, ticks: { font: { weight: 'bold', size: 10 } } }
                  },
                  plugins: { legend: { display: false } }
                }} />
              </div>
            </div>

            {/* Voice Intelligence Dashboard */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Voice Stress History */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm">
                <div className="flex items-center gap-3 mb-8">
                  <div className="bg-stone-100 p-2 rounded-xl">
                    <Mic className="w-5 h-5 text-stone-600" />
                  </div>
                  <h2 className="text-lg font-bold text-[#2b2344]">Voice Stress History</h2>
                </div>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={voiceStressData}>
                      <defs>
                        <linearGradient id="colorStress" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorEnergy" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7b39fc" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#7b39fc" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f4" />
                      <XAxis dataKey="time" hide />
                      <YAxis hide domain={[0, 100]} />
                      <RechartsTooltip 
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }}
                      />
                      <Area type="monotone" dataKey="stress" stroke="#ef4444" fill="url(#colorStress)" strokeWidth={3} />
                      <Area type="monotone" dataKey="energy" stroke="#7b39fc" fill="url(#colorEnergy)" strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-6 mt-6">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Stress</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#7b39fc]"></div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Energy</span>
                  </div>
                </div>
              </div>

              {/* Voice Emotion Distribution */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm">
                <div className="flex items-center gap-3 mb-8">
                  <div className="bg-stone-100 p-2 rounded-xl">
                    <Zap className="w-5 h-5 text-stone-600" />
                  </div>
                  <h2 className="text-lg font-bold text-[#2b2344]">Vocal Tone Distribution</h2>
                </div>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsBarChart data={voiceEmotionData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f4" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#a8a29e' }} />
                      <YAxis hide />
                      <RechartsTooltip 
                        cursor={{ fill: '#fafaf9' }}
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                      />
                      <RechartsBar dataKey="value" radius={[10, 10, 0, 0]} barSize={30}>
                        {voiceEmotionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </RechartsBar>
                    </RechartsBarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Weekly Summary & Progress */}
          <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Weekly Summary */}
            <div className="lg:col-span-2 bg-stone-50 p-10 rounded-[2.5rem] border border-stone-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-[40px] rounded-full -mr-16 -mt-16"></div>
              
              <div className="relative z-10 flex items-center gap-3 mb-8">
                <div className="bg-white p-2 rounded-xl shadow-sm">
                  <Sparkles className="w-5 h-5 text-[#7b39fc]" />
                </div>
                <h2 className="text-xl font-bold text-[#2b2344]">Weekly Summary</h2>
              </div>
              <p className="relative z-10 text-[#2b2344] leading-relaxed italic text-xl font-medium">
                "{weeklySummary}"
              </p>
            </div>

            {/* Progress Tracker */}
            <div className="bg-white p-10 rounded-[2.5rem] border border-stone-100 shadow-sm flex flex-col justify-center items-center text-center group hover:border-[#7b39fc]/30 transition-all">
              <div className="bg-stone-50 p-4 rounded-[2rem] mb-6 group-hover:scale-110 transition-transform">
                <Activity className="w-10 h-10 text-[#7b39fc]" />
              </div>
              <h3 className="text-lg font-bold text-[#2b2344] mb-2">Progress Tracker</h3>
              <div className="text-4xl font-bold text-[#7b39fc] mb-2">+12%</div>
              <p className="text-[10px] text-stone-400 uppercase font-bold tracking-widest">Improvement vs Last Week</p>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
