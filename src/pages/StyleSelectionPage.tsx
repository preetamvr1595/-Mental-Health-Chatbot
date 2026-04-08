import React, { useState } from 'react';
import { useAuth } from '../components/AuthProvider';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { 
  Users, 
  Compass, 
  Zap, 
  Ear, 
  Wind, 
  Scale, 
  Sparkles,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { motion } from 'motion/react';

const styles = [
  {
    id: 'friend',
    title: 'Friend',
    description: 'Casual, supportive, and warm. Like talking to a close companion.',
    icon: Users,
    color: 'bg-blue-50',
    iconColor: 'text-blue-600',
    preview: "Hey, I'm here for you. Want to talk about it?"
  },
  {
    id: 'guide',
    title: 'Guide',
    description: 'Structured advice and helpful steps to break down your situation.',
    icon: Compass,
    color: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    preview: "Let's break this down step by step together."
  },
  {
    id: 'motivator',
    title: 'Motivator',
    description: 'Energetic and inspiring. Perfect when you need a push forward.',
    icon: Zap,
    color: 'bg-amber-50',
    iconColor: 'text-amber-600',
    preview: "You are stronger than this moment! Keep going!"
  },
  {
    id: 'listener',
    title: 'Listener',
    description: 'Validating and encouraging. Mostly listens while you express yourself.',
    icon: Ear,
    color: 'bg-purple-50',
    iconColor: 'text-[#7b39fc]',
    preview: "I understand... tell me more about that."
  },
  {
    id: 'calm',
    title: 'Calm Listener',
    description: 'Soft, peaceful, and grounding. Focuses on slow pacing and breathing.',
    icon: Wind,
    color: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    preview: "Take a deep breath. We can go slowly through this."
  },
  {
    id: 'analytical',
    title: 'Analytical',
    description: 'Logical and objective. Analyzes situations with a focus on facts.',
    icon: Scale,
    color: 'bg-stone-50',
    iconColor: 'text-stone-600',
    preview: "Let's objectively analyze the situation and its components."
  },
  {
    id: 'adaptive',
    title: 'Adaptive AI',
    description: 'Automatically adjusts tone based on your current emotional state.',
    icon: Sparkles,
    color: 'bg-purple-100',
    iconColor: 'text-[#7b39fc]',
    preview: "I'll adjust my support to match exactly how you're feeling."
  }
];

export const StyleSelectionPage: React.FC<{ onNavigate?: (page: string) => void }> = ({ onNavigate }) => {
  const { user, profile } = useAuth();
  const [selectedStyle, setSelectedStyle] = useState(profile?.responseStyle || 'friend');
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Sync with profile when it loads
  React.useEffect(() => {
    if (profile?.responseStyle) {
      setSelectedStyle(profile.responseStyle);
    }
  }, [profile]);

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        responseStyle: selectedStyle
      });
      setShowSuccess(true);
      
      // Navigate back to chat after a short delay to show success
      setTimeout(() => {
        setShowSuccess(false);
        onNavigate?.('chat');
      }, 1500);
    } catch (error) {
      console.error("Error updating style:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-10 pb-24 font-sans">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-[#2b2344] tracking-tight">Personalize Your AI</h1>
          <p className="text-stone-500 mt-3 text-lg font-medium">Choose how EmpathAI+ should interact with you.</p>
        </div>
      </header>

      {showSuccess && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-50 border border-emerald-100 text-emerald-700 p-5 rounded-[2rem] flex items-center gap-4 shadow-sm"
        >
          <div className="bg-emerald-500 p-1 rounded-full text-white">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <span className="font-bold">Response style updated successfully!</span>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {styles.map((style) => (
          <motion.div
            key={style.id}
            whileHover={{ y: -8, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setSelectedStyle(style.id as any)}
            className={`cursor-pointer p-8 rounded-[2.5rem] border-2 transition-all relative overflow-hidden group ${
              selectedStyle === style.id 
                ? 'border-[#7b39fc] bg-white shadow-2xl shadow-purple-500/10' 
                : 'border-stone-100 bg-white hover:border-purple-200 hover:shadow-xl hover:shadow-purple-500/5'
            }`}
          >
            <div className={`w-14 h-14 rounded-2xl ${style.color} flex items-center justify-center mb-6 transition-all group-hover:rotate-6 shadow-sm`}>
              <style.icon className={`w-7 h-7 ${style.iconColor}`} />
            </div>
            
            <h3 className="text-xl font-bold text-[#2b2344] mb-3">{style.title}</h3>
            <p className="text-sm text-stone-500 font-medium leading-relaxed mb-6">{style.description}</p>
            
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-100/50 group-hover:bg-purple-50 transition-colors">
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-2">Preview</p>
              <p className="text-xs text-stone-600 font-medium italic leading-relaxed">"{style.preview}"</p>
            </div>

            {selectedStyle === style.id && (
              <div className="absolute top-6 right-6">
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="bg-[#7b39fc] text-white p-1.5 rounded-full shadow-lg shadow-purple-500/30"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </motion.div>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      <div className="flex justify-center pt-10">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="bg-[#2b2344] text-white px-14 py-5 rounded-2xl font-bold flex items-center gap-4 hover:bg-stone-800 transition-all shadow-2xl shadow-stone-900/20 disabled:opacity-50 active:scale-95"
        >
          {isSaving ? 'Saving Preferences...' : 'Save Preferences'}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
