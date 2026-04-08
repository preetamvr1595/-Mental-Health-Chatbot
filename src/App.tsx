/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './components/AuthProvider';
import { AuthPage } from './pages/AuthPage';
import { ChatPage } from './pages/ChatPage';
import { JournalPage } from './pages/JournalPage';
import { DashboardPage } from './pages/DashboardPage';
import { StyleSelectionPage } from './pages/StyleSelectionPage';
import { SanctuaryPage } from './pages/SanctuaryPage';
import { VoiceEmotionDashboard } from './pages/VoiceEmotionDashboard';
import { Navbar } from './components/Navbar';
import { Loader2 } from 'lucide-react';

const AppContent: React.FC = () => {
  const { user, loading, isAuthReady } = useAuth();
  const [currentPage, setCurrentPage] = useState('chat');

  if (!isAuthReady || loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-6">
        <div className="relative">
          <div className="absolute inset-0 bg-[#7b39fc] blur-2xl opacity-20 animate-pulse"></div>
          <Loader2 className="w-12 h-12 animate-spin text-[#7b39fc] relative z-10" />
        </div>
        <p className="text-[#2b2344] font-bold text-lg animate-pulse tracking-tight">Initializing EmpathAI+</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar onNavigate={setCurrentPage} currentPage={currentPage} />
      <main className="flex-1 overflow-y-auto">
        {currentPage === 'chat' ? <ChatPage onNavigate={setCurrentPage} /> : 
         currentPage === 'journal' ? <JournalPage /> :
         currentPage === 'personalize' ? <StyleSelectionPage onNavigate={setCurrentPage} /> :
         currentPage === 'sanctuary' ? <SanctuaryPage /> :
         currentPage === 'voice-dashboard' ? <VoiceEmotionDashboard /> :
         <DashboardPage />}
      </main>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

