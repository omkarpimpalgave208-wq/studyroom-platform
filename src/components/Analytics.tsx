import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSessions } from '../lib/db';
import { StudySession } from '../types';
import { AreaChart, Area, BarChart, Bar, Cell, PieChart, Pie, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { BarChart3, PieChartIcon, Hourglass, Calendar, TrendingUp, Sparkles, BookOpen } from 'lucide-react';

export const Analytics: React.FC = () => {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);

  // Recharts states
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [subjectData, setSubjectData] = useState<any[]>([]);
  const [totals, setTotals] = useState({
    sessionCount: 0,
    totalMinutes: 0,
    averageDuration: 0,
    topSubject: 'N/A'
  });

  const loadAnalytics = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const fetched = await getSessions(profile.userId);
      setSessions(fetched);
      compileVisualData(fetched);
    } catch (e) {
      console.error("Error loaded focus sessions for analytics breakdown", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [profile]);

  const compileVisualData = (sessionsList: StudySession[]) => {
    // 1. COMPUTE TOTALS
    const totalSecs = sessionsList.reduce((acc, s) => acc + s.duration, 0);
    const totalMins = Math.floor(totalSecs / 60);
    const count = sessionsList.length;
    const avg = count > 0 ? Math.round(totalMins / count) : 0;

    // 2. DAILY FOCUS TIME FOR LAST 7 DAYS
    const last7Days: any[] = [];
    const now = new Date();
    // Pre-populate last 7 dates mapping back
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      last7Days.push({
        dateLabel: d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }),
        dateString: d.toDateString(),
        hours: 0,
        sessionsCount: 0
      });
    }

    sessionsList.forEach((ses) => {
      const sDate = new Date(ses.createdAt).toDateString();
      const matchIndex = last7Days.findIndex(d => d.dateString === sDate);
      if (matchIndex !== -1) {
        last7Days[matchIndex].hours = parseFloat(
          (last7Days[matchIndex].hours + (ses.duration / 3600)).toFixed(2)
        );
        last7Days[matchIndex].sessionsCount += 1;
      }
    });

    setDailyData(last7Days);

    // 3. SUBJECT BREAKDOWN
    const subMap: { [topic: string]: number } = {};
    sessionsList.forEach((ses) => {
      subMap[ses.subject] = (subMap[ses.subject] || 0) + (ses.duration / 3600);
    });

    const subList = Object.keys(subMap).map((key) => ({
      name: key,
      value: parseFloat(subMap[key].toFixed(1))
    })).sort((a, b) => b.value - a.value);

    setSubjectData(subList);

    // Filter Top Subject
    let bestSubject = 'N/A';
    if (subList.length > 0) {
      bestSubject = subList[0].name;
    }

    setTotals({
      sessionCount: count,
      totalMinutes: totalMins,
      averageDuration: avg,
      topSubject: bestSubject
    });
  };

  const COLORS = ['#3b82f6', '#4f46e5', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#14b8a6', '#06b6d4'];

  const getFormatTime = (mins: number) => {
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    if (hrs === 0) return `${m} minutes`;
    return `${hrs} hr ${m} min`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Compiling analytics registry...</span>
        </div>
      </div>
    );
  }

  const isAnalyticsEmpty = sessions.length === 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Focus Analytics & Statistics</h1>
        <p className="text-xs text-gray-500 mt-1">
          Review dynamic progress trackers calculated purely from your registered database study sessions.
        </p>
      </div>

      {isAnalyticsEmpty ? (
        <div className="bg-white border border-gray-200 text-center py-20 rounded-xl shadow-sm space-y-3">
          <BarChart3 className="h-10 w-10 text-gray-300 mx-auto" />
          <h3 className="text-xs font-bold text-gray-700">Analytics Register is Empty</h3>
          <p className="text-xs text-gray-400 max-w-sm mx-auto px-4">
            No study sessions recorded yet. Completed focus clocks instantly compile into charts here.
          </p>
        </div>
      ) : (
        <>
          {/* Stats Badges overview */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Accumulated Hours</span>
              <div className="text-lg font-mono font-bold text-gray-800 mt-1">
                {(totals.totalMinutes / 60).toFixed(1)} hrs
              </div>
              <p className="text-[10px] text-gray-400 mt-1">Across all logged sessions</p>
            </div>

            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Log Sessions</span>
              <div className="text-lg font-mono font-bold text-gray-800 mt-1">
                {totals.sessionCount} times
              </div>
              <p className="text-[10px] text-gray-400 mt-1">Focus records cataloged</p>
            </div>

            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Average Round Duration</span>
              <div className="text-lg font-mono font-bold text-gray-800 mt-1">
                {totals.averageDuration} mins
              </div>
              <p className="text-[10px] text-gray-400 mt-1">Per individual lock timer</p>
            </div>

            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Top Subject Focus</span>
              <div className="text-lg font-bold text-blue-600 truncate mt-1">
                {totals.topSubject}
              </div>
              <p className="text-[10px] text-gray-400 mt-1">Topic with maximum study hours</p>
            </div>
          </div>

          {/* Charts grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Daily hours chart (Span 2) */}
            <div className="lg:col-span-2 bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Daily focus hours</h3>
                  <p className="text-[10px] text-gray-400">Total study block volume (last 7 days)</p>
                </div>
                <div className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" /> Focus Hours
                </div>
              </div>

              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="dateLabel" style={{ fontSize: 10, fill: '#9ca3af', fontFamily: 'monospace' }} />
                    <YAxis style={{ fontSize: 10, fill: '#9ca3af', fontFamily: 'monospace' }} unit="h" />
                    <Tooltip
                      contentStyle={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 11 }}
                      labelStyle={{ fontWeight: 'bold', color: '#111827' }}
                    />
                    <Area type="monotone" dataKey="hours" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorHours)" name="Study Volume" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Subject Distribution */}
            <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm flex flex-col justify-between">
              <div className="mb-4">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Subject distribution</h3>
                <p className="text-[10px] text-gray-400">Time split across different academic disciplines</p>
              </div>

              {subjectData.length === 0 ? (
                <div className="text-center py-20 text-xs text-gray-400">
                  No subjects to display
                </div>
              ) : (
                <>
                  <div className="h-48 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={subjectData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {subjectData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ fontSize: 11, background: '#fff', borderRadius: 8, border: '1px solid #e5e7eb' }}
                          formatter={(value) => [`${value} hrs`, 'Study Volume']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Legend listing */}
                  <div className="space-y-1.5 pt-4 border-t border-gray-50 truncate max-h-36 overflow-y-auto">
                    {subjectData.slice(0, 5).map((item, index) => (
                      <div key={item.name} className="flex justify-between items-center text-[10px]">
                        <span className="flex items-center gap-1.5 text-gray-600 truncate">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-semibold text-gray-800 font-mono shrink-0">{item.value} hrs</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

          </div>

          <div className="bg-[#fcfcfd] border border-gray-200 p-5 rounded-xl shadow-sm text-center max-w-lg mx-auto">
            <Sparkles className="h-5 w-5 text-blue-600 mx-auto" />
            <h4 className="text-xs font-bold text-gray-800 mt-2">Active Study Streaks</h4>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto leading-relaxed">
              Maintain daily quiet blocks to protect your active learning streaks. Routine triggers compound intellectual yield.
            </p>
          </div>
        </>
      )}
    </div>
  );
};
