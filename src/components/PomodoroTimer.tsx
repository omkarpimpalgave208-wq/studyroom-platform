import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCw, Settings, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { createSession, getGoals, updateGoalHours, createNotification } from '../lib/db';
import { StudySession } from '../types';

interface PomodoroTimerProps {
  currentRoomId?: string;
  currentRoomName?: string;
  currentSubject?: string;
  onSessionLogged?: () => void;
}

interface ConfettiParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  angle: number;
  size: number;
  shape: 'circle' | 'square' | 'triangle';
}

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({
  currentRoomId,
  currentRoomName,
  currentSubject,
  onSessionLogged
}) => {
  const { profile } = useAuth();

  // Mode: 'pomodoro' (25 min), 'shortBreak' (5 min), 'custom'
  const [mode, setMode] = useState<'pomodoro' | 'shortBreak' | 'custom'>('pomodoro');
  const [isActive, setIsActive] = useState<boolean>(false);
  const [customMinutes, setCustomMinutes] = useState<number>(45);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(25 * 60);
  const [totalFocusToday, setTotalFocusToday] = useState<number>(0);
  const [sessionSubject, setSessionSubject] = useState<string>(currentSubject || 'General Study');

  const [alertMessage, setAlertMessage] = useState<{ type: 'success' | 'info'; text: string } | null>(null);
  const [confetti, setConfetti] = useState<ConfettiParticle[]>([]);

  // Sound oscillator for tick completion
  const playSynthesizedChime = () => {
    if (profile && !profile.timerSound) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      osc.frequency.setValueAtTime(554.37, audioCtx.currentTime + 0.15); // C#5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.3); // E5
      
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } catch (e) {
      console.warn("Audio Context blocked by browser safety rules.", e);
    }
  };

  const initialSecondsForMode = (targetMode: typeof mode) => {
    if (targetMode === 'pomodoro') return 25 * 60;
    if (targetMode === 'shortBreak') return 5 * 60;
    return customMinutes * 60;
  };

  // Sync mode timer changes
  useEffect(() => {
    setSecondsRemaining(initialSecondsForMode(mode));
    setIsActive(false);
  }, [mode, customMinutes]);

  // Sync with currentRoom changes
  useEffect(() => {
    if (currentSubject) {
      setSessionSubject(currentSubject);
    }
  }, [currentSubject]);

  // Main countdown hook
  useEffect(() => {
    let interval: any = null;
    if (isActive && secondsRemaining > 0) {
      interval = setInterval(() => {
        setSecondsRemaining((prev) => prev - 1);
      }, 1000);
    } else if (secondsRemaining === 0 && isActive) {
      setIsActive(false);
      handleTimerComplete();
    }
    return () => clearInterval(interval);
  }, [isActive, secondsRemaining]);

  const handleStartPause = () => {
    setIsActive(!isActive);
  };

  const handleReset = () => {
    setIsActive(false);
    setSecondsRemaining(initialSecondsForMode(mode));
  };

  const uuidv4 = () => {
    return 'session_' + Math.random().toString(36).substring(2, 15);
  };

  const triggerConfetti = () => {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f43f5e'];
    const shapes: ('circle' | 'square' | 'triangle')[] = ['circle', 'square', 'triangle'];
    const newConfetti: ConfettiParticle[] = Array.from({ length: 35 }).map((_, index) => ({
      id: Date.now() + index,
      x: 0,
      y: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      angle: Math.random() * 360,
      size: Math.random() * 8 + 6, // 6px to 14px
      shape: shapes[Math.floor(Math.random() * shapes.length)]
    }));
    setConfetti(newConfetti);
    
    // Clear confetti elements after animation finishes
    setTimeout(() => {
      setConfetti([]);
    }, 3000);
  };

  const handleTimerComplete = async () => {
    if (!profile) return;
    playSynthesizedChime();
    triggerConfetti();

    const durationDone = initialSecondsForMode(mode);
    const completedMinutes = Math.floor(durationDone / 60);

    // If it's a break, just notify and stop
    if (mode === 'shortBreak') {
      setAlertMessage({ type: 'success', text: `Break completed! Let's resume studying.` });
      setMode('pomodoro');
      return;
    }

    // Log Study Session to DB
    try {
      const sessionId = uuidv4();
      const sessionObj: StudySession = {
        sessionId,
        userId: profile.userId,
        roomId: currentRoomId || '',
        roomName: currentRoomName || '',
        duration: durationDone,
        subject: sessionSubject || 'General Study',
        createdAt: new Date().toISOString()
      };

      await createSession(sessionObj);
      setTotalFocusToday((prev) => prev + completedMinutes);

      // Trigger automatic progress updates on goals!
      const userGoals = await getGoals(profile.userId);
      const focusHours = durationDone / 3600;

      for (const goal of userGoals) {
        const newHours = parseFloat((goal.currentHours + focusHours).toFixed(2));
        await updateGoalHours(goal.goalId, newHours);

        // Check if goal completed!
        if (goal.currentHours < goal.targetHours && newHours >= goal.targetHours) {
          // Goal completed! Generate notification
          const notifId = 'notif_' + Math.random().toString(36).substring(2, 15);
          await createNotification(profile.userId, {
            notificationId: notifId,
            userId: profile.userId,
            title: '🎯 Goal Achieved!',
            message: `Magnificent work! You completed your goal: "${goal.title}" (${goal.targetHours} hours).`,
            type: 'goal',
            read: false,
            createdAt: new Date().toISOString()
          });
        }
      }

      setAlertMessage({
        type: 'success',
        text: `Splendid! Logged ${completedMinutes} focused minutes in study database for ${sessionSubject}.`
      });

      if (onSessionLogged) {
        onSessionLogged();
      }
    } catch (err) {
      console.error("Failed to persist session log:", err);
    }
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const fractionRemaining = secondsRemaining / initialSecondsForMode(mode);

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <Clock className="h-4 w-4 text-gray-500" />
          Focus Clock
        </h2>
        {currentRoomName && (
          <span className="text-[11px] bg-blue-50 text-blue-700 font-medium px-2.5 py-1 rounded-full border border-blue-100">
            {currentRoomName}
          </span>
        )}
      </div>

      {alertMessage && (
        <div
          onClick={() => setAlertMessage(null)}
          className={`mb-4 p-3 rounded-lg text-xs cursor-pointer flex items-center gap-2 border ${
            alertMessage.type === 'success'
              ? 'bg-green-50 text-green-800 border-green-100'
              : 'bg-blue-50 text-blue-800 border-blue-100'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{alertMessage.text}</span>
        </div>
      )}

      {/* Mode selectors */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-gray-50 rounded-lg mb-6">
        <button
          onClick={() => setMode('pomodoro')}
          className={`py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
            mode === 'pomodoro' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          Pomodoro
        </button>
        <button
          onClick={() => setMode('shortBreak')}
          className={`py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
            mode === 'shortBreak' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          Rest
        </button>
        <button
          onClick={() => setMode('custom')}
          className={`py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
            mode === 'custom' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          Custom
        </button>
      </div>

      {/* Timer text & progress indicator */}
      <div className="relative flex flex-col items-center justify-center py-4 mb-4">
        {/* Subtle Confetti Particles */}
        <AnimatePresence>
          {confetti.map((c) => {
            const radian = (c.angle * Math.PI) / 180;
            const distance = Math.random() * 100 + 70; // launch 70px to 170px outwards
            const destX = Math.cos(radian) * distance;
            const destY = Math.sin(radian) * distance - (Math.random() * 40 + 20); // upward vector pull

            return (
              <motion.div
                key={c.id}
                initial={{ x: 0, y: 5, opacity: 1, scale: 0.1, rotate: 0 }}
                animate={{
                  x: destX,
                  y: destY,
                  opacity: [1, 1, 0.7, 0],
                  scale: [0.6, 1.2, 1, 0.3],
                  rotate: c.angle + 360 * (Math.random() > 0.5 ? 2 : -2)
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 2.4,
                  ease: [0.1, 0.82, 0.25, 1]
                }}
                className="absolute pointer-events-none z-50"
                style={{
                  width: c.size,
                  height: c.size,
                  backgroundColor: c.shape !== 'triangle' ? c.color : 'transparent',
                  borderRadius: c.shape === 'circle' ? '50%' : '2px',
                  borderLeft: c.shape === 'triangle' ? `${c.size / 2}px solid transparent` : undefined,
                  borderRight: c.shape === 'triangle' ? `${c.size / 2}px solid transparent` : undefined,
                  borderBottom: c.shape === 'triangle' ? `${c.size}px solid ${c.color}` : undefined,
                }}
              />
            );
          })}
        </AnimatePresence>

        <div className="text-4xl md:text-5xl font-mono font-bold tracking-tight text-gray-900 mb-2">
          {formatTime(secondsRemaining)}
        </div>
        <div className="text-[11px] text-gray-400 font-mono tracking-wider uppercase">
          {isActive ? 'Active Focus Session' : 'Timer Paused'}
        </div>

        {/* Flat minimal duration bar */}
        <div className="w-full mt-4 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${fractionRemaining * 100}%` }}
          />
        </div>
      </div>

      {mode === 'custom' && (
        <div className="mb-4 pt-2 border-t border-gray-100">
          <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Target Minutes ({customMinutes}m)
          </label>
          <input
            type="range"
            min="1"
            max="180"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(parseInt(e.target.value))}
            className="w-full accent-blue-600 h-1 bg-gray-100 rounded-lg cursor-ew-resize appearance-none"
            disabled={isActive}
          />
        </div>
      )}

      {/* Set Category Subject */}
      <div className="mb-6">
        <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Focus Sub-topic
        </label>
        <input
          type="text"
          value={sessionSubject}
          onChange={(e) => setSessionSubject(e.target.value)}
          placeholder="e.g. Organic Chemistry, Calculus Exam"
          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:border-blue-500"
          disabled={isActive}
        />
      </div>

      {/* Core button actions */}
      <div className="flex gap-2">
        <button
          onClick={handleStartPause}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold cursor-pointer transition shadow-sm ${
            isActive
              ? 'bg-amber-500 hover:bg-amber-600 text-white'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {isActive ? 'Pause Session' : 'Begin Work'}
        </button>
        <button
          onClick={handleReset}
          className="flex items-center justify-center p-2 rounded-lg border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 hover:text-gray-900 transition shadow-sm cursor-pointer"
          title="Reset timer"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      {totalFocusToday > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100 text-center text-xs text-gray-500">
          🎉 You've locked <span className="font-semibold text-blue-600">{totalFocusToday} minutes</span> of study today!
        </div>
      )}
    </div>
  );
};
