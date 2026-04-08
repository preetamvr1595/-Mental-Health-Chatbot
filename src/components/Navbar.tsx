import React from 'react';
import { useAuth } from './AuthProvider';
import { LogOut, Heart, LayoutDashboard, MessageCircle, BookOpen, Settings2, Cloud, Mic2 } from 'lucide-react';
import { auth } from '../firebase';

interface NavbarProps {
  onNavigate: (page: string) => void;
  currentPage: string;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigate, currentPage }) => {
  const { user } = useAuth();

  const handleLogout = () => {
    auth.signOut();
  };

  if (!user) return null;

  return (
    <nav className="bg-white/80 backdrop-blur-md border-b border-stone-100 px-6 py-4 sticky top-0 z-50 font-sans">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <div 
          className="flex items-center gap-2 cursor-pointer group" 
          onClick={() => onNavigate('chat')}
        >
          <div className="bg-[#7b39fc] p-2 rounded-xl shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-[#2b2344]">EmpathAI+</span>
        </div>

        <div className="hidden md:flex items-center gap-8">
          {[
            { id: 'chat', icon: MessageCircle, label: 'Chat' },
            { id: 'journal', icon: BookOpen, label: 'Journal' },
            { id: 'sanctuary', icon: Cloud, label: 'Sanctuary' },
            { id: 'personalize', icon: Settings2, label: 'Personalize' },
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'voice-dashboard', icon: Mic2, label: 'Voice AI' },
          ].map((item) => (
            <button 
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex items-center gap-2 text-[14px] font-semibold transition-all ${
                currentPage === item.id 
                  ? 'text-[#7b39fc]' 
                  : 'text-stone-400 hover:text-[#2b2344]'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
          
          <div className="h-6 w-px bg-stone-100 mx-2"></div>
          
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 text-[14px] font-semibold text-stone-400 hover:text-red-500 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
};
