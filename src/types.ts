export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  responseStyle?: 'friend' | 'guide' | 'motivator' | 'listener' | 'calm' | 'analytical' | 'adaptive';
  createdAt: string;
}

export interface ChatMessage {
  id?: string;
  userId: string;
  text: string;
  sender: 'user' | 'ai';
  emotion?: string;
  emotionConfidence?: number;
  isCrisis?: boolean;
  timestamp: any; // Firestore Timestamp
}

export interface MoodEntry {
  id?: string;
  userId: string;
  date: string; // YYYY-MM-DD
  dominantEmotion: string;
  averageConfidence: number;
  entryCount: number;
  sleepHours?: number;
  energyLevel?: number;
}

export interface JournalEntry {
  id?: string;
  userId: string;
  content: string;
  sentiment: string;
  tags: string[];
  timestamp: any;
}

export interface Goal {
  id?: string;
  userId: string;
  title: string;
  category: 'mindfulness' | 'social' | 'physical' | 'rest';
  completed: boolean;
  deadline?: string;
}

export interface AIInsight {
  summary: string;
  recommendations: string[];
  moodTrend: 'improving' | 'declining' | 'stable';
}

export interface GratitudeEntry {
  id?: string;
  userId: string;
  text: string;
  timestamp: any;
}

export interface CBTEntry {
  id?: string;
  userId: string;
  negativeThought: string;
  challenge: string;
  positiveThought: string;
  timestamp: any;
}

export interface Habit {
  id?: string;
  userId: string;
  title: string;
  completed: boolean;
  date: string; // YYYY-MM-DD
}

export interface VentingMessage {
  id?: string;
  text: string;
  timestamp: any;
}

export interface VoiceAnalysis {
  emotion: string;
  tone: string;
  energyLevel: number;
  stressLevel: number;
  confidence: number;
  pitch?: number; // Hz
  speechRate?: number; // words per minute
  spectralCentroid?: number;
  zeroCrossingRate?: number;
  mfcc?: number[];
  timestamp: any;
}
