import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getRooms,
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomMembers,
  checkUserInRoom,
  getRoomNotes,
  createRoomNote,
  updateRoomNote,
  deleteRoomNote,
  getSessions
} from '../lib/db';
import { StudyRoom, RoomMember, Note, StudySession } from '../types';
import { PomodoroTimer } from './PomodoroTimer';
import {
  Search,
  PlusCircle,
  Users,
  Compass,
  ArrowLeft,
  BookOpen,
  Calendar,
  Lock,
  Globe,
  Plus,
  Send,
  Trash2,
  Edit3,
  Share2,
  FileText,
  Clock,
  CheckCircle,
  ChevronRight,
  TrendingUp
} from 'lucide-react';

interface StudyRoomsProps {
  initialTargetRoomId?: string | null;
  onNavigate: (view: string) => void;
}

export const StudyRooms: React.FC<StudyRoomsProps> = ({ initialTargetRoomId, onNavigate }) => {
  const { profile } = useAuth();

  // Navigation states
  const [activeRoomId, setActiveRoomId] = useState<string | null>(initialTargetRoomId || null);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);

  // Core Room Lists states
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('All');
  const [loading, setLoading] = useState<boolean>(true);

  // Active Room specific states
  const [currentRoom, setCurrentRoom] = useState<StudyRoom | null>(null);
  const [roomMembers, setRoomMembers] = useState<RoomMember[]>([]);
  const [isMember, setIsMember] = useState<boolean>(false);
  const [roomNotes, setRoomNotes] = useState<Note[]>([]);
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteContent, setNoteContent] = useState<string>('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [roomStats, setRoomStats] = useState({ totalHours: 0, sessionCount: 0 });
  const [activeTab, setActiveTab] = useState<'lobby' | 'notes' | 'timer'>('lobby');

  // Share invite feedback
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Creation Form state
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formSubject, setFormSubject] = useState('Computer Science');
  const [formVisibility, setFormVisibility] = useState<'public' | 'private'>('public');
  const [formMax, setFormMax] = useState(10);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Load rooms from database
  const loadRooms = async () => {
    try {
      setLoading(true);
      const fetchedRooms = await getRooms();
      setRooms(fetchedRooms);

      // If we have an active target roomId, load that details
      if (activeRoomId) {
        const trg = fetchedRooms.find(r => r.roomId === activeRoomId);
        if (trg) {
          await loadActiveRoomDetails(trg);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, [profile, activeRoomId]);

  const loadActiveRoomDetails = async (room: StudyRoom) => {
    if (!profile) return;
    try {
      setCurrentRoom(room);
      const members = await getRoomMembers(room.roomId);
      setRoomMembers(members);

      const inRoom = members.some(m => m.userId === profile.userId) || room.creatorId === profile.userId;
      setIsMember(inRoom);

      // Notes
      const notesObj = await getRoomNotes(room.roomId);
      setRoomNotes(notesObj);

      // Room Focus Statistics
      const allSessions = await getSessions(profile.userId);
      const roomSessions = allSessions.filter(s => s.roomId === room.roomId);
      const totalSeconds = roomSessions.reduce((sum, s) => sum + s.duration, 0);
      setRoomStats({
        totalHours: parseFloat((totalSeconds / 3600).toFixed(2)),
        sessionCount: roomSessions.length
      });
    } catch (e) {
      console.error("Room assets sync failed", e);
    }
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!formName.trim() || !formSubject.trim()) return;

    try {
      setFormSubmitting(true);
      const roomId = 'room_' + Math.random().toString(36).substring(2, 11);
      
      const newRoom: StudyRoom = {
        roomId,
        roomName: formName.trim(),
        description: formDesc.trim(),
        subject: formSubject.trim(),
        visibility: formVisibility,
        maxParticipants: Math.max(2, Math.min(100, formMax)),
        creatorId: profile.userId,
        participantCount: 1,
        createdAt: new Date().toISOString()
      };

      const creatorMember: RoomMember = {
        userId: profile.userId,
        fullName: profile.fullName,
        username: profile.username,
        joinedAt: new Date().toISOString()
      };

      await createRoom(newRoom, creatorMember);
      setShowCreateModal(false);
      
      // Clear form inputs
      setFormName('');
      setFormDesc('');
      setFormSubject('Computer Science');
      setFormVisibility('public');
      setFormMax(10);
      
      // Transition inside newly created workspace
      setActiveRoomId(roomId);
    } catch (err) {
      alert("Uh-oh! Creation failed: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleJoin = async (targetRoom: StudyRoom) => {
    if (!profile) return;
    try {
      const memberObj: RoomMember = {
        userId: profile.userId,
        fullName: profile.fullName,
        username: profile.username,
        joinedAt: new Date().toISOString()
      };
      await joinRoom(targetRoom.roomId, memberObj);
      await loadRooms();
      setActiveRoomId(targetRoom.roomId);
    } catch (err: any) {
      alert(err?.message || "Join failed.");
    }
  };

  const handleLeave = async () => {
    if (!profile || !currentRoom) return;
    if (!window.confirm("Are you sure you want to exit this study room?")) return;

    try {
      await leaveRoom(currentRoom.roomId, profile.userId);
      setActiveRoomId(null);
      setCurrentRoom(null);
      setIsMember(false);
      await loadRooms();
    } catch (err: any) {
      alert(err?.message || "Exiting room failed.");
    }
  };

  // Notes operations inside Room Dashboard
  const handleNoteSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !currentRoom) return;
    if (!noteTitle.trim() || !noteContent.trim()) return;

    try {
      if (editingNoteId) {
        // Update Note
        await updateRoomNote(currentRoom.roomId, editingNoteId, {
          title: noteTitle.trim(),
          content: noteContent.trim(),
          updatedAt: new Date().toISOString()
        });
        setEditingNoteId(null);
      } else {
        // Create Note
        const noteId = 'note_' + Math.random().toString(36).substring(2, 11);
        const newNote: Note = {
          noteId,
          roomId: currentRoom.roomId,
          title: noteTitle.trim(),
          content: noteContent.trim(),
          authorId: profile.userId,
          authorName: profile.fullName,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await createRoomNote(currentRoom.roomId, newNote);
      }

      setNoteTitle('');
      setNoteContent('');
      
      // Re-fetch notes
      const up = await getRoomNotes(currentRoom.roomId);
      setRoomNotes(up);
    } catch (err) {
      console.error(err);
    }
  };

  const handleNoteDelete = async (noteId: string) => {
    if (!currentRoom) return;
    if (!window.confirm("Do you intend to delete this note document? Action is irreversible.")) return;

    try {
      await deleteRoomNote(currentRoom.roomId, noteId);
      const up = await getRoomNotes(currentRoom.roomId);
      setRoomNotes(up);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyInviteLink = () => {
    if (!currentRoom) return;
    const url = `${window.location.origin}/?room=${currentRoom.roomId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Filtering Rooms
  const filteredRooms = rooms.filter((room) => {
    const matchSearch =
      room.roomName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      room.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      room.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchSubject = filterSubject === 'All' || room.subject === filterSubject;
    return matchSearch && matchSubject;
  });

  // Extract distinct subjects for select element
  const subjectsList = ['All', 'Computer Science', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Literature', 'History', 'Business', 'Other'];

  if (loading && !activeRoomId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing study classrooms...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      {currentRoom && activeRoomId ? (
        // ==========================================
        // SINGLE ROOM DASHBOARD VIEW
        // ==========================================
        <div className="space-y-6">
          {/* Header Bar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
            <div className="space-y-1">
              <button
                onClick={() => {
                  setActiveRoomId(null);
                  setCurrentRoom(null);
                  setIsMember(false);
                }}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 font-semibold cursor-pointer mb-2"
              >
                <ArrowLeft className="h-4 w-4" /> Back to classrooms
              </button>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-gray-900">{currentRoom.roomName}</h1>
                <span className="text-[11px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-full border border-blue-100 uppercase">
                  {currentRoom.subject}
                </span>
              </div>
              <p className="text-xs text-gray-500">{currentRoom.description || 'No descriptive guide specified for this subject.'}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyInviteLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{copiedLink ? 'Copied Link!' : 'Invite Members'}</span>
              </button>
              <button
                onClick={handleLeave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left Column: Room Navigation & Sidebar details */}
            <div className="space-y-6">
              {/* Tabs list inside specific room */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Classroom Navigation</h3>
                </div>
                <div className="divide-y divide-gray-50">
                  <button
                    onClick={() => setActiveTab('lobby')}
                    className={`w-full text-left p-4 flex items-center justify-between text-xs font-semibold transition cursor-pointer ${
                      activeTab === 'lobby' ? 'bg-blue-50/30 text-blue-600' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Users className="h-4 w-4" /> Members Lobby
                    </span>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => setActiveTab('notes')}
                    className={`w-full text-left p-4 flex items-center justify-between text-xs font-semibold transition cursor-pointer ${
                      activeTab === 'notes' ? 'bg-blue-50/30 text-blue-600' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4" /> Board Notes ({roomNotes.length})
                    </span>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => setActiveTab('timer')}
                    className={`w-full text-left p-4 flex items-center justify-between text-xs font-semibold transition cursor-pointer ${
                      activeTab === 'timer' ? 'bg-blue-50/30 text-blue-600' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4" /> Focus Timer
                    </span>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </button>
                </div>
              </div>

              {/* Room Stats */}
              <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Room Analytics</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-lg">
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Total Hours</div>
                    <div className="text-lg font-mono font-bold text-gray-800 mt-1">{roomStats.totalHours} hrs</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-lg">
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Sessions</div>
                    <div className="text-lg font-mono font-bold text-gray-800 mt-1">{roomStats.sessionCount} times</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right heavy Tab panels */}
            <div className="lg:col-span-2">
              
              {/* TAB 1: MEMBERS LOBBY */}
              {activeTab === 'lobby' && (
                <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm space-y-6">
                  <div>
                    <h2 className="text-sm font-bold text-gray-900 mb-2">Members Registry</h2>
                    <p className="text-xs text-gray-500">Currently studying or registered to this virtual room.</p>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {roomMembers.map((member) => (
                      <div key={member.userId} className="flex justify-between items-center py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={`https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(member.fullName)}`}
                            alt="Avatar"
                            className="h-9 w-9 rounded-full border border-gray-100"
                          />
                          <div>
                            <div className="text-xs font-bold text-gray-800">{member.fullName}</div>
                            <div className="text-[10px] text-gray-400 font-mono">@{member.username}</div>
                          </div>
                        </div>
                        <div className="text-[10px] text-gray-400 flex items-center gap-1.5 font-mono">
                          <Calendar className="h-3 w-3" /> Joined {new Date(member.joinedAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>

                  {currentRoom.creatorId === profile?.userId && (
                    <div className="p-4 bg-gray-50 rounded-lg text-xs text-gray-500 border border-gray-100 leading-relaxed">
                      💡 <strong>Creator tip:</strong> Use the <strong>"Invite Members"</strong> link above to share this private classroom with other student learners across the campus.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: ROOM NOTES */}
              {activeTab === 'notes' && (
                <div className="space-y-6">
                  {/* Create / Edit Note Component */}
                  {isMember ? (
                    <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm space-y-4">
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {editingNoteId ? '✏️ Edit Study Note' : '📝 Append New Study Note'}
                      </h3>
                      <form onSubmit={handleNoteSave} className="space-y-3">
                        <input
                          type="text"
                          placeholder="Note sheet title (e.g. Euler's Identity Proof)"
                          required
                          value={noteTitle}
                          onChange={(e) => setNoteTitle(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                        />
                        <textarea
                          placeholder="Compose markdown-like note details..."
                          required
                          rows={4}
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-sans"
                        />
                        <div className="flex justify-end gap-2 text-xs font-semibold">
                          {editingNoteId && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(null);
                                setNoteTitle('');
                                setNoteContent('');
                              }}
                              className="px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer text-gray-600"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 px-4.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm cursor-pointer"
                          >
                            <Send className="h-3 w-3" />
                            <span>{editingNoteId ? 'Save Changes' : 'Append Document'}</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50 border border-amber-100 text-amber-800 text-xs rounded-lg">
                      🔒 You must be joined to this classroom group to view and take notes.
                    </div>
                  )}

                  {/* Logged Notes Sheet list */}
                  <div className="space-y-4">
                    {roomNotes.length === 0 ? (
                      <div className="bg-white border border-gray-200 text-center py-10 rounded-xl">
                        <p className="text-xs text-gray-400">No board notes documented here yet.</p>
                      </div>
                    ) : (
                      roomNotes.map((note) => (
                        <div key={note.noteId} className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm space-y-4">
                          <div className="flex justify-between items-start gap-4">
                            <div>
                              <h4 className="text-sm font-bold text-gray-900">{note.title}</h4>
                              <p className="text-[10px] text-gray-400 font-mono mt-0.5">
                                Concocted by {note.authorName} • {new Date(note.updatedAt).toLocaleDateString()}
                              </p>
                            </div>
                            {/* Author/Creator can modify */}
                            {(note.authorId === profile?.userId || currentRoom.creatorId === profile?.userId) && (
                              <div className="flex gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingNoteId(note.noteId);
                                    setNoteTitle(note.title);
                                    setNoteContent(note.content);
                                    window.scrollTo({ top: 120, behavior: 'smooth' });
                                  }}
                                  className="p-1 px-1.5 hover:bg-slate-50 text-gray-500 rounded border border-gray-100 hover:text-blue-600 cursor-pointer"
                                  title="Edit note"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => handleNoteDelete(note.noteId)}
                                  className="p-1 px-1.5 hover:bg-red-50 text-red-500 rounded border border-red-50 hover:text-red-700 cursor-pointer"
                                  title="Delete note"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                          
                          {/* Note Body with Line Breaks */}
                          <div className="text-xs text-gray-700 leading-relaxed font-sans whitespace-pre-wrap bg-slate-50/50 p-4 rounded-lg border border-slate-100/55">
                            {note.content}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: FOCUS TIMER */}
              {activeTab === 'timer' && (
                <div className="space-y-6">
                  {isMember ? (
                    <PomodoroTimer
                      currentRoomId={currentRoom.roomId}
                      currentRoomName={currentRoom.roomName}
                      currentSubject={currentRoom.subject}
                      onSessionLogged={async () => {
                        // Re-fetch room stats after completion
                        await loadActiveRoomDetails(currentRoom);
                      }}
                    />
                  ) : (
                    <div className="p-4 bg-amber-50 border border-amber-100 text-amber-800 text-xs rounded-lg">
                      🔒 Only joined members of this group workspace can join active focus rounds.
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>
      ) : (
        // ==========================================
        // MAIN BROWSE/EXPLORE CLASSSROOMS VIEW
        // ==========================================
        <div className="space-y-6">
          {/* Header row */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-gray-900">Virtual Study Classrooms</h1>
              <p className="text-xs text-gray-500 mt-1">
                Collaborative learning spaces where group objectives succeed.
              </p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition shadow-sm cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Assemble Room</span>
            </button>
          </div>

          {/* Search + Filter shelf */}
          <div className="flex flex-col md:flex-row gap-3 bg-white border border-gray-200 p-4 rounded-xl shadow-sm">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search classrooms, subjects, or keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
            >
              {subjectsList.map((sub, i) => (
                <option key={i} value={sub}>{sub}</option>
              ))}
            </select>
          </div>

          {/* List display */}
          {filteredRooms.length === 0 ? (
            <div className="bg-white border border-gray-200 text-center py-16 rounded-xl shadow-sm space-y-2">
              <Compass className="h-8 w-8 text-gray-300 mx-auto" />
              <p className="text-xs text-gray-400">No virtual study classrooms discovered.</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterSubject('All');
                }}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Reset explore filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRooms.map((room) => {
                const isCreator = room.creatorId === profile?.userId;
                return (
                  <div
                    key={room.roomId}
                    className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:border-gray-300 transition flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded font-mono uppercase">
                          {room.subject}
                        </span>
                        {room.visibility === 'private' ? (
                          <span className="p-0.5 text-amber-600 bg-amber-50 rounded" title="Private Room">
                            <Lock className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span className="p-0.5 text-green-600 bg-green-50 rounded" title="Public Room">
                            <Globe className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-gray-900 group-hover:text-blue-600 line-clamp-1">{room.roomName}</h3>
                        <p className="text-xs text-gray-500 line-clamp-3 mt-1">{room.description || 'Virtual catalog dedicated to quiet study blocks.'}</p>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-50 flex items-center justify-between text-[11px]">
                      <span className="text-gray-400 flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {room.participantCount} / {room.maxParticipants} students
                      </span>

                      {/* Explicit Interactive Action */}
                      {isCreator || room.participantCount >= room.maxParticipants ? (
                        <button
                          onClick={() => {
                            setActiveRoomId(room.roomId);
                          }}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition shadow-sm cursor-pointer"
                        >
                          Workspace
                        </button>
                      ) : (
                        <button
                          onClick={async () => {
                            const registered = await checkUserInRoom(room.roomId, profile?.userId || '');
                            if (registered) {
                              setActiveRoomId(room.roomId);
                            } else {
                              await handleJoin(room);
                            }
                          }}
                          className="px-3 py-1.5 border border-blue-200 hover:border-blue-400 text-blue-600 font-bold rounded-lg transition cursor-pointer hover:bg-blue-50/20"
                        >
                          Join & Enter
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* CREATE ROOM MODAL OVERLAY */}
          {showCreateModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xl w-full max-w-md relative animate-in fade-in zoom-in-95 duration-150">
                <div className="mb-4">
                  <h3 className="text-sm font-extrabold text-gray-900">Assemble Virtual Classroom</h3>
                  <p className="text-xs text-gray-500 mt-1">Establish an active subject desk for quiet study sessions.</p>
                </div>

                <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                      Classroom Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MCAT prep group, Chem 102 Quiet study"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                      Focus Subject Context
                    </label>
                    <select
                      value={formSubject}
                      onChange={(e) => setFormSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                    >
                      {subjectsList.filter(s => s !== 'All').map((sub, i) => (
                        <option key={i} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                      Guideline Description
                    </label>
                    <textarea
                      placeholder="e.g. Quiet focus room. Strictly Pomodoro rules, logging organic chemistry proof sheets."
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                        Visibility
                      </label>
                      <select
                        value={formVisibility}
                        onChange={(e) => setFormVisibility(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                      >
                        <option value="public">🌍 Public (Discoverable)</option>
                        <option value="private">🔒 Private (Invite Link Only)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
                        Max Student Capacity
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="100"
                        value={formMax}
                        onChange={(e) => setFormMax(parseInt(e.target.value))}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 text-xs font-semibold pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer text-gray-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={formSubmitting}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {formSubmitting ? 'Creating Classroom...' : 'Confirm Assembly'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
