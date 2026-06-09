import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { StudyRooms } from './components/StudyRooms';
import { MySessions } from './components/MySessions';
import { Goals } from './components/Goals';
import { Analytics } from './components/Analytics';
import { Profile } from './components/Profile';
import { Notifications } from './components/Notifications';
import { Settings } from './components/Settings';
import {
  LayoutDashboard,
  Users,
  History,
  Target,
  BarChart3,
  User,
  Bell,
  Settings as SettingsIcon,
  LogOut,
  Menu,
  X,
  PlusSquare
} from 'lucide-react';

function AppContent() {
  const { user, profile, loading, logout } = useAuth();
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [targetRoomId, setTargetRoomId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Deep linking invite support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setTargetRoomId(roomParam);
      setActiveView('rooms');
      // Clean query parameter from address bar
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleNavigate = (view: string, targetId?: string) => {
    if (targetId) {
      setTargetRoomId(targetId);
    } else {
      setTargetRoomId(null);
    }
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#fcfcfd]">
        <div className="h-7 w-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-gray-400 font-mono mt-3">Verifying student sessions...</span>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthScreen />;
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'rooms', label: 'Study Rooms', icon: Users },
    { id: 'sessions', label: 'My Sessions', icon: History },
    { id: 'goals', label: 'Study Goals', icon: Target },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen flex bg-[#fdfdfd] text-[#111827] font-sans">
      
      {/* SIDEBAR NAVIGATION - DESKTOP */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#f9fafb] border-r border-[#e5e7eb] p-5 shrink-0 justify-between">
        <div className="space-y-6">
          {/* Logo */}
          <div className="flex items-center gap-2.5 px-2">
            <div className="h-7 w-7 bg-blue-600 text-white font-bold rounded-lg flex items-center justify-center text-sm shadow-sm">
              S
            </div>
            <span className="font-bold text-gray-900 tracking-tight text-base">StudyRoom</span>
          </div>

          {/* Nav Items */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-750 text-blue-700 font-bold'
                      : 'text-[#4b5563] hover:text-gray-900 hover:bg-gray-100/70'
                  }`}
                >
                  <Icon className={`h-4.5 w-4.5 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User context footer */}
        <div className="space-y-3 pt-4 border-t border-[#e5e7eb]">
          <div className="flex items-center gap-2.5 px-1.5">
            <img
              src={profile.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.fullName)}`}
              alt="Avatar"
              className="h-8 w-8 rounded-full border border-gray-200 bg-gray-50"
            />
            <div className="truncate flex-1">
              <div className="text-xs font-bold text-gray-800 truncate leading-tight">{profile.fullName}</div>
              <div className="text-[10px] text-gray-400 font-mono truncate leading-none mt-0.5">@{profile.username}</div>
            </div>
          </div>

          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-semibold text-gray-500 hover:text-red-600 hover:bg-red-50/40 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-gray-400 hover:text-red-500" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MOBILE HEADER BAR */}
      <div className="flex flex-col flex-1 min-w-0">
        <header className="lg:hidden h-14 bg-white border-b border-gray-150 flex items-center justify-between px-4 sticky top-0 z-40">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 bg-blue-600 text-white font-bold rounded flex items-center justify-center text-xs">
              S
            </div>
            <span className="font-extrabold text-gray-900 text-sm tracking-tight">StudyRoom</span>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1 text-gray-600 hover:bg-gray-50 rounded border border-transparent hover:border-gray-100 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {/* SIDEBAR NAVIGATION - MOBILE DRAWER OVERLAY */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 top-14 bg-white z-40 p-5 space-y-6 flex flex-col justify-between animate-in slide-in-from-top duration-150">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 py-2.5 px-3 text-xs font-semibold rounded-lg transition ${
                      isActive ? 'bg-blue-50 text-blue-600' : 'text-gray-500'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="space-y-3 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-3">
                <img
                  src={profile.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.fullName)}`}
                  alt="Avatar"
                  className="h-10 w-10 rounded-full border border-gray-100 bg-gray-50"
                />
                <div className="truncate flex-1">
                  <div className="text-xs font-bold text-gray-800">{profile.fullName}</div>
                  <div className="text-[10px] text-gray-400 font-mono">@{profile.username}</div>
                </div>
              </div>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2 py-2 px-3 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition"
              >
                <LogOut className="h-4.5 w-4.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}

        {/* MAIN CORNER CONTENT CONTAINER */}
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          {activeView === 'dashboard' && <Dashboard onNavigate={handleNavigate} />}
          {activeView === 'rooms' && (
            <StudyRooms initialTargetRoomId={targetRoomId} onNavigate={(v) => handleNavigate(v)} />
          )}
          {activeView === 'sessions' && <MySessions />}
          {activeView === 'goals' && <Goals />}
          {activeView === 'analytics' && <Analytics />}
          {activeView === 'profile' && <Profile />}
          {activeView === 'notifications' && <Notifications />}
          {activeView === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
