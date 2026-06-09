import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateUserProfile } from '../lib/db';
import { Bell, Shield, Volume2, Save, Sparkles, CheckCircle } from 'lucide-react';

export const Settings: React.FC = () => {
  const { profile, updateProfileState } = useAuth();

  const [emailNotif, setEmailNotif] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setEmailNotif(profile.emailNotifications !== false);
      setSoundEnabled(profile.timerSound !== false);
      setVisibility(profile.profileVisibility || 'public');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      setSubmitting(true);
      setSaved(false);

      const updates = {
        emailNotifications: emailNotif,
        timerSound: soundEnabled,
        profileVisibility: visibility
      };

      await updateUserProfile(profile.userId, updates);
      updateProfileState(updates);
      setSaved(true);
      const timer = setTimeout(() => setSaved(false), 2500);
      return () => clearTimeout(timer);
    } catch (err) {
      console.error(err);
      alert("Settings failed to save.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing settings board...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Workspace Settings</h1>
        <p className="text-xs text-gray-500 mt-1">Configure your personal preferences, notifications, and telemetry.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
        <form onSubmit={handleSave} className="space-y-6">
          
          {/* Section 1: Timer Sound Oscillator Preferences */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-blue-600" /> Focus Clock Configurations
            </h3>
            
            <div className="flex items-start justify-between">
              <div className="space-y-0.5">
                <label className="text-xs font-bold text-gray-800">Alarms Sound Pitch</label>
                <p className="text-[11px] text-gray-500 max-w-sm">
                  Play synthetically synthesized alarm bells in your browser when study timers completed.
                </p>
              </div>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-200 rounded accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* Section 2: Email Alerts System */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600" /> Alert Dispatch preferences
            </h3>

            <div className="flex items-start justify-between">
              <div className="space-y-0.5">
                <label className="text-xs font-bold text-gray-800">Email Notifications</label>
                <p className="text-[11px] text-gray-500 max-w-sm">
                  Receive periodic email Digests, summary progress statistics, and room invitations.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailNotif}
                onChange={(e) => setEmailNotif(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-200 rounded accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* Section 3: Privacy and Visiblity */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Shield className="h-4 w-4 text-violet-600" /> Privacy & Class Discovery
            </h3>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-800 block">Profile Card Discovery</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
              >
                <option value="public">🌍 Public (Visible to classmates inside public rooms)</option>
                <option value="private">🔒 Private (Hidden profile, restricted details)</option>
              </select>
              <p className="text-[11px] text-gray-400">
                Private profiles are excluded from direct search indexes and classmates listings.
              </p>
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* Feedback & Actions */}
          <div className="flex items-center justify-between pt-2">
            {saved ? (
              <span className="text-xs text-green-700 font-medium flex items-center gap-1.5 bg-green-50 px-3 py-1 rounded border border-green-100 animate-fade-in">
                <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                <span>Adjustments captured successfully!</span>
              </span>
            ) : (
              <div />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{submitting ? 'Saving Adjustments...' : 'Save Settings'}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
