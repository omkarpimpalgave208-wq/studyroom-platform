import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateUserProfile, checkUsernameUnique, createUserProfile } from '../lib/db';
import { UserProfile } from '../types';
import { 
  User, 
  Mail, 
  GraduationCap, 
  Award, 
  Compass, 
  BookOpen, 
  Clock, 
  Camera, 
  Upload, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';

// Compression and resizing helper to ensure lightweight, fast-loading, database-friendly Base64 blobs
const compressAndResizeImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 150; // optimal avatar sizing
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Fill background with white in case of transparent pngs
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);

          // Render centered and crop square if possible, or just scale down inside boundaries
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82); // high visual quality, ultra small file size
          resolve(dataUrl);
        } else {
          resolve(event.target?.result as string);
        }
      };
      img.onerror = () => reject(new Error('Failed to load image.'));
      img.src = event.target?.result as string;
    };
    reader.onerror = () => reject(new Error('FileReader error.'));
    reader.readAsDataURL(file);
  });
};

export const Profile: React.FC = () => {
  const { user, profile, loading, refreshProfile, updateProfileState } = useAuth();

  // Profile forms states
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [course, setCourse] = useState('');
  const [skills, setSkills] = useState('');
  const [interests, setInterests] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  // States for the creation wizard if user exists but profile record isn't initiated 
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [createUsername, setCreateUsername] = useState('');
  const [createFullName, setCreateFullName] = useState('');
  const [createBio, setCreateBio] = useState('');
  const [createCollege, setCreateCollege] = useState('');
  const [createCourse, setCreateCourse] = useState('');
  const [createSkills, setCreateSkills] = useState('');
  const [createInterests, setCreateInterests] = useState('');
  const [createPicture, setCreatePicture] = useState('');
  const [createFeedback, setCreateFeedback] = useState<string | null>(null);
  const [checkUsernameResult, setCheckUsernameResult] = useState<{ checked: boolean; isUnique: boolean } | null>(null);
  const [checkingUsernameStatus, setCheckingUsernameStatus] = useState(false);

  // Load profile values into state
  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setBio(profile.bio || '');
      setCollegeName(profile.collegeName || '');
      setCourse(profile.course || '');
      setSkills(profile.skills || '');
      setInterests(profile.interests || '');
      setProfilePicture(profile.profilePicture || '');
    }
  }, [profile, editing]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'edit' | 'create') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      const msg = 'Please choose a valid image file.';
      if (target === 'edit') setImageError(msg);
      else setCreateFeedback(msg);
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      const msg = 'Selected image size is too large (max 8MB).';
      if (target === 'edit') setImageError(msg);
      else setCreateFeedback(msg);
      return;
    }

    if (target === 'edit') setImageError(null);
    else setCreateFeedback(null);

    try {
      const base64 = await compressAndResizeImage(file);
      if (target === 'edit') {
        setProfilePicture(base64);
      } else {
        setCreatePicture(base64);
      }
    } catch (err: any) {
      console.error(err);
      const msg = 'Failed to squeeze and compress the chosen image.';
      if (target === 'edit') setImageError(msg);
      else setCreateFeedback(msg);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setFeedback(null);
    setSubmitting(true);

    try {
      if (!fullName.trim()) {
        throw new Error('FullName cannot be empty.');
      }

      const updates: Partial<UserProfile> = {
        fullName: fullName.trim(),
        bio: bio.trim(),
        collegeName: collegeName.trim(),
        course: course.trim(),
        skills: skills.trim(),
        interests: interests.trim(),
        profilePicture: profilePicture,
      };

      await updateUserProfile(profile.userId, updates);
      
      // Update local context state
      updateProfileState(updates);
      setEditing(false);
      setFeedback({ type: 'success', text: 'Scholarly profile synced successfully!' });
    } catch (err: any) {
      console.error(err);
      setFeedback({ type: 'error', text: err?.message || 'Failed to sync modifications.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUsernameCheck = async () => {
    const cleanUsername = createUsername.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setCreateFeedback('Username must consist of at least 3 characters.');
      return;
    }
    setCheckingUsernameStatus(true);
    setCreateFeedback(null);
    try {
      const unique = await checkUsernameUnique(cleanUsername);
      setCheckUsernameResult({ checked: true, isUnique: unique });
      if (!unique) {
        setCreateFeedback('This scholarly username has already been claimed.');
      }
    } catch (err) {
      console.error(err);
      setCreateFeedback('Inability to verify username uniqueness');
    } finally {
      setCheckingUsernameStatus(false);
    }
  };

  const handleCreateProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreateFeedback(null);

    const cleanUsername = createUsername.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setCreateFeedback('A minimum username length of 3 alphanumeric characters is required.');
      return;
    }
    if (!createFullName.trim()) {
      setCreateFeedback('Please provide your actual name.');
      return;
    }

    setSubmitting(true);
    try {
      const unique = await checkUsernameUnique(cleanUsername);
      if (!unique) {
        setCreateFeedback('Selected username is already taken. Choose an alternative handle.');
        setSubmitting(false);
        return;
      }

      const newProf: UserProfile = {
        userId: user.uid,
        fullName: createFullName.trim(),
        username: cleanUsername,
        email: user.email || '',
        profilePicture: createPicture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(createFullName.trim())}`,
        bio: createBio.trim() || 'Studying diligently on StudyRoom.',
        collegeName: createCollege.trim(),
        course: createCourse.trim(),
        skills: createSkills.trim(),
        interests: createInterests.trim(),
        emailNotifications: true,
        timerSound: true,
        profileVisibility: 'public',
        createdAt: new Date().toISOString()
      };

      await createUserProfile(newProf);
      await refreshProfile(); // Refresh session state inside Auth Context
      setIsCreatingProfile(false);
    } catch (err: any) {
      console.error(err);
      setCreateFeedback(err?.message || 'Failed to establish your scholarly profile.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Syncing profile record...</span>
        </div>
      </div>
    );
  }

  // FALLBACK WIZARD: User is signed in, but profile document either failed schema or does not exist
  if (user && (!profile || isCreatingProfile)) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 bg-blue-50 text-blue-600 rounded-full">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 font-sans">Draft Your Scholarly Profile</h1>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Welcome to the research room. Fill out your details below to activate your academic dashboard.
            </p>
          </div>

          {createFeedback && (
            <div className="p-3.5 bg-red-50 border border-red-100 rounded-lg text-xs font-semibold text-red-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{createFeedback}</span>
            </div>
          )}

          <form onSubmit={handleCreateProfileSubmit} className="space-y-6">
            {/* Interactive Image Selector */}
            <div className="flex flex-col items-center gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="relative">
                <img
                  src={createPicture || `https://api.dicebear.com/7.x/initials/svg?seed=Learner`}
                  alt="Avatar Placeholder"
                  className="h-20 w-20 rounded-full object-cover border-2 border-white shadow bg-white"
                />
                <label className="absolute bottom-0 right-0 p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full cursor-pointer shadow-sm transition">
                  <Camera className="h-3 w-3" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'create')}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="text-center">
                <span className="text-[11px] font-bold text-gray-600">Select Profile Photograph</span>
                <p className="text-[9px] text-gray-400 mt-0.5">JPEG/PNG formats are automatically resized</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Isaac Newton"
                  value={createFullName}
                  onChange={(e) => setCreateFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-sans"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Choose Username
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-mono font-semibold">@</span>
                    <input
                      type="text"
                      required
                      placeholder="newton1687"
                      value={createUsername}
                      onChange={(e) => {
                        setCreateUsername(e.target.value);
                        setCheckUsernameResult(null);
                      }}
                      className="w-full pl-7 pr-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleUsernameCheck}
                    disabled={checkingUsernameStatus}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold rounded-lg transition disabled:opacity-50"
                  >
                    Check
                  </button>
                </div>
                {checkUsernameResult && (
                  <p className={`text-[10px] mt-1.5 font-bold flex items-center gap-1 ${
                    checkUsernameResult.isUnique ? 'text-green-600' : 'text-red-500'
                  }`}>
                    {checkUsernameResult.isUnique ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Username available!</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3 w-3" />
                        <span>Chosen handle is taken.</span>
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  University / College Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cambridge University"
                  value={createCollege}
                  onChange={(e) => setCreateCollege(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Course of Study / Major
                </label>
                <input
                  type="text"
                  placeholder="e.g. Natural Philosophy"
                  value={createCourse}
                  onChange={(e) => setCreateCourse(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                Bio Statement
              </label>
              <textarea
                placeholder="Share a snippet about your scholarly focus..."
                value={createBio}
                onChange={(e) => setCreateBio(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Academic Skills
                </label>
                <input
                  type="text"
                  placeholder="e.g. Calculus, Physics, Latin"
                  value={createSkills}
                  onChange={(e) => setCreateSkills(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Study Interests
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gravity, Optics, Alchemy"
                  value={createInterests}
                  onChange={(e) => setCreateInterests(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Assembling User Profile Record...' : 'Assemble & Activate Profile'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex justify-between items-center bg-transparent">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 font-sans">Scholarly Profile Card</h1>
          <p className="text-xs text-gray-500 mt-1">Configure your academic biography, interests, and badges.</p>
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition shadow-sm cursor-pointer"
          >
            Edit Profile
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-green-50 text-green-800 border-green-100'
              : 'bg-red-50 text-red-800 border-red-100'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {editing ? (
        // EDIT MODE FORM
        <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
          <form onSubmit={handleProfileSave} className="space-y-5">
            
            {/* Interactive Image Upload Area inside Edit Form */}
            <div className="bg-gray-50 p-4 border border-gray-100 rounded-xl">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                Profile Portrait
              </label>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName || 'Learner')}`}
                  alt="Avatar Sizing Preview"
                  className="h-20 w-20 rounded-full border border-gray-200 object-cover bg-white shadow-sm"
                />
                <div className="space-y-1.5 text-center sm:text-left">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-lg shadow-sm cursor-pointer transition">
                    <Upload className="h-3.5 w-3.5 text-gray-500" />
                    <span>Upload Portrait</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'edit')}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[9px] text-gray-400">
                    PNG or JPG. Size is optimized automatically upon database sync.
                  </p>
                  {imageError && (
                    <p className="text-[10px] text-red-500 font-semibold">{imageError}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Scholarly Username
                </label>
                <input
                  type="text"
                  disabled
                  value={`@${profile.username}`}
                  className="w-full px-3 py-2 text-xs border border-gray-100 rounded-lg bg-gray-50 text-gray-400 font-mono font-semibold"
                  title="Username cannot be altered after creation"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  University / College Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Stanford University"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Course of Study / Major
                </label>
                <input
                  type="text"
                  placeholder="e.g. B.S. in Computer Science"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                Bio Statement
              </label>
              <textarea
                placeholder="Compose a brief student summary introduction..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-sans"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Academic Skills
                </label>
                <input
                  type="text"
                  placeholder="e.g. Python, LaTeX, Organic Synthesis"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Study Interests
                </label>
                <input
                  type="text"
                  placeholder="e.g. Machine Learning, Abstract Algebra"
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 text-xs font-semibold pt-2 border-t border-gray-50">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3.5 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer text-gray-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Syncing...' : 'Save Biography'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        // VIEW MODE CARD DISPLAY
        <div className="space-y-6">
          {/* Main Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm flex flex-col md:flex-row gap-6 items-center md:items-start text-center md:text-left relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600" />
            
            <img
              src={profile.profilePicture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.fullName)}`}
              alt="Avatar"
              className="h-24 w-24 rounded-full border-2 border-slate-100 shadow-sm shrink-0 object-cover bg-gray-50"
            />

            <div className="space-y-4 flex-1">
              <div>
                <h2 className="text-lg font-bold text-gray-900 leading-tight">{profile.fullName}</h2>
                <div className="text-xs text-gray-400 font-mono mt-0.5">@{profile.username}</div>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed font-sans italic">
                "{profile.bio || 'Aspiring scholar tracking daily focus targets.'}"
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-gray-50">
                <div className="flex items-center gap-2 text-gray-600">
                  <Mail className="h-4 w-4 text-gray-400 shrink-0" />
                  <span className="truncate">{profile.email}</span>
                </div>
                {profile.collegeName && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <GraduationCap className="h-4 w-4 text-gray-400 shrink-0" />
                    <span className="truncate">{profile.collegeName}</span>
                  </div>
                )}
                {profile.course && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <BookOpen className="h-4 w-4 text-gray-400 shrink-0" />
                    <span className="truncate">{profile.course}</span>
                  </div>
                )}
                {profile.createdAt && (
                  <div className="flex items-center gap-2 text-gray-600 font-mono">
                    <Clock className="h-4 w-4 text-gray-400 shrink-0" />
                    <span>Enlisted {new Date(profile.createdAt).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Academic Tags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                <Award className="h-4 w-4 text-indigo-500" /> Academic & Tech Skills
              </h3>
              {profile.skills ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {profile.skills.split(',').map((skill, index) => (
                    <span
                      key={index}
                      className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100"
                    >
                      {skill.trim()}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic font-medium leading-normal">No skills listed yet. Add skills in edit mode.</p>
              )}
            </div>

            <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-violet-500" /> Academic Study Interests
              </h3>
              {profile.interests ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {profile.interests.split(',').map((int, index) => (
                    <span
                      key={index}
                      className="text-[10px] font-semibold bg-violet-50 text-violet-700 px-2 py-0.5 rounded border border-violet-100"
                    >
                      {int.trim()}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic font-medium leading-normal">No interests listed yet. Add interests in edit mode.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
