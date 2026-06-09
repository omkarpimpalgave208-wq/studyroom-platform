import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSessions, deleteSession } from '../lib/db';
import { StudySession } from '../types';
import { Hourglass, Trash2, Calendar, BookOpen, Clock, Tag, ExternalLink } from 'lucide-react';

export const MySessions: React.FC = () => {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const loadSessions = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const data = await getSessions(profile.userId);
      setSessions(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [profile]);

  const handleDelete = async (sessionId: string) => {
    if (!profile) return;
    if (!window.confirm("Do you want to permanently delete this logged focus block? Your stats will recompute.")) return;

    try {
      await deleteSession(sessionId, profile.userId);
      await loadSessions();
    } catch (err) {
      alert("Uh-oh! Could not delete session record.");
    }
  };

  const getFormatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredSessions = sessions.filter(s => 
    s.subject.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (s.roomName && s.roomName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const totalFocusedSeconds = filteredSessions.reduce((sum, s) => sum + s.duration, 0);
  const totalFocusedHours = (totalFocusedSeconds / 3600).toFixed(1);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing study repository...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Study Session Repositories</h1>
        <p className="text-xs text-gray-500 mt-1">
          Historical accounting of your completed quiet hours and subject focus metrics.
        </p>
      </div>

      {statsBlock()}

      {/* Main List & Filters */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-col md:flex-row justify-between gap-3">
          <div className="relative flex-1">
            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search history by topic or study room name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
            />
          </div>
          <div className="text-xs text-gray-500 self-center font-semibold uppercase tracking-wider">
            Showing {filteredSessions.length} focus blocks
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="text-center py-16 space-y-2">
            <Hourglass className="h-8 w-8 text-gray-300 mx-auto" />
            <p className="text-xs text-gray-400">No matching study logs found.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredSessions.map((ses) => (
              <div key={ses.sessionId} className="p-5 flex items-center justify-between hover:bg-slate-50/50 transition">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800">{ses.subject}</span>
                    {ses.roomName && (
                      <span className="text-[10px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-100">
                        {ses.roomName}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-gray-400 flex items-center gap-2 font-mono">
                    <Calendar className="h-3 w-3" />
                    <span>{getFormatDate(ses.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-gray-700">
                      {Math.ceil(ses.duration / 60)} mins
                    </div>
                    <div className="text-[9px] text-gray-400 uppercase tracking-widest font-mono font-semibold">Duration</div>
                  </div>

                  <button
                    onClick={() => handleDelete(ses.sessionId)}
                    className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50 border border-transparent hover:border-red-100 transition cursor-pointer"
                    title="Delete log"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  function statsBlock() {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Aggregate Sessions</div>
            <div className="text-xl font-mono font-bold text-gray-800 mt-0.5">{sessions.length} sessions</div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-green-50 text-green-600 rounded-lg shrink-0">
            <Hourglass className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Sum Quiet Time</div>
            <div className="text-xl font-mono font-bold text-gray-800 mt-0.5">{totalFocusedHours} hrs</div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Topic Versatility</div>
            <div className="text-xl font-mono font-bold text-gray-800 mt-0.5">
              {new Set(sessions.map(s => s.subject)).size} topics
            </div>
          </div>
        </div>
      </div>
    );
  }
};
