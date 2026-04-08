import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { VoiceAnalysis } from '../types';
import { GoogleGenAI } from "@google/genai";
import { 
  Mic, 
  Square, 
  Upload, 
  Activity, 
  Zap, 
  TrendingUp, 
  Brain, 
  Settings, 
  History,
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { format } from 'date-fns';

export const VoiceEmotionDashboard: React.FC = () => {
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<VoiceAnalysis | null>(null);
  const [history, setHistory] = useState<VoiceAnalysis[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState({
    featureExtraction: 'active',
    emotionClassification: 'active',
    textSentiment: 'active'
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'voice_history'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as unknown as VoiceAnalysis[];
      setHistory(data.reverse());
    });

    return () => unsubscribe();
  }, [user]);

  const startRecording = async () => {
    console.log('Attempting to start recording...');
    try {
      setError(null);
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Your browser does not support audio recording.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('Microphone stream acquired.');
      
      // Setup Visualizer
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;
      drawWaveform();

      // Detect supported mime type
      let mimeType = '';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        mimeType = 'audio/ogg;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      }

      const options = mimeType ? { mimeType } : {};
      console.log('Using MediaRecorder options:', options);

      mediaRecorderRef.current = new MediaRecorder(stream, options);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        console.log('Recording stopped. Chunks collected:', audioChunksRef.current.length);
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/wav' });
        analyzeAudio(audioBlob);
      };

      mediaRecorderRef.current.start(1000); // Collect data in 1s chunks
      setIsRecording(true);
      console.log('Recording started successfully.');
    } catch (err: any) {
      const msg = err.message || 'Microphone access denied or not supported.';
      setError(msg);
      console.error('Recording error:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      setIsRecording(false);
    }
  };

  const drawWaveform = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      if (!analyserRef.current) return;
      animationFrameRef.current = requestAnimationFrame(draw);
      analyserRef.current.getByteTimeDomainData(dataArray);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#7b39fc';
      ctx.beginPath();

      const sliceWidth = canvas.width * 1.0 / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = v * canvas.height / 2;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);

        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };

    draw();
  };

  const analyzeAudio = async (blob: Blob) => {
    console.log('Starting audio analysis...', blob.type, blob.size);
    setIsAnalyzing(true);
    setModelStatus(prev => ({ ...prev, featureExtraction: 'loading', emotionClassification: 'loading' }));
    
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64String = (reader.result as string).split(',')[1];
          resolve(base64String);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(blob);
      const base64Data = await base64Promise;
      console.log('Audio converted to base64, length:', base64Data.length);

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      if (!process.env.GEMINI_API_KEY) {
        throw new Error('Gemini API key is missing. Please check your environment variables.');
      }

      const prompt = `Analyze the emotional content of this audio. 
      Extract the following features:
      1. Primary Emotion (e.g., happy, sad, anxious, angry, neutral, calm)
      2. Tone (e.g., calm, stressed, energetic, flat)
      3. Energy Level (0.0 to 1.0)
      4. Stress Level (0.0 to 1.0)
      5. Confidence Score (0.0 to 1.0)
      6. Estimated Pitch in Hz (number)
      7. Estimated Speech Rate in words per minute (number)
      8. Spectral Centroid (estimated value)
      9. Zero Crossing Rate (estimated value)
      10. MFCC (array of 13 numbers)

      Return the result in JSON format with these exact keys: 
      emotion, tone, energyLevel, stressLevel, confidence, pitch, speechRate, spectralCentroid, zeroCrossingRate, mfcc.`;

      console.log('Sending request to Gemini AI Engine...');
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: base64Data,
                mimeType: blob.type.split(';')[0] || 'audio/webm'
              }
            }
          ]
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      console.log('Gemini AI Engine response received.');
      const result = JSON.parse(response.text || '{}');
      console.log('Analysis result:', result);
      setAnalysis(result);
      
      if (user) {
        await addDoc(collection(db, 'voice_history'), {
          ...result,
          userId: user.uid,
          timestamp: serverTimestamp()
        });
      }
      
      setModelStatus({
        featureExtraction: 'active',
        emotionClassification: 'active',
        textSentiment: 'active'
      });
    } catch (err: any) {
      console.error('AI Analysis error:', err);
      setError(err.message || 'Analysis failed. Please try again.');
      setModelStatus({
        featureExtraction: 'failed',
        emotionClassification: 'failed',
        textSentiment: 'active'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) analyzeAudio(file);
  };

  const timelineData = history.map(h => ({
    time: h.timestamp ? format(h.timestamp.toDate(), 'HH:mm') : '',
    stress: Math.round(h.stressLevel * 100),
    energy: Math.round(h.energyLevel * 100),
    pitch: h.pitch || 0
  }));

  const COLORS = ['#1c1917', '#44403c', '#78716c', '#a8a29e', '#d6d3d1'];

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-10 pb-24 font-sans">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#2b2344] tracking-tight">Voice Emotion AI</h1>
          <p className="text-stone-500 mt-3 text-lg font-medium">Real-time vocal biomarker analysis & behavior control.</p>
        </div>
        <div className="flex gap-3">
          <div className="flex items-center gap-3 bg-white border border-stone-100 px-5 py-3 rounded-2xl shadow-sm">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Real-time Engine Active</span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Input & Status */}
        <div className="lg:col-span-4 space-y-8">
          {/* Voice Input Section */}
          <section className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-50 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform"></div>
            
            <div className="relative z-10 flex items-center gap-3">
              <div className="bg-purple-100 p-2 rounded-xl">
                <Mic className="w-5 h-5 text-[#7b39fc]" />
              </div>
              <h2 className="text-xl font-bold text-[#2b2344]">Voice Input</h2>
            </div>

            <div className="relative z-10 space-y-6">
              {error && (
                <div className="bg-red-50 border border-red-100 p-5 rounded-[2rem] space-y-3">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
                    <p className="text-sm font-bold text-red-600">Voice AI Error</p>
                  </div>
                  <p className="text-xs text-red-500/80 leading-relaxed font-medium">
                    {error.includes('Permission denied') ? (
                      <>
                        It looks like your browser blocked the microphone. 
                        <br /><br />
                        <span className="font-bold text-red-600 underline">How to fix:</span>
                        <ol className="list-decimal ml-4 mt-2 space-y-1">
                          <li>Click the <b>lock icon</b> 🔒 in your browser's address bar.</li>
                          <li>Ensure <b>Microphone</b> is set to <b>Allow</b>.</li>
                          <li>Refresh this page and try again.</li>
                        </ol>
                      </>
                    ) : error}
                  </p>
                </div>
              )}
              <div className="relative">
                <canvas 
                  ref={canvasRef} 
                  width={400} 
                  height={120} 
                  className="w-full h-32 bg-stone-50 rounded-3xl border border-stone-100 shadow-inner"
                />
                {!isRecording && !isAnalyzing && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="text-[10px] font-bold text-stone-300 uppercase tracking-widest">Awaiting Signal</p>
                  </div>
                )}
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isAnalyzing}
                  className={`flex-1 flex items-center justify-center gap-3 py-5 rounded-2xl font-bold transition-all shadow-lg active:scale-95 ${
                    isAnalyzing ? 'opacity-50 cursor-not-allowed bg-stone-200 text-stone-400' :
                    isRecording 
                      ? 'bg-red-500 text-white hover:bg-red-600 shadow-red-500/20' 
                      : 'bg-[#2b2344] text-white hover:bg-stone-800 shadow-stone-900/20'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-stone-400 border-t-transparent rounded-full animate-spin"></div>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      {isRecording ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                      {isRecording ? 'Stop Recording' : 'Start Microphone'}
                    </>
                  )}
                </button>
                
                <label className="flex items-center justify-center p-5 bg-stone-50 text-stone-400 rounded-2xl hover:bg-stone-100 hover:text-[#7b39fc] cursor-pointer transition-all border border-stone-100 active:scale-95">
                  <Upload className="w-6 h-6" />
                  <input type="file" accept="audio/*" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            </div>
          </section>

          {/* AI Model Status Panel */}
          <section className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-8">
            <div className="flex items-center gap-3">
              <div className="bg-stone-100 p-2 rounded-xl">
                <Brain className="w-5 h-5 text-stone-600" />
              </div>
              <h2 className="text-xl font-bold text-[#2b2344]">AI Model Pipeline</h2>
            </div>
            
            <div className="space-y-4">
              {[
                { name: 'Feature Extraction Engine', key: 'featureExtraction' },
                { name: 'Emotion Classification Model', key: 'emotionClassification' },
                { name: 'Text Sentiment Backup', key: 'textSentiment' }
              ].map((model) => (
                <div key={model.key} className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-100/50">
                  <span className="text-sm font-bold text-stone-600">{model.name}</span>
                  <div className="flex items-center gap-3">
                    {modelStatus[model.key as keyof typeof modelStatus] === 'loading' ? (
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></div>
                    ) : modelStatus[model.key as keyof typeof modelStatus] === 'active' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                    )}
                    <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                      {modelStatus[model.key as keyof typeof modelStatus]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Response Mode Controller */}
          <section className="bg-[#2b2344] text-white p-8 rounded-[2.5rem] shadow-2xl space-y-8 relative overflow-hidden">
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/10 blur-[80px] rounded-full -ml-24 -mb-24"></div>
            
            <div className="relative z-10 flex items-center gap-3">
              <div className="bg-white/10 p-2 rounded-xl">
                <Settings className="w-5 h-5 text-purple-300" />
              </div>
              <h2 className="text-xl font-bold">Response Mode</h2>
            </div>
            
            <div className="relative z-10 space-y-3">
              {[
                { id: 'friend', label: 'Friend Mode', icon: '🤝' },
                { id: 'mentor', label: 'Mentor Mode', icon: '🧭' },
                { id: 'calm', label: 'Calm Listener', icon: '🌿' },
                { id: 'motivator', label: 'Motivational', icon: '🔥' },
                { id: 'analytical', label: 'Judgmental', icon: '⚖️' }
              ].map((mode) => (
                <button
                  key={mode.id}
                  className={`w-full flex items-center justify-between p-5 rounded-2xl transition-all active:scale-95 ${
                    analysis?.emotion === mode.id || (analysis?.stressLevel && analysis.stressLevel > 0.6 && mode.id === 'calm')
                      ? 'bg-white text-[#2b2344] shadow-xl' 
                      : 'bg-white/5 text-stone-400 hover:bg-white/10 border border-white/5'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-xl">{mode.icon}</span>
                    <span className="text-sm font-bold">{mode.label}</span>
                  </div>
                  {analysis?.emotion === mode.id && (
                    <div className="text-[9px] font-bold uppercase bg-[#2b2344] text-white px-3 py-1 rounded-full">Auto</div>
                  )}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Analysis & Timeline */}
        <div className="lg:col-span-8 space-y-8">
          {/* Emotion Analysis Panel */}
          <section className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-stone-100 p-2 rounded-xl">
                  <Activity className="w-5 h-5 text-stone-600" />
                </div>
                <h2 className="text-xl font-bold text-[#2b2344]">Emotion Analysis</h2>
              </div>
              {analysis && (
                <div className="flex items-center gap-3 bg-[#2b2344] text-white px-5 py-2 rounded-full shadow-lg">
                  <span className="text-[10px] font-bold uppercase tracking-widest">{analysis.emotion}</span>
                  <div className="w-1 h-1 rounded-full bg-white/30"></div>
                  <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">{(analysis.confidence * 100).toFixed(0)}% Conf.</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-stone-50 p-8 rounded-[2rem] space-y-3 border border-stone-100/50">
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Pitch</p>
                <div className="flex items-end gap-2">
                  <span className="text-4xl font-bold text-[#2b2344] tracking-tight">{analysis?.pitch || '--'}</span>
                  <span className="text-xs font-bold text-stone-400 mb-1.5 uppercase tracking-widest">Hz</span>
                </div>
              </div>
              <div className="bg-stone-50 p-8 rounded-[2rem] space-y-3 border border-stone-100/50">
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Energy</p>
                <div className="flex items-end gap-2">
                  <span className="text-4xl font-bold text-[#2b2344] tracking-tight">{analysis ? Math.round(analysis.energyLevel * 100) : '--'}</span>
                  <span className="text-xs font-bold text-stone-400 mb-1.5 uppercase tracking-widest">%</span>
                </div>
              </div>
              <div className="bg-stone-50 p-8 rounded-[2rem] space-y-3 border border-stone-100/50">
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Speech Rate</p>
                <div className="flex items-end gap-2">
                  <span className="text-4xl font-bold text-[#2b2344] tracking-tight">{analysis?.speechRate || '--'}</span>
                  <span className="text-xs font-bold text-stone-400 mb-1.5 uppercase tracking-widest">WPM</span>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Stress Level</p>
                  <p className="text-xs font-bold text-[#2b2344]">{analysis ? Math.round(analysis.stressLevel * 100) : 0}%</p>
                </div>
                <div className="h-3 w-full bg-stone-100 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(analysis?.stressLevel || 0) * 100}%` }}
                    className={`h-full rounded-full shadow-sm ${
                      (analysis?.stressLevel || 0) > 0.7 ? 'bg-red-500 shadow-red-500/20' : 
                      (analysis?.stressLevel || 0) > 0.4 ? 'bg-amber-500 shadow-amber-500/20' : 'bg-emerald-500 shadow-emerald-500/20'
                    }`}
                  />
                </div>
              </div>

              {/* Spectrogram Placeholder / Waveform Detail */}
              <div className="bg-[#2b2344] p-8 rounded-[2.5rem] h-56 flex flex-col justify-between shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-[40px] rounded-full -mr-16 -mt-16"></div>
                
                <div className="relative z-10 flex items-center gap-3">
                  <TrendingUp className="w-4 h-4 text-purple-300" />
                  <span className="text-[10px] font-bold text-purple-300/60 uppercase tracking-widest">Spectrogram Analysis</span>
                </div>
                <div className="relative z-10 flex-1 flex items-center justify-center">
                  <div className="flex gap-1.5 items-end h-28">
                    {Array.from({ length: 48 }).map((_, i) => (
                      <motion.div
                        key={i}
                        animate={{ height: isRecording ? [12, Math.random() * 80 + 12, 12] : 12 }}
                        transition={{ repeat: Infinity, duration: 0.4 + Math.random() * 0.4 }}
                        className="w-1.5 bg-purple-400/20 rounded-full"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Emotion Timeline */}
          <section className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm space-y-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-stone-100 p-2 rounded-xl">
                  <History className="w-5 h-5 text-stone-600" />
                </div>
                <h2 className="text-xl font-bold text-[#2b2344]">Emotion Timeline</h2>
              </div>
              <div className="flex gap-6">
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

            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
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
                  <XAxis 
                    dataKey="time" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fontWeight: 700, fill: '#a8a29e' }} 
                  />
                  <YAxis hide domain={[0, 100]} />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="stress" 
                    stroke="#ef4444" 
                    fillOpacity={1} 
                    fill="url(#colorStress)" 
                    strokeWidth={3}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="energy" 
                    stroke="#7b39fc" 
                    fillOpacity={1} 
                    fill="url(#colorEnergy)" 
                    strokeWidth={3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

      </div>
    </div>
  );
};
