import React, { useState } from 'react';
import { auth } from '../firebase';
import { signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { Heart, Mail, Lock, ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const AuthPage: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden font-sans">
      {/* Video Background */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260210_031346_d87182fb-b0af-4273-84d1-c6fd17d6bf0f.mp4" type="video/mp4" />
      </video>

      {/* Navbar Overlay */}
      <nav className="relative z-20 flex items-center justify-between px-6 lg:px-[120px] py-[16px] w-full bg-transparent">
        <div className="flex items-center gap-2">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1.04356 6.35771L13.6437 0.666504L30.9564 6.35771L16.3563 12.0489L1.04356 6.35771Z" fill="white" />
            <path d="M1.04356 16.3577L13.6437 10.6665L30.9564 16.3577L16.3563 22.0489L1.04356 16.3577Z" fill="white" opacity="0.6" />
            <path d="M1.04356 26.3577L13.6437 20.6665L30.9564 26.3577L16.3563 32.0489L1.04356 26.3577Z" fill="white" opacity="0.3" />
          </svg>
          <span className="text-white font-bold text-xl tracking-tight">EmpathAI+</span>
        </div>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center gap-8">
          <a href="#" className="text-white text-[14px] font-medium hover:opacity-80 transition-opacity">Home</a>
          <div className="flex items-center gap-1 cursor-pointer text-white text-[14px] font-medium hover:opacity-80 transition-opacity">
            Services <ChevronDown className="w-4 h-4" />
          </div>
          <a href="#" className="text-white text-[14px] font-medium hover:opacity-80 transition-opacity">Reviews</a>
          <a href="#" className="text-white text-[14px] font-medium hover:opacity-80 transition-opacity">Contact us</a>
        </div>

        {/* Desktop Buttons */}
        <div className="hidden lg:flex items-center gap-4">
          <button 
            onClick={() => { setIsLogin(true); setShowAuthModal(true); }}
            className="bg-white border border-[#d4d4d4] rounded-[8px] px-6 py-2.5 text-[#171717] text-[14px] font-semibold hover:bg-stone-50 transition-colors"
          >
            Sign In
          </button>
          <button 
            onClick={() => { setIsLogin(false); setShowAuthModal(true); }}
            className="bg-[#7b39fc] rounded-[8px] px-6 py-2.5 text-[#fafafa] text-[14px] font-semibold shadow-lg shadow-purple-500/20 hover:bg-purple-600 transition-colors"
          >
            Get Started
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button className="lg:hidden text-white" onClick={() => setIsMobileMenuOpen(true)}>
          <Menu className="w-6 h-6" />
        </button>
      </nav>

      {/* Hero Content */}
      <main className="relative z-10 flex flex-col items-center text-center mt-32 px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 bg-[rgba(85,80,110,0.4)] backdrop-blur-md border border-[rgba(164,132,215,0.5)] rounded-[10px] h-[38px] px-3 mb-8"
        >
          <span className="bg-[#7b39fc] text-white text-[10px] font-bold px-2 py-0.5 rounded-[6px] font-cabin uppercase tracking-wider">New</span>
          <span className="text-white text-[14px] font-medium font-cabin">Say Hello to EmpathAI+ v2.0</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-white text-5xl lg:text-[96px] font-serif leading-[1.1] max-w-5xl mb-8"
        >
          Find your perfect <span className="italic px-2">peace</span> instantly and hassle-free
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-white/70 text-[18px] font-body max-w-[662px] mb-12 leading-relaxed"
        >
          Discover a safe space for your thoughts. Enjoy personalized AI support, mood tracking, and guided mindfulness exercises designed for your well-being.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4"
        >
          <button 
            onClick={() => setShowAuthModal(true)}
            className="bg-[#7b39fc] text-white px-8 py-4 rounded-[10px] font-cabin font-medium text-[16px] hover:bg-purple-600 transition-colors shadow-xl shadow-purple-500/20"
          >
            Book a Free Session
          </button>
          <button 
            onClick={() => setShowAuthModal(true)}
            className="bg-[#2b2344] text-[#f6f7f9] px-8 py-4 rounded-[10px] font-cabin font-medium text-[16px] hover:bg-[#3a305a] transition-colors"
          >
            Get Started Now
          </button>
        </motion.div>
      </main>

      {/* Auth Modal Overlay */}
      <AnimatePresence>
        {showAuthModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[2.5rem] w-full max-w-md p-8 relative overflow-hidden"
            >
              <button 
                onClick={() => setShowAuthModal(false)}
                className="absolute top-6 right-6 text-stone-400 hover:text-stone-900 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="flex flex-col items-center mb-8">
                <div className="bg-[#7b39fc] p-3 rounded-2xl mb-4 shadow-lg shadow-purple-500/20">
                  <Heart className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-3xl font-sans font-bold text-stone-900 tracking-tight">
                  {isLogin ? 'Welcome Back' : 'Join EmpathAI+'}
                </h2>
                <p className="text-stone-500 mt-2 text-center">Your compassionate AI mental health companion</p>
              </div>

              {error && (
                <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm mb-6 border border-red-100">
                  {error}
                </div>
              )}

              <form onSubmit={handleEmailAuth} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-400 uppercase tracking-wider ml-1">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-[#7b39fc] transition-all"
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-400 uppercase tracking-wider ml-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-[#7b39fc] transition-all"
                      placeholder="••••••••"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#7b39fc] text-white rounded-xl py-3 font-medium hover:bg-purple-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-purple-500/20"
                >
                  {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>

              <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-stone-100"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-stone-400 font-medium">Or continue with</span>
                </div>
              </div>

              <button
                onClick={handleGoogleSignIn}
                className="w-full bg-white border border-stone-200 text-stone-700 rounded-xl py-3 font-medium hover:bg-stone-50 transition-colors flex items-center justify-center gap-3"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" referrerPolicy="no-referrer" />
                Google
              </button>

              <p className="text-center mt-8 text-sm text-stone-500">
                {isLogin ? "Don't have an account?" : "Already have an account?"}{' '}
                <button
                  onClick={() => setIsLogin(!isLogin)}
                  className="text-[#7b39fc] font-bold hover:underline"
                >
                  {isLogin ? 'Sign Up' : 'Sign In'}
                </button>
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed inset-0 z-50 bg-black flex flex-col p-6"
          >
            <div className="flex justify-between items-center mb-12">
              <div className="flex items-center gap-2">
                <Heart className="w-6 h-6 text-[#7b39fc]" />
                <span className="text-white font-bold text-xl">EmpathAI+</span>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="text-white">
                <X className="w-8 h-8" />
              </button>
            </div>
            <div className="flex flex-col gap-8">
              <a href="#" className="text-white text-2xl font-medium">Home</a>
              <a href="#" className="text-white text-2xl font-medium">Services</a>
              <a href="#" className="text-white text-2xl font-medium">Reviews</a>
              <a href="#" className="text-white text-2xl font-medium">Contact us</a>
              <div className="flex flex-col gap-4 mt-8">
                <button 
                  onClick={() => { setIsLogin(true); setShowAuthModal(true); setIsMobileMenuOpen(false); }}
                  className="w-full bg-white text-black py-4 rounded-xl font-bold"
                >
                  Sign In
                </button>
                <button 
                  onClick={() => { setIsLogin(false); setShowAuthModal(true); setIsMobileMenuOpen(false); }}
                  className="w-full bg-[#7b39fc] text-white py-4 rounded-xl font-bold"
                >
                  Get Started
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
