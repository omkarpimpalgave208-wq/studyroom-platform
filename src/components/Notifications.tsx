import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getNotifications, markNotificationRead, deleteNotification } from '../lib/db';
import { Notification } from '../types';
import { Bell, BellOff, Check, Trash2, Calendar, Target, Award, Sparkles } from 'lucide-react';

export const Notifications: React.FC = () => {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    if (!profile) return;
    try {
      setLoading(true);
      const data = await getNotifications(profile.userId);
      setNotifications(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [profile]);

  const handleMarkRead = async (id: string) => {
    if (!profile) return;
    try {
      await markNotificationRead(profile.userId, id);
      setNotifications(prev => prev.map(n => n.notificationId === id ? { ...n, read: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!profile) return;
    try {
      await deleteNotification(profile.userId, id);
      setNotifications(prev => prev.filter(n => n.notificationId !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const getFormatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing notifications desk...</span>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-gray-700" /> Notifications
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time updates regarding goals, achievements, and system announcements.
          </p>
        </div>
        {unreadCount > 0 && (
          <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2.5 py-1 rounded-full uppercase tracking-wider font-mono">
            {unreadCount} unread
          </span>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-gray-200 text-center py-16 rounded-xl shadow-sm space-y-3">
          <BellOff className="h-8 w-8 text-gray-300 mx-auto" />
          <p className="text-xs text-gray-400 max-w-xs mx-auto">
            You are fully caught up! No recent notification events logged.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden divide-y divide-gray-100">
          {notifications.map((notif) => {
            return (
              <div
                key={notif.notificationId}
                className={`p-5 flex gap-4 hover:bg-slate-50/20 transition relative ${
                  !notif.read ? 'bg-blue-50/15' : ''
                }`}
              >
                {/* Visual Category badge */}
                <div className="shrink-0 mt-0.5">
                  {notif.type === 'goal' ? (
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                      <Target className="h-4 w-4" />
                    </div>
                  ) : notif.type === 'achievement' ? (
                    <div className="p-2 bg-amber-50 text-amber-600 rounded-lg animate-bounce">
                      <Award className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="p-2 bg-blue-55 bg-indigo-50 text-indigo-600 rounded-lg">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  )}
                </div>

                {/* Body details */}
                <div className="space-y-1.5 flex-1 select-none">
                  <div className="flex justify-between items-start gap-4">
                    <h3 className={`text-xs font-bold text-gray-800 ${!notif.read ? 'text-gray-900 font-extrabold' : ''}`}>
                      {notif.title}
                    </h3>

                    {/* Quick actions panel */}
                    <div className="flex gap-1">
                      {!notif.read && (
                        <button
                          onClick={() => handleMarkRead(notif.notificationId)}
                          className="p-1 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition cursor-pointer"
                          title="Mark read"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(notif.notificationId)}
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                        title="Delete alert"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-gray-600 leading-normal font-sans">
                    {notif.message}
                  </p>

                  <div className="text-[9px] text-gray-400 flex items-center gap-1.5 font-mono">
                    <Calendar className="h-3 w-3" />
                    <span>{getFormatDate(notif.createdAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
