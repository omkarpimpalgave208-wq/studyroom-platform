import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getSessions, getRooms, getGoals, checkUserInRoom } from '../lib/db';
import { StudySession, StudyRoom, StudyGoal } from '../types';
import { PomodoroTimer } from './PomodoroTimer';
import {
  TrendingUp,
  Flame,
  Calendar,
  Hourglass,
  PlusCircle,
  Users,
  Compass,
  CheckCircle,
  HelpCircle,
  Settings as SettingsIcon,
  Sparkles
} from 'lucide-react';

interface DashboardProps {
  onNavigate: (view: string, targetRoomId?: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { profile } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [joinedRooms, setJoinedRooms] = useState<StudyRoom[]>([]);
  const [loading, setLoading] = useState(true);

  // States computed from sessions
  const [stats, setStats] = useState({
    todayMinutes: 0,
    weeklyMinutes: 0,
    monthlyMinutes: 0,
    streak: 0
  });

  const loadData = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const fetchedSessions = await getSessions(profile.userId);
      const fetchedRooms = await getRooms();
      const fetchedGoals = await getGoals(profile.userId);

      setSessions(fetchedSessions);
      setRooms(fetchedRooms);
      setGoals(fetchedGoals);

      // Filter joined rooms
      const registered: StudyRoom[] = [];
      for (const rm of fetchedRooms) {
        if (rm.creatorId === profile.userId) {
          registered.push(rm);
        } else {
          const inRoom = await checkUserInRoom(rm.roomId, profile.userId);
          if (inRoom) {
            registered.push(rm);
          }
        }
      }
      setJoinedRooms(registered);

      // Calculate statistics dynamically
      calculateStats(fetchedSessions);
    } catch (err) {
      console.error("Error loading dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [profile]);

  const calculateStats = (logSessions: StudySession[]) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    
    // Start of current week (let's say Monday)
    const currentDay = now.getDay();
    const diffDays = currentDay === 0 ? 6 : currentDay - 1; // adjust to start on Monday
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffDays).getTime();

    // Start of current month
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let todaySeconds = 0;
    let weekSeconds = 0;
    let monthSeconds = 0;

    logSessions.forEach(ses => {
      const sesTime = new Date(ses.createdAt).getTime();
      if (sesTime >= todayStart) {
        todaySeconds += ses.duration;
      }
      if (sesTime >= weekStart) {
        weekSeconds += ses.duration;
      }
      if (sesTime >= monthStart) {
        monthSeconds += ses.duration;
      }
    });

    // Calculate daily active streak by checking calendar dates
    const uniqueDates = new Set<string>();
    logSessions.forEach(ses => {
      const d = new Date(ses.createdAt);
      uniqueDates.add(d.toDateString());
    });

    let currentStreak = 0;
    const checkDate = new Date();
    
    // Check if studied today
    if (uniqueDates.has(checkDate.toDateString())) {
      currentStreak = 1;
      checkDate.setDate(checkDate.getDate() - 1);
      while (uniqueDates.has(checkDate.toDateString())) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    } else {
      // Check if studied yesterday to sustain streak
      checkDate.setDate(checkDate.getDate() - 1);
      if (uniqueDates.has(checkDate.toDateString())) {
        currentStreak = 1;
        checkDate.setDate(checkDate.getDate() - 1);
        while (uniqueDates.has(checkDate.toDateString())) {
          currentStreak++;
          checkDate.setDate(checkDate.getDate() - 1);
        }
      }
    }

    setStats({
      todayMinutes: Math.floor(todaySeconds / 60),
      weeklyMinutes: Math.floor(weekSeconds / 60),
      monthlyMinutes: Math.floor(monthSeconds / 60),
      streak: currentStreak
    });
  };

  const getFormatTime = (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-500 font-mono">Syncing study registry...</span>
        </div>
      </div>
    );
  }

  const isBrandNewUser = sessions.length === 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-gray-900">
            Welcome back, {profile?.fullName || 'Scholar'}
          </h1>
          <p className="text-xs md:text-sm text-gray-500 mt-1">
            Let's maintain your learning momentum today. Focus triggers achievement.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('rooms')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition shadow-sm cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Create Room</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Today's Focus</span>
            <div className="p-1 px-1.5 bg-blue-50 text-blue-600 rounded-md">
              <Hourglass className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl md:text-2xl font-bold tracking-tight text-gray-900">
            {getFormatTime(stats.todayMinutes)}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Study record for today</p>
        </div>

        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Weekly Output</span>
            <div className="p-1 px-1.5 bg-indigo-50 text-indigo-600 rounded-md">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl md:text-2xl font-bold tracking-tight text-gray-900">
            {getFormatTime(stats.weeklyMinutes)}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Sum focused this week</p>
        </div>

        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Monthly Count</span>
            <div className="p-1 px-1.5 bg-violet-50 text-violet-600 rounded-md">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl md:text-2xl font-bold tracking-tight text-gray-900">
            {getFormatTime(stats.monthlyMinutes)}
          </div>
          <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">Month of {new Date().toLocaleString('default', { month: 'long' })}</p>
        </div>

        <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Study Streak</span>
            <div className={`p-1 px-1.5 rounded-md ${stats.streak > 0 ? 'bg-amber-50 text-amber-600 animate-pulse' : 'bg-gray-100 text-gray-400'}`}>
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl md:text-2xl font-bold tracking-tight text-gray-900 font-mono">
            {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Continuous calendar logs</p>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Onboarding and Room Lists (Left heavy 2-columns) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Onboarding block if user is completely brand new */}
          {isBrandNewUser && (
            <div className="bg-[#fcf8f2] border-l-4 border-amber-500 p-6 rounded-r-xl shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-600" />
                <h3 className="text-sm font-bold text-amber-900">Get Started with StudyRoom Onboarding</h3>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Welcome to your self-authoritative study dashboard! Follow these step guides to kick off your focus logging.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <button
                  onClick={() => onNavigate('rooms')}
                  className="p-3 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg text-left transition cursor-pointer"
                >
                  <div className="font-semibold text-xs text-amber-950 mb-1">1. Create a Study Room</div>
                  <div className="text-[10px] text-amber-800">Establish a personalized hub for subject notes.</div>
                </button>
                <button
                  onClick={() => onNavigate('rooms')}
                  className="p-3 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg text-left transition cursor-pointer"
                >
                  <div className="font-semibold text-xs text-amber-950 mb-1">2. Search Public Rooms</div>
                  <div className="text-[10px] text-amber-800">Join other students focused on similar disciplines.</div>
                </button>
                <button
                  onClick={() => onNavigate('goals')}
                  className="p-3 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg text-left transition cursor-pointer"
                >
                  <div className="font-semibold text-xs text-amber-950 mb-1">3. Frame Study Goals</div>
                  <div className="text-[10px] text-amber-800">Assign daily target hours to check progress metrics.</div>
                </button>
              </div>
            </div>
          )}

          {/* Active Goals Tracker */}
          <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <CheckCircle className="h-4.5 w-4.5 text-blue-600" />
                Your Focus Goals
              </h3>
              <button
                onClick={() => onNavigate('goals')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Configure
              </button>
            </div>

            {goals.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg">
                <p className="text-xs text-gray-400">No study goals created yet.</p>
                <button
                  onClick={() => onNavigate('goals')}
                  className="mt-2 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Set your first goal +
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {goals.slice(0, 3).map((goal) => {
                  const percent = Math.min(100, Math.round((goal.currentHours / goal.targetHours) * 100));
                  return (
                    <div key={goal.goalId} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="text-gray-800">{goal.title}</span>
                        <span className="text-gray-500 font-mono">
                          {goal.currentHours.toFixed(1)} / {goal.targetHours} hrs ({percent}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-400">
                        <span className="capitalize">{goal.type} objective</span>
                        <span>{goal.targetHours - goal.currentHours > 0 ? `${(goal.targetHours - goal.currentHours).toFixed(1)} hrs remaining` : 'Goal finished!'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Joined Study Rooms */}
          <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-gray-500" />
                Joined Rooms ({joinedRooms.length})
              </h3>
              <button
                onClick={() => onNavigate('rooms')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer flex items-center gap-1"
              >
                <Compass className="h-3 w-3" /> Explore Rooms
              </button>
            </div>

            {joinedRooms.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg">
                <p className="text-xs text-gray-400">You haven't joined any study rooms.</p>
                <button
                  onClick={() => onNavigate('rooms')}
                  className="mt-2 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Find a public room
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {joinedRooms.slice(0, 4).map((room) => (
                  <div
                    key={room.roomId}
                    onClick={() => onNavigate('rooms', room.roomId)}
                    className="p-4 border border-gray-100 hover:border-blue-200 rounded-lg hover:bg-slate-50/50 transition cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-1">
                        <h4 className="text-xs font-bold text-gray-900 truncate">{room.roomName}</h4>
                        <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded uppercase font-mono">
                          {room.subject}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 line-clamp-2 mt-1.5">{room.description}</p>
                    </div>
                    <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-gray-50 text-[10px] text-gray-400">
                      <span>{room.visibility} Access</span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" /> {room.participantCount} / {room.maxParticipants}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column - Timer & Sessions */}
        <div className="space-y-8">
          <PomodoroTimer onSessionLogged={loadData} />

          {/* Recent focus log */}
          <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
            <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Hourglass className="h-4.5 w-4.5 text-gray-500" />
              Recent Sessions
            </h3>

            {sessions.length === 0 ? (
              <div className="text-center py-6 text-xs text-gray-400">
                Study sessions logged appear here.
              </div>
            ) : (
              <div className="space-y-3">
                {sessions.slice(0, 5).map((ses) => (
                  <div key={ses.sessionId} className="flex justify-between items-center text-xs pb-3 border-b border-gray-50 last:border-b-0 last:pb-0">
                    <div>
                      <div className="font-semibold text-gray-800">
                        {ses.subject}
                      </div>
                      <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                        <span>{new Date(ses.createdAt).toLocaleDateString()}</span>
                        {ses.roomName && (
                          <>
                            <span>•</span>
                            <span className="text-blue-500">{ses.roomName}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-xs font-mono font-bold text-gray-700 bg-gray-50 px-2 py-1 rounded inline-block">
                      {Math.ceil(ses.duration / 60)} mins
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
