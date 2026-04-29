/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  RotateCcw, 
  Flame, 
  CheckCircle2, 
  XSquare, 
  Moon, 
  Sun, 
  ChevronRight,
  BarChart3,
  BookOpen,
  Calendar,
  Award,
  Zap,
  ArrowRight,
  TrendingUp,
  Target,
  Menu,
  X
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { VERB_LIST } from './constants';
import { Verb, UserStats } from './types';
import { cn } from './lib/utils';

// --- UTILS ---
const playSound = (type: 'correct' | 'wrong') => {
  try {
    const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const audioCtx = new AudioContextClass();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'correct') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); 
      oscillator.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.1); 
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.2);
    } else {
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.3);
    }
  } catch (e) {
    console.warn('Audio not supported or blocked', e);
  }
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

const getTodayStr = () => new Date().toISOString().split('T')[0];

const ACHIEVEMENTS = [
  { id: 'first_steps', name: 'First Steps', desc: 'Complete your first session', icon: <Zap size={20} /> },
  { id: 'streak_3', name: 'Dedicated', desc: '3 Day Streak', icon: <Flame size={20} /> },
  { id: 'perfect_session', name: 'Mastery', desc: '100% Accuracy Session', icon: <Award size={20} /> },
  { id: 'xp_500', name: 'Big earner', desc: 'Reach 500 XP', icon: <TrendingUp size={20} /> },
];

export default function App() {
  // --- STATE ---
  const [view, setView] = useState<'onboarding' | 'menu' | 'practice' | 'stats' | 'results'>('onboarding');
  const [sessionVerbs, setSessionVerbs] = useState<Verb[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [mistakeStreak, setMistakeStreak] = useState(0);
  const [isFixingMistake, setIsFixingMistake] = useState(false);
  
  const [currentScore, setCurrentScore] = useState(0);
  const [currentMistakes, setCurrentMistakes] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [onboardingStep, setOnboardingStep] = useState(0);

  const [userStats, setUserStats] = useState<UserStats>(() => {
    const saved = localStorage.getItem('german_verb_stats_v2');
    if (saved) return JSON.parse(saved);
    return {
      bestStreak: 0,
      totalXP: 0,
      completedSessions: 0,
      savedMistakes: [],
      currentStreakDays: 0,
      achievements: [],
      sessionHistory: []
    };
  });

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('dark_mode') === 'true' || 
      (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  const inputRef = useRef<HTMLInputElement>(null);

  // --- EFFECTS ---
  useEffect(() => {
    if (userStats.completedSessions > 0 && view === 'onboarding') {
      setView('menu');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('german_verb_stats_v2', JSON.stringify(userStats));
  }, [userStats]);

  useEffect(() => {
    localStorage.setItem('dark_mode', darkMode.toString());
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // --- LOGIC ---
  const handleStreakUpdate = useCallback(() => {
    const today = getTodayStr();
    const lastSession = userStats.lastSessionDate;
    
    if (!lastSession) {
      setUserStats(prev => ({ ...prev, currentStreakDays: 1, lastSessionDate: today }));
      return;
    }

    if (lastSession === today) return;

    const lastDate = new Date(lastSession);
    const todayDate = new Date(today);
    const diffTime = Math.abs(todayDate.getTime() - lastDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      setUserStats(prev => ({ 
        ...prev, 
        currentStreakDays: prev.currentStreakDays + 1, 
        bestStreak: Math.max(prev.bestStreak, prev.currentStreakDays + 1),
        lastSessionDate: today 
      }));
    } else {
      setUserStats(prev => ({ ...prev, currentStreakDays: 1, lastSessionDate: today }));
    }
  }, [userStats.lastSessionDate]);

  const startPractice = (mode: 'all' | 'mistakes' = 'all') => {
    let verbs = mode === 'all' ? VERB_LIST : VERB_LIST.filter(v => userStats.savedMistakes.includes(v.german));
    if (verbs.length === 0) verbs = VERB_LIST;

    setSessionVerbs(shuffleArray(verbs));
    setCurrentIndex(0);
    setCurrentScore(0);
    setCurrentMistakes(0);
    setCurrentStreak(0);
    setIsCorrect(null);
    setUserInput('');
    setIsFixingMistake(false);
    setMistakeStreak(0);
    setView('practice');
    setTimeout(() => inputRef.current?.focus(), 500);
  };

  const endSession = () => {
    const accuracy = Math.round((currentScore / (currentScore + currentMistakes || 1)) * 100);
    const xpGained = currentScore * 10;
    const today = getTodayStr();

    let newAchievements = [...userStats.achievements];
    if (userStats.completedSessions === 0) newAchievements.push('first_steps');
    if (accuracy === 100 && sessionVerbs.length >= 10) newAchievements.push('perfect_session');
    if (userStats.totalXP + xpGained >= 500) newAchievements.push('xp_500');
    if (userStats.currentStreakDays >= 3) newAchievements.push('streak_3');

    setUserStats(prev => ({
      ...prev,
      completedSessions: prev.completedSessions + 1,
      totalXP: prev.totalXP + xpGained,
      achievements: Array.from(new Set(newAchievements)),
      sessionHistory: [...prev.sessionHistory, { date: today, score: currentScore, accuracy }].slice(-10)
    }));

    handleStreakUpdate();
    setView('results');
  };

  const currentVerb = sessionVerbs[currentIndex];

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentVerb || (isCorrect === true && !isFixingMistake)) return;

    const normalized = userInput.trim().toLowerCase();
    const target = currentVerb.german.toLowerCase();
    const isRight = normalized === target;

    if (isFixingMistake) {
      if (isRight) {
        const next = mistakeStreak + 1;
        setMistakeStreak(next);
        setUserInput('');
        if (next >= 3) {
          setIsFixingMistake(false);
          setMistakeStreak(0);
          nextVerb();
        }
      } else {
        setMistakeStreak(0);
        setUserInput('');
        playSound('wrong');
      }
      return;
    }

    if (isRight) {
      playSound('correct');
      setIsCorrect(true);
      setCurrentScore(s => s + 1);
      setCurrentStreak(s => s + 1);
      setTimeout(nextVerb, 600);
    } else {
      playSound('wrong');
      setIsCorrect(false);
      setCurrentMistakes(m => m + 1);
      setCurrentStreak(0);
      setIsFixingMistake(true);
      setUserStats(prev => ({
        ...prev,
        savedMistakes: Array.from(new Set([...prev.savedMistakes, currentVerb.german]))
      }));
    }
  };

  const nextVerb = () => {
    setIsCorrect(null);
    setUserInput('');
    if (currentIndex < sessionVerbs.length - 1) {
      setCurrentIndex(i => i + 1);
    } else {
      endSession();
    }
  };

  const progress = sessionVerbs.length > 0 ? (currentIndex / sessionVerbs.length) * 100 : 0;

  // --- RENDER HELPERS ---
  const renderOnboarding = () => (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="flex flex-col h-full justify-between py-12 px-8"
    >
      <div className="flex flex-col gap-8 text-center">
        <motion.div 
          key={onboardingStep}
          initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          className="flex flex-col items-center gap-6"
        >
          <div className="w-24 h-24 bg-indigo-500/10 rounded-3xl flex items-center justify-center text-indigo-600">
            {onboardingStep === 0 ? <Zap size={48} /> : onboardingStep === 1 ? <Target size={48} /> : <Trophy size={48} />}
          </div>
          <h2 className="text-3xl font-black tracking-tight">
            {[
              "Master German Verbs",
              "Proof-focused Practice",
              "Level Up Faster"
            ][onboardingStep]}
          </h2>
          <p className="text-stone-500 dark:text-stone-400 text-lg leading-relaxed">
            {[
              "Memorize the top 30 most common German verbs through our targeted typing exercise.",
              "If you make a mistake, you're prompted to type it correctly 3 times to lock it in.",
              "Track your accuracy, build streaks, and unlock achievements as you progress."
            ][onboardingStep]}
          </p>
        </motion.div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex justify-center gap-2 mb-4">
          {[0, 1, 2].map(i => (
            <div key={i} className={cn("h-1.5 rounded-full transition-all", i === onboardingStep ? "bg-indigo-600 w-8" : "bg-stone-200 dark:bg-stone-800 w-1.5")} />
          ))}
        </div>
        <button 
          onClick={() => onboardingStep < 2 ? setOnboardingStep(s => s + 1) : setView('menu')}
          className="w-full bg-indigo-600 text-white font-bold h-16 rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2"
        >
          {onboardingStep < 2 ? "Continue" : "Get Started"} <ArrowRight size={20} />
        </button>
      </div>
    </motion.div>
  );

  const renderPractice = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
      className="flex flex-col h-full"
    >
      <div className="p-4 flex items-center gap-4">
        <button onClick={() => setView('menu')} className="p-2"><X size={24} /></button>
        <div className="flex-1 h-3 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-indigo-600" 
            initial={{ width: 0 }} animate={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center gap-1 text-orange-500 font-bold">
          <Flame size={16} fill="currentColor" /> {currentStreak}
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-12">
        <motion.div 
          key={currentIndex}
          initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          className="w-full max-w-sm aspect-square bg-white dark:bg-stone-900 rounded-[40px] shadow-2xl shadow-stone-200 dark:shadow-none border border-stone-100 dark:border-stone-800 flex flex-col items-center justify-center text-center p-8 gap-4 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-indigo-600/10" />
          <span className="text-stone-400 uppercase tracking-widest text-xs font-bold">German Verb</span>
          <h3 className="text-4xl font-black tracking-tighter">{currentVerb?.english}</h3>
          <div className="w-12 h-1 bg-indigo-600 rounded-full opacity-20" />
        </motion.div>

        <form onSubmit={handleSubmit} className="w-full max-w-sm flex flex-col gap-6">
          <div className="relative group">
            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder={isFixingMistake ? `Type: ${currentVerb.german}` : "Type in German..."}
              spellCheck={false}
              autoComplete="off"
              className={cn(
                "w-full bg-stone-100 dark:bg-stone-900 h-20 px-8 rounded-3xl text-2xl font-bold transition-all border-4 text-center focus:outline-none",
                isCorrect === true ? "border-green-500 text-green-600" :
                isCorrect === false ? "border-red-500 text-red-600" :
                "border-transparent focus:border-indigo-600/30"
              )}
            />
            {isFixingMistake && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex flex-col items-center gap-3">
                <div className="flex gap-2">
                  {[1, 2, 3].map(i => (
                    <motion.div 
                      key={i} 
                      className={cn("w-12 h-2 rounded-full", i <= mistakeStreak ? "bg-indigo-600" : "bg-stone-200 dark:bg-stone-800")}
                      animate={i <= mistakeStreak ? { scale: [1, 1.2, 1] } : {}}
                    />
                  ))}
                </div>
                <p className="text-sm font-bold text-red-500">Practice 3 times to continue</p>
              </motion.div>
            )}
          </div>

          <button 
            type="submit"
            className="w-full h-20 bg-stone-950 dark:bg-stone-100 text-white dark:text-stone-950 rounded-3xl font-black text-xl shadow-xl shadow-stone-300 dark:shadow-none hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            Check Answer <ArrowRight size={24} />
          </button>
        </form>
      </div>
    </motion.div>
  );

  const renderStats = () => (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="flex flex-col gap-6 pb-24"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-black">Statistics</h2>
        <button onClick={() => setView('menu')} className="p-2"><X size={24} /></button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Longest Streak', val: `${userStats.bestStreak}d`, icon: <Flame className="text-orange-500" /> },
          { label: 'Total XP', val: userStats.totalXP, icon: <TrendingUp className="text-blue-500" /> },
          { label: 'Sessions', val: userStats.completedSessions, icon: <Target className="text-indigo-500" /> },
          { label: 'Mistakes Log', val: userStats.savedMistakes.length, icon: <XSquare className="text-red-500" size={18} /> },
        ].map((s, i) => (
          <div key={i} className="bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 p-5 rounded-3xl flex flex-col gap-1">
            <div className="flex items-center gap-2 mb-1">
               {s.icon} <span className="text-[10px] uppercase font-bold tracking-widest text-stone-400">{s.label}</span>
            </div>
            <span className="text-2xl font-black">{s.val}</span>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 p-6 rounded-3xl flex flex-col gap-4">
        <h4 className="text-sm font-bold flex items-center gap-2"><Calendar size={16} /> Activity (Last 7 Days)</h4>
        <div className="flex justify-between gap-1">
          {Array.from({ length: 7 }).map((_, i) => {
            const date = new Date();
            date.setDate(date.getDate() - (6 - i));
            const dateStr = date.toISOString().split('T')[0];
            const active = userStats.sessionHistory.some(h => h.date === dateStr);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' })[0];
            return (
              <div key={i} className="flex flex-col items-center gap-2 flex-1">
                <div className={cn(
                  "w-full aspect-square rounded-lg transition-all flex items-center justify-center",
                  active ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "bg-stone-100 dark:bg-stone-800 text-stone-400"
                )}>
                  {active && <CheckCircle2 size={14} />}
                </div>
                <span className="text-[10px] font-bold uppercase text-stone-400">{dayName}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 p-6 rounded-3xl flex flex-col gap-4">
        <h4 className="text-sm font-bold flex items-center gap-2"><BarChart3 size={16} /> Weekly Progress</h4>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={userStats.sessionHistory.length > 0 ? userStats.sessionHistory : [{ date: 'None', score: 0 }]}>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#292524' : '#f5f5f4'} />
              <XAxis dataKey="date" hide />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                itemStyle={{ fontWeight: 'bold' }}
              />
              <Area type="monotone" dataKey="score" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col gap-4">
         <h4 className="text-sm font-bold flex items-center gap-2 px-1"><Award size={16} /> Achievements</h4>
         <div className="grid grid-cols-1 gap-3">
           {ACHIEVEMENTS.map(a => {
             const unlocked = userStats.achievements.includes(a.id);
             return (
               <div key={a.id} className={cn(
                 "p-4 rounded-2xl flex items-center gap-4 transition-all border",
                 unlocked ? "bg-indigo-500/5 border-indigo-500/20" : "bg-stone-50 dark:bg-stone-950 border-stone-100 dark:border-stone-900 opacity-60 grayscale"
               )}>
                 <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", unlocked ? "bg-indigo-600 text-white" : "bg-stone-200 dark:bg-stone-800 text-stone-400")}>
                   {a.icon}
                 </div>
                 <div>
                   <h5 className="font-bold text-sm">{a.name}</h5>
                   <p className="text-xs text-stone-500">{a.desc}</p>
                 </div>
                 {unlocked && <CheckCircle2 className="ml-auto text-indigo-600" size={20} />}
               </div>
             );
           })}
         </div>
      </div>
    </motion.div>
  );

  const renderResults = () => {
    const accuracy = Math.round((currentScore / (currentScore + currentMistakes || 1)) * 100);
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col h-full items-center justify-center gap-8 py-10"
      >
        <div className="relative">
          <div className="absolute inset-0 bg-indigo-600 blur-[60px] opacity-20 rounded-full" />
          <motion.div 
            initial={{ rotate: -15, scale: 0.5 }} animate={{ rotate: 0, scale: 1 }}
            className="w-32 h-32 bg-indigo-600 text-white rounded-[40px] flex items-center justify-center shadow-2xl shadow-indigo-600/30"
          >
            <Trophy size={64} />
          </motion.div>
        </div>

        <div className="text-center">
          <h2 className="text-4xl font-black mb-2">Practice Done!</h2>
          <p className="text-stone-500 font-bold">You earned {currentScore * 10} XP today.</p>
        </div>

        <div className="w-full grid grid-cols-2 gap-4">
           <div className="bg-stone-100 dark:bg-stone-900 p-6 rounded-[32px] text-center">
             <span className="text-[10px] uppercase font-bold tracking-widest text-stone-400 block mb-1">Accuracy</span>
             <span className="text-3xl font-black">{accuracy}%</span>
           </div>
           <div className="bg-stone-100 dark:bg-stone-900 p-6 rounded-[32px] text-center">
             <span className="text-[10px] uppercase font-bold tracking-widest text-stone-400 block mb-1">Correct</span>
             <span className="text-3xl font-black">{currentScore}</span>
           </div>
        </div>

        <button 
          onClick={() => setView('menu')}
          className="w-full h-20 bg-indigo-600 text-white rounded-[32px] font-black text-xl flex items-center justify-center gap-3 mt-4"
        >
          <RotateCcw size={24} /> Review Progress
        </button>
      </motion.div>
    );
  };

  const renderMenu = () => (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="flex flex-col gap-10 pb-24"
    >
      <header className="flex flex-col gap-2 pt-6">
        <h1 className="text-4xl font-black tracking-tighter">Hi, Scholar!</h1>
        <p className="text-stone-500 font-bold">Continue your German journey.</p>
      </header>

      <div className="flex gap-3 overflow-x-auto pb-2 -mx-6 px-6 no-scrollbar">
        <div className="min-w-[140px] bg-orange-500 text-white p-5 rounded-[32px] flex flex-col gap-4 shadow-xl shadow-orange-500/20">
          <Flame size={24} fill="white" />
          <div>
            <span className="text-4xl font-black">{userStats.currentStreakDays}d</span>
            <p className="text-[10px] uppercase font-bold tracking-widest opacity-80">Daily Streak</p>
          </div>
        </div>
        <div className="min-w-[140px] bg-indigo-600 text-white p-5 rounded-[32px] flex flex-col gap-4 shadow-xl shadow-indigo-600/20">
          <TrendingUp size={24} />
          <div>
            <span className="text-4xl font-black">{userStats.totalXP}</span>
            <p className="text-[10px] uppercase font-bold tracking-widest opacity-80">Total XP</p>
          </div>
        </div>
        <div className="min-w-[140px] bg-stone-900 dark:bg-stone-100 dark:text-stone-950 text-white p-5 rounded-[32px] flex flex-col gap-4">
          <BookOpen size={24} />
          <div>
            <span className="text-4xl font-black">30</span>
            <p className="text-[10px] uppercase font-bold tracking-widest opacity-80">Verbs Total</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-stone-900 border border-stone-100 dark:border-stone-800 p-8 rounded-[40px] shadow-2xl shadow-stone-200 dark:shadow-none flex flex-col items-center text-center gap-6">
        <div className="w-20 h-20 bg-indigo-500/10 rounded-3xl flex items-center justify-center text-indigo-600">
          <BookOpen size={40} />
        </div>
        <div>
          <h3 className="text-2xl font-black mb-1">Standard Session</h3>
          <p className="text-stone-500 text-sm">Practice 30 essential verbs to improve memory.</p>
        </div>
        <button 
          onClick={() => startPractice('all')}
          className="w-full h-16 bg-indigo-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 group"
        >
          Start Practice <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      <div className="flex flex-col gap-4">
        <h4 className="text-sm font-bold flex items-center gap-2 px-1"><RotateCcw size={16} /> Targeted Review</h4>
        <button 
          disabled={userStats.savedMistakes.length === 0}
          onClick={() => startPractice('mistakes')}
          className={cn(
            "w-full h-20 bg-stone-100 dark:bg-stone-800 rounded-3xl p-6 flex items-center gap-4 group transition-all",
            userStats.savedMistakes.length === 0 && "opacity-40 grayscale"
          )}
        >
          <div className="w-12 h-12 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500">
            <XSquare size={24} />
          </div>
          <div className="flex-1 text-left">
            <h5 className="font-bold">Correct Mistakes</h5>
            <p className="text-xs text-stone-500">{userStats.savedMistakes.length} errors saved</p>
          </div>
          <ChevronRight size={24} className="text-stone-300 group-enabled:group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </motion.div>
  );

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-500 font-sans selection:bg-indigo-200",
      darkMode ? "bg-stone-950 text-stone-100" : "bg-stone-50 text-stone-900"
    )}>
      {/* BACKGROUND DECOR */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-400/5 blur-[120px] rounded-full" />
      </div>

      <main className="max-w-md mx-auto min-h-screen flex flex-col relative z-10 p-6 pt-12">
        <AnimatePresence mode="wait">
          {view === 'onboarding' && renderOnboarding()}
          {view === 'menu' && renderMenu()}
          {view === 'practice' && renderPractice()}
          {view === 'stats' && renderStats()}
          {view === 'results' && renderResults()}
        </AnimatePresence>
      </main>

      {/* NAV BAR */}
      <AnimatePresence>
        {(view === 'menu' || view === 'stats') && (
          <motion.nav 
            initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm h-20 bg-white/80 dark:bg-stone-900/80 backdrop-blur-2xl border border-stone-200/50 dark:border-stone-800/50 rounded-[32px] shadow-2xl flex items-center justify-around px-4 z-50"
          >
            <button 
              onClick={() => setView('menu')}
              className={cn("p-4 transition-all", view === 'menu' ? "text-indigo-600 scale-110" : "text-stone-400")}
            >
              <BookOpen size={24} />
            </button>
            <button 
              onClick={() => setView('stats')}
              className={cn("p-4 transition-all", view === 'stats' ? "text-indigo-600 scale-110" : "text-stone-400")}
            >
              <BarChart3 size={24} />
            </button>
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className="p-4 text-stone-400"
            >
              {darkMode ? <Sun size={24} /> : <Moon size={24} />}
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}
