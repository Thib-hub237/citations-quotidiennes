import React, { useState, useEffect } from "react";
import { 
  auth, 
  db, 
  doc, 
  setDoc, 
  getDoc 
} from "../firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  updateProfile
} from "firebase/auth";
import { Key, Mail, User as UserIcon, Clock, Globe, ArrowRight, Sparkles } from "lucide-react";

// List of common timezones for the dropdown
const COMMON_TIMEZONES = [
  "Europe/Paris",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "Asia/Dubai",
  "Africa/Johannesburg",
  "Australia/Sydney"
];

interface LoginScreenProps {
  onAuthSuccess: (uid: string) => void;
}

export default function LoginScreen({ onAuthSuccess }: LoginScreenProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [sendTime, setSendTime] = useState("08:00");
  const [timezone, setTimezone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Default to browser timezone if valid and in our list, or just use browser's resolved timezone
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      setTimezone(detected || "Europe/Paris");
    } catch {
      setTimezone("Europe/Paris");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        if (!username.trim()) {
          throw new Error("Veuillez saisir un nom d'utilisateur.");
        }

        // Create Firebase account
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);

        const uid = userCredential.user.uid;

        // Set user profile in Auth
        await updateProfile(userCredential.user, {
          displayName: username,
        });

        // Determine role: if it matches developer's email, make them admin for instant demo
        const role = email.toLowerCase() === "fthibautb@gmail.com" ? "admin" : "user";

        // Save profile in Firestore
        await setDoc(doc(db, "users", uid), {
          id: uid,
          username: username,
          email: email,
          sendTime: sendTime,
          timezone: timezone,
          status: role === "admin" ? "actif" : "inscrit_non_abonné", // admins are active immediately
          role: role,
          createdAt: new Date().toISOString(),
        });

        onAuthSuccess(uid);
      } else {
        // Sign in
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        onAuthSuccess(userCredential.user.uid);
      }
    } catch (err: any) {
      console.error(err);
      let frenchError = err.message;
      if (err.code === "auth/email-already-in-use") {
        frenchError = "Cette adresse email est déjà utilisée.";
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        frenchError = "Adresse email ou mot de passe incorrect.";
      } else if (err.code === "auth/weak-password") {
        frenchError = "Le mot de passe doit contenir au moins 6 caractères.";
      }
      setError(frenchError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" id="login-container">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden transition-all duration-300">
        
        {/* Banner */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-8 text-white text-center relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-xl"></div>
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/10 rounded-full blur-xl"></div>
          
          <div className="inline-flex p-3 bg-white/10 rounded-xl mb-4 backdrop-blur-md">
            <Sparkles className="w-8 h-8 text-emerald-100 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold font-display tracking-tight">Daily Inspiring Quotes</h1>
          <p className="text-emerald-100/90 text-sm mt-1">Commencez chaque journée avec clarté et bienveillance</p>
        </div>

        {/* Content Form */}
        <div className="p-8">
          {/* Tabs */}
          <div className="flex border-b border-slate-100 mb-6" id="login-tabs">
            <button
              id="login-tab-signin"
              type="button"
              className={`flex-1 pb-3 text-center text-sm font-semibold transition-all duration-200 ${
                !isRegister ? "border-b-2 border-emerald-500 text-slate-800" : "text-slate-400 hover:text-slate-600"
              }`}
              onClick={() => { setIsRegister(false); setError(null); }}
            >
              Connexion
            </button>
            <button
              id="login-tab-register"
              type="button"
              className={`flex-1 pb-3 text-center text-sm font-semibold transition-all duration-200 ${
                isRegister ? "border-b-2 border-emerald-500 text-slate-800" : "text-slate-400 hover:text-slate-600"
              }`}
              onClick={() => { setIsRegister(true); setError(null); }}
            >
              Créer un compte
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-rose-50 text-rose-600 rounded-lg text-xs font-medium border border-rose-100">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" id="auth-form">
            {isRegister && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <UserIcon className="w-3.5 h-3.5" /> Nom d'utilisateur
                </label>
                <input
                  id="username-input"
                  type="text"
                  required
                  placeholder="Ex: Sophie"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Adresse email
              </label>
              <input
                id="email-input"
                type="email"
                required
                placeholder="sophie@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <Key className="w-3.5 h-3.5" /> Mot de passe
              </label>
              <input
                id="password-input"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
              />
            </div>

            {isRegister && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Heure d'envoi
                  </label>
                  <input
                    id="sendtime-input"
                    type="time"
                    required
                    value={sendTime}
                    onChange={(e) => setSendTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" /> Fuseau horaire
                  </label>
                  <select
                    id="timezone-input"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs h-[38px]"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                    {timezone && !COMMON_TIMEZONES.includes(timezone) && (
                      <option value={timezone}>{timezone}</option>
                    )}
                  </select>
                </div>
              </div>
            )}

            <button
              id="auth-submit-button"
              type="submit"
              disabled={loading}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3 px-4 rounded-xl shadow-md transition-all duration-200 flex items-center justify-center gap-2 text-sm mt-6 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  {isRegister ? "Créer mon compte" : "Se connecter"}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Test credentials helper */}
          <div className="mt-8 pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-400">
              Astuce : Utilisez l'email <span className="font-semibold text-slate-500">fthibautb@gmail.com</span> pour être administrateur d'office.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
