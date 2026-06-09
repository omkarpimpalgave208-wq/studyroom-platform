import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getGoals, createGoal, deleteGoal, getSessions } from '../lib/db';
import { StudyGoal } from '../types';
import { Target, CheckCircle2, Trash2, Calendar, PlusCircle, Sparkles, TrendingUp } from 'lucide-react';

export const Goals: React.FC = () => {
  const { profile } = useAuth();
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Goal Form states
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState<number>(10);
  const [type, setType] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);

  const loadGoalsAndRecalculateProgress = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const fetchedGoals = await getGoals(profile.userId);
      const sessions = await getSessions(profile.userId);

      // Dynamically calculate matching session hours to keep progress clean and objective!
      const recalculated = fetchedGoals.map((goal) => {
        const now = new Date();
        const goalCreated = new Date(goal.createdAt).getTime();

        // Filter sessions matching goal type timeframe & creator scope
        const eligibleSessions = sessions.filter((ses) => {
          const sesTime = new Date(ses.createdAt);
          
          // Must belong to user (already filtered by database)
          if (goal.type === 'daily') {
            // Must be today calendar date
            return sesTime.toDateString() === now.toDateString();
          } else if (goal.type === 'weekly') {
            // Must be within last 7 days since Monday
            const day = now.getDay();
            const diff = day === 0 ? 6 : day - 1;
            const mondayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
            return sesTime.getTime() >= mondayStart.getTime();
          } else {
            // Monthly - must be in current calendar Month
            return sesTime.getMonth() === now.getMonth() && sesTime.getFullYear() === now.getFullYear();
          }
        });

        const totalHoursFraction = eligibleSessions.reduce((sum, s) => sum + s.duration, 0) / 3600;
        return {
          ...goal,
          currentHours: parseFloat(totalHoursFraction.toFixed(1))
        };
      });

      setGoals(recalculated);
    } catch (e) {
      console.error("Failed calculating user goals progression", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoalsAndRecalculateProgress();
  }, [profile]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!profile) return;
    if (!title.trim()) {
      setFormError('Please input a clear goal title description.');
      return;
    }
    if (target <= 0) {
      setFormError('Goal hours target must be positive.');
      return;
    }

    try {
      setFormSubmitting(true);
      const goalId = 'goal_' + Math.random().toString(36).substring(2, 11);
      
      const newGoal: StudyGoal = {
        goalId,
        userId: profile.userId,
        title: title.trim(),
        targetHours: target,
        currentHours: 0,
        type,
        createdAt: new Date().toISOString()
      };

      await createGoal(newGoal);
      setTitle('');
      setTarget(10);
      setType('weekly');
      
      // Reload UI
      await loadGoalsAndRecalculateProgress();
    } catch (err) {
      setFormError('Goal creation failed.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (goalId: string) => {
    if (!window.confirm("Do you want to abandon tracking this goal? This cannot be undone.")) return;

    try {
      await deleteGoal(goalId);
      await loadGoalsAndRecalculateProgress();
    } catch (err) {
      alert("Goal deletion was unsuccessful.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing focus objectives...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Study Goals & Accountability Checkpoints</h1>
        <p className="text-xs text-gray-500 mt-1">
          Specify exact hourly targets. Your progress updates dynamically as study countdowns end.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {/* Create Form Column (Left side) */}
        <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <PlusCircle className="h-4 w-4" /> Assemble Goal Object
          </h2>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-700 text-xs rounded-md">
              {formError}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                Goal Title Description
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Study 2 hours daily, MCAT Exam block"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                Target Hours
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                required
                value={target}
                onChange={(e) => setTarget(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                Timeframe Cycle
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
              >
                <option value="daily">📆 Daily Target Focus</option>
                <option value="weekly">🗓️ Weekly Output target</option>
                <option value="monthly">📅 Monthly Milestone Objective</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={formSubmitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span>{formSubmitting ? 'Adding Object...' : 'Register Target'}</span>
            </button>
          </form>
        </div>

        {/* Goals Progress Status Display Panel (Right side 2-cols) */}
        <div className="md:col-span-2 space-y-4">
          <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Target className="h-4.5 w-4.5 text-blue-600 animate-pulse" /> Active Checkpoints ({goals.length})
            </h3>

            {goals.length === 0 ? (
              <div className="text-center py-12 text-xs text-gray-400 border border-dashed border-gray-100 rounded-lg">
                No active guidelines established. Use the create form to build accountability.
              </div>
            ) : (
              <div className="space-y-6">
                {goals.map((goal) => {
                  const percent = Math.min(100, Math.round((goal.currentHours / goal.targetHours) * 100));
                  const isFinished = goal.currentHours >= goal.targetHours;
                  return (
                    <div
                      key={goal.goalId}
                      className="p-5 border border-gray-100 rounded-xl hover:border-gray-200 hover:bg-slate-50/20 transition relative overflow-hidden"
                    >
                      {/* Status indicator pill */}
                      {isFinished && (
                        <div className="absolute top-0 right-0 h-1 w-full bg-green-500" />
                      )}

                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                            {isFinished && <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />}
                            <span>{goal.title}</span>
                          </h4>
                          <span className="inline-block text-[9px] font-bold tracking-wider font-mono bg-blue-50 text-blue-600 border border-blue-100 px-2 py-0.5 rounded uppercase">
                            {goal.type}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono font-bold text-gray-700">
                            {goal.currentHours.toFixed(1)} / {goal.targetHours} hours
                          </span>
                          <button
                            onClick={() => handleDelete(goal.goalId)}
                            className="p-1 px-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50 border border-transparent hover:border-red-100 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Percentage Bar */}
                      <div className="mt-4 space-y-1">
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isFinished ? 'bg-green-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-gray-400">
                          <span>{percent}% Completed</span>
                          <span>
                            {isFinished
                              ? '🎯 Milestone Cleared!'
                              : `${(goal.targetHours - goal.currentHours).toFixed(1)} hours remaining`}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
