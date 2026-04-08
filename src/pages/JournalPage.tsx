import React, { useState, useEffect } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { JournalEntry } from '../types';
import { analyzeEmotion } from '../services/geminiService';
import { Book, Plus, Trash2, Calendar, Sparkles, Loader2, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';

export const JournalPage: React.FC = () => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [content, setContent] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showEditor, setShowEditor] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'journals'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as JournalEntry[];
      setEntries(data);
    });

    return () => unsubscribe();
  }, [user]);

  const handleSaveEntry = async () => {
    if (!content.trim() || !user) return;
    setIsAnalyzing(true);

    try {
      const analysis = await analyzeEmotion(content);
      
      await addDoc(collection(db, 'journals'), {
        userId: user.uid,
        content,
        sentiment: analysis.emotion,
        tags: [analysis.emotion],
        timestamp: serverTimestamp(),
      });

      setContent('');
      setShowEditor(false);
    } catch (error) {
      console.error("Error saving journal:", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this entry?")) {
      await deleteDoc(doc(db, 'journals', id));
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-10 pb-24 font-sans">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#2b2344] tracking-tight">Private Journal</h1>
          <p className="text-stone-500 mt-3 text-lg font-medium">A safe space for your deepest thoughts and reflections.</p>
        </div>
        <button 
          onClick={() => setShowEditor(true)}
          className="bg-[#7b39fc] text-white px-8 py-4 rounded-2xl font-bold flex items-center gap-3 hover:bg-[#6a2ee0] transition-all shadow-lg shadow-purple-500/20 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          New Entry
        </button>
      </header>

      <AnimatePresence>
        {showEditor && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-100 shadow-2xl shadow-purple-900/5 space-y-8 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-50 rounded-full -mr-32 -mt-32 blur-3xl opacity-50"></div>
            
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-purple-100 p-3 rounded-2xl">
                  <Sparkles className="w-6 h-6 text-[#7b39fc]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#2b2344]">Reflect on your day</h2>
                  <p className="text-xs font-medium text-stone-400 uppercase tracking-widest mt-1">AI-Powered Sentiment Analysis</p>
                </div>
              </div>
              <button onClick={() => setShowEditor(false)} className="text-stone-400 hover:text-[#2b2344] font-bold text-sm transition-colors">Cancel</button>
            </div>
            
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind? Don't hold back..."
              className="relative z-10 w-full h-80 bg-stone-50 border border-stone-100 rounded-[2rem] p-8 focus:outline-none focus:ring-4 focus:ring-purple-500/5 focus:border-[#7b39fc] transition-all resize-none text-stone-800 text-lg leading-relaxed shadow-inner"
            />

            <div className="relative z-10 flex justify-end gap-4">
              <button
                onClick={handleSaveEntry}
                disabled={isAnalyzing || !content.trim()}
                className="bg-[#2b2344] text-white px-10 py-4 rounded-2xl font-bold flex items-center gap-3 hover:bg-stone-800 transition-all disabled:opacity-50 shadow-xl shadow-stone-900/20 active:scale-95"
              >
                {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                {isAnalyzing ? 'Analyzing Sentiment...' : 'Save Reflection'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {entries.map((entry) => (
          <motion.div
            key={entry.id}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-stone-50 rounded-full -mr-12 -mt-12 group-hover:bg-purple-50 transition-colors"></div>
            
            <div className="relative z-10 flex justify-between items-start mb-6">
              <div className="flex items-center gap-3 text-stone-400 text-[10px] font-bold uppercase tracking-widest">
                <div className="bg-stone-100 p-1.5 rounded-lg group-hover:bg-white transition-colors">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                {entry.timestamp?.toDate ? format(entry.timestamp.toDate(), 'MMMM d, yyyy') : 'Just now'}
              </div>
              <button 
                onClick={() => entry.id && handleDelete(entry.id)}
                className="text-stone-200 hover:text-red-500 transition-all p-2 hover:bg-red-50 rounded-xl opacity-0 group-hover:opacity-100"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            
            <p className="relative z-10 text-stone-700 leading-relaxed text-lg line-clamp-5 mb-8 font-medium">{entry.content}</p>
            
            <div className="relative z-10 flex items-center gap-3">
              <span className={`text-[10px] px-4 py-1.5 rounded-full font-bold uppercase tracking-widest shadow-sm ${
                entry.sentiment === 'Happy' ? 'bg-emerald-50 text-emerald-600' :
                entry.sentiment === 'Anxious' ? 'bg-amber-50 text-amber-600' :
                entry.sentiment === 'Sad' ? 'bg-blue-50 text-blue-600' :
                'bg-stone-50 text-stone-500'
              }`}>
                {entry.sentiment}
              </span>
            </div>
          </motion.div>
        ))}

        {entries.length === 0 && !showEditor && (
          <div className="col-span-full py-32 flex flex-col items-center justify-center text-stone-300 gap-6">
            <div className="bg-stone-50 p-8 rounded-full">
              <Book className="w-20 h-20 opacity-20" />
            </div>
            <div className="text-center space-y-2">
              <p className="text-xl font-serif font-bold text-[#2b2344]">Your journal is empty</p>
              <p className="text-sm font-medium text-stone-400">Start your first reflection today to see AI insights.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
