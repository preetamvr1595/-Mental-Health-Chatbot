import React from 'react';
import { Activity, Zap, Info } from 'lucide-react';
import { motion } from 'motion/react';
import { VoiceAnalysis } from '../../types';

interface VoiceEmotionPanelProps {
  analysis: VoiceAnalysis | null;
}

export const VoiceEmotionPanel: React.FC<VoiceEmotionPanelProps> = ({ analysis }) => {
  if (!analysis) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-stone-100 rounded-2xl p-4 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-stone-400" />
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Voice Intelligence</h3>
        </div>
        <div className="flex items-center gap-1 bg-stone-50 px-2 py-0.5 rounded-full">
          <Info className="w-3 h-3 text-stone-400" />
          <span className="text-[9px] font-bold text-stone-500">{(analysis.confidence * 100).toFixed(0)}% Conf.</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <p className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Tone</p>
          <p className="text-sm font-bold text-stone-900 capitalize">{analysis.tone}</p>
        </div>
        <div className="space-y-1">
          <p className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Energy</p>
          <div className="flex items-center gap-2">
            <Zap className={`w-3 h-3 ${analysis.energyLevel > 0.7 ? 'text-amber-500' : 'text-stone-300'}`} />
            <p className="text-sm font-bold text-stone-900">{(analysis.energyLevel * 100).toFixed(0)}%</p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <p className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Stress Level</p>
          <p className="text-[10px] font-bold text-stone-900">{(analysis.stressLevel * 100).toFixed(0)}%</p>
        </div>
        <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${analysis.stressLevel * 100}%` }}
            className={`h-full rounded-full ${
              analysis.stressLevel > 0.7 ? 'bg-red-500' : 
              analysis.stressLevel > 0.4 ? 'bg-amber-500' : 'bg-green-500'
            }`}
          />
        </div>
      </div>

      {analysis.stressLevel > 0.6 && (
        <p className="text-[10px] font-medium text-red-500 bg-red-50 p-2 rounded-lg border border-red-100">
          ⚠️ You sound stressed right now. Try a breathing exercise in the Sanctuary.
        </p>
      )}
    </motion.div>
  );
};
