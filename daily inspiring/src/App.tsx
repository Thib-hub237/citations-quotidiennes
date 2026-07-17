import React, { useState, useEffect } from "react";
import { 
  auth, 
  db, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  onAuthStateChanged,
  signOut,
  collection,
  getDocs,
  query,
  where,
  orderBy
} from "./firebase";
import { 
  Sparkles, 
  Clock, 
  LogOut, 
  Mail, 
  CreditCard, 
  ShieldCheck, 
  MessageSquare, 
  History, 
  Sliders, 
  User as UserIcon,
  HelpCircle,
  TrendingUp,
  Globe,
  Loader2,
  Calendar
} from "lucide-react";
import LoginScreen from "./components/LoginScreen";
import StripeSimulation from "./components/StripeSimulation";
import CommentsSection from "./components/CommentsSection";
import MessageSection from "./components/MessageSection";
import AdminPanel from "./components/AdminPanel";

interface UserProfile {
  id: string;
  username: string;
  email: string;
  sendTime: string;
  timezone: string;
  status: "inscrit_non_abonné" | "en attente de validation" | "actif" | "bloqué" | "désabonné";
  role: "user" | "admin";
  createdAt: string;
}

interface QuoteHistory {
  id: string;
  quote: string;
  author: string;
  companionText: string;
  imageUrl: string;
  sentAt: string;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userHistory, setUserHistory] = useState<QuoteHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showStripeSimulator, setShowStripeSimulator] = useState(false);

  // Profile preferences state
  const [prefSendTime, setPrefSendTime] = useState("08:00");
  const [prefTimezone, setPrefTimezone] = useState("Europe/Paris");
  const [prefImageModel, setPrefImageModel] = useState("imagen-4");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Navigation tab for active users
  const [activeTab, setActiveTab] = useState<"inspiration" | "community" | "support" | "admin">("inspiration");

  // Load User profile from Firestore
  const loadUserProfile = async (uid: string) => {
    try {
      const userDoc = await getDoc(doc(db, "users", uid));
      if (userDoc.exists()) {
        const data = userDoc.data() as UserProfile;
        setUserProfile(data);
        setPrefSendTime(data.sendTime || "08:00");
        setPrefTimezone(data.timezone || "Europe/Paris");
        setPrefImageModel((data as any).imageModel || "imagen-4");
        
        // If user is admin or active, load their history
        if (data.status === "actif" || data.role === "admin") {
          loadUserHistory(uid);
        }
      } else {
        // Fallback or create if auth exists but no profile
        console.error("No profile document found in Firestore.");
      }
    } catch (err) {
      console.error("Error loading user profile:", err);
    } finally {
      setLoading(false);
    }
  };

  // Load user quotes history
  const loadUserHistory = async (uid: string) => {
    try {
      setHistoryLoading(true);
      const q = query(
        collection(db, "quotesHistory"),
        where("userId", "==", uid),
        orderBy("sentAt", "desc")
      );
      const snapshot = await getDocs(q);
      const list: QuoteHistory[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          quote: data.quote || "",
          author: data.author || "",
          companionText: data.companionText || "",
          imageUrl: data.imageUrl || "",
          sentAt: data.sentAt ? (data.sentAt.toDate ? data.sentAt.toDate().toISOString() : data.sentAt) : "",
        });
      });
      setUserHistory(list);
    } catch (err) {
      console.error("Error loading quotes history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
        loadUserProfile(user.uid);
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Handle Preferences update
  const handleUpdatePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSavingPrefs(true);
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        sendTime: prefSendTime,
        timezone: prefTimezone,
        imageModel: prefImageModel
      });
      setUserProfile((prev: any) => prev ? { ...prev, sendTime: prefSendTime, timezone: prefTimezone, imageModel: prefImageModel } : null);
      alert("Vos préférences d'envoi quotidien ont été mises à jour avec succès !");
    } catch (err) {
      console.error("Error updating preferences:", err);
      alert("Une erreur s'est produite lors de l'enregistrement.");
    } finally {
      setSavingPrefs(false);
    }
  };

  // Re-subscribe or cancel subscription (pass back to unsubscribed)
  const handleUnsubscribe = async () => {
    if (!currentUser) return;
    const confirmUnsub = window.confirm("Voulez-vous vraiment vous désabonner ? Vous cesserez de recevoir vos emails de citations quotidiennes.");
    if (!confirmUnsub) return;

    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        status: "désabonné"
      });
      setUserProfile((prev: any) => prev ? { ...prev, status: "désabonné" } : null);
      alert("Vous vous êtes désabonné. Votre statut est mis à jour.");
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
      setUserProfile(null);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mb-4" />
        <p className="text-sm font-semibold text-slate-600">Chargement de votre espace personnel...</p>
      </div>
    );
  }

  // Not logged in -> Show Auth screens
  if (!currentUser || !userProfile) {
    return <LoginScreen onAuthSuccess={(uid) => loadUserProfile(uid)} />;
  }

  // Stripe checkout screen overlay
  if (showStripeSimulator) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <StripeSimulation
          userId={currentUser.uid}
          onPaymentSuccess={() => {
            setShowStripeSimulator(false);
            loadUserProfile(currentUser.uid);
          }}
          onCancel={() => setShowStripeSimulator(false)}
        />
      </div>
    );
  }

  // Determine standard role
  const isBlocked = userProfile.status === "bloqué";
  const isUnsubscribed = userProfile.status === "désabonné";
  const isNotSubscribed = userProfile.status === "inscrit_non_abonné";
  const isPendingValidation = userProfile.status === "en attente de validation";
  const isActive = userProfile.status === "actif" || userProfile.role === "admin";

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-800 flex flex-col font-sans" id="app-root">
      
      {/* Universal Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-50 shadow-sm" id="main-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl shadow-sm">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <span className="font-bold text-slate-900 font-display tracking-tight text-sm sm:text-base">Daily Inspiring Quotes</span>
              <span className="text-[10px] text-slate-400 font-medium block -mt-1 sm:inline sm:ml-2 sm:-mt-0">Mindset & Estime de soi</span>
            </div>
          </div>

          {/* User controls / role status info */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end text-xs">
              <span className="font-bold text-slate-800">{userProfile.username}</span>
              <span className="text-[9px] text-slate-400">
                {userProfile.role === "admin" ? "Administrateur" : `Abonnement : ${userProfile.status}`}
              </span>
            </div>
            <button
              id="header-logout-btn"
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-rose-500 rounded-xl transition-all hover:bg-rose-50 cursor-pointer"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* BLOCKED SCREEN */}
        {isBlocked && (
          <div className="max-w-2xl mx-auto space-y-6" id="blocked-screen">
            <div className="bg-white rounded-2xl border border-rose-100 p-8 text-center shadow-lg space-y-4">
              <div className="inline-flex p-3 bg-rose-50 text-rose-500 rounded-full">
                <HelpCircle className="w-12 h-12" />
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900">Compte Suspendu</h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                Votre accès au service Daily Inspiring Quotes a été suspendu par l'administration. Veuillez contacter le support pour résoudre ce différend ou demander le déblocage.
              </p>
            </div>
            
            {/* Contact Admin Frame for Blocked user */}
            <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Écrire à l'Administrateur</h3>
              <MessageSection
                currentUserId={currentUser.uid}
                currentUsername={userProfile.username}
                targetUserId={currentUser.uid}
              />
            </div>
          </div>
        )}

        {/* NOT SUBSCRIBED SCREEN */}
        {isNotSubscribed && (
          <div className="max-w-4xl mx-auto space-y-8" id="not-subscribed-screen">
            {/* Majestic pricing promo cards */}
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-extrabold font-display text-slate-900 tracking-tight">Célébrez chaque matin avec inspiration</h1>
              <p className="text-sm text-slate-500 max-w-lg mx-auto">
                Inscrivez-vous pour recevoir tous les matins par email une citation de motivation unique accompagnée d'une œuvre d'art IA personnalisée.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Feature card 1 */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-2.5">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg w-fit">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Grounded Wisdom</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Notre algorithme Gemini explore les discours de figures emblématiques pour dénicher des pensées sincères d'estime de soi.
                </p>
              </div>

              {/* Feature card 2 */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-2.5">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg w-fit">
                  <Calendar className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Œuvres d'Art IA</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  L'image de l'email incorpore l'écriture même de la citation au cœur d'un design visuel de haute volée généré par IA.
                </p>
              </div>

              {/* Feature card 3 */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-2.5">
                <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg w-fit">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Horaire sur mesure</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Choisissez précisément l'heure d'envoi en adéquation avec votre rythme matinal et votre fuseau horaire.
                </p>
              </div>
            </div>

            {/* Subscribe Checkout promo card */}
            <div className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl p-8 text-white flex flex-col md:flex-row items-center justify-between shadow-xl relative overflow-hidden gap-6">
              <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full blur-2xl"></div>
              <div className="space-y-2 max-w-md">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full text-emerald-50">Abonnement Mensuel</span>
                <h2 className="text-2xl font-bold font-display leading-tight">Débloquez l'Inspiration Quotidienne complète</h2>
                <p className="text-xs text-emerald-50/80 leading-relaxed">
                  Pour seulement <span className="font-bold">9.99 € / mois</span>, commencez l'aventure. Votre paiement Stripe est crypté et sécurisé.
                </p>
              </div>
              <div className="shrink-0 space-y-2 text-center md:text-right">
                <button
                  id="btn-trigger-subscribe"
                  onClick={() => setShowStripeSimulator(true)}
                  className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl shadow-lg hover:shadow-xl transition-all cursor-pointer text-xs inline-flex items-center gap-1.5"
                >
                  <CreditCard className="w-4 h-4" /> S'abonner via Stripe
                </button>
                <p className="text-[10px] text-emerald-100/70">Annulation en un clic à tout moment</p>
              </div>
            </div>

            {/* Message Admin to subscribe/help */}
            <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Des questions ? Écrivez en privé à l'administrateur</h3>
              <MessageSection
                currentUserId={currentUser.uid}
                currentUsername={userProfile.username}
                targetUserId={currentUser.uid}
              />
            </div>
          </div>
        )}

        {/* PENDING VALIDATION SCREEN */}
        {isPendingValidation && (
          <div className="max-w-2xl mx-auto space-y-6" id="pending-validation-screen">
            <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-lg space-y-4">
              <div className="inline-flex p-3 bg-amber-50 text-amber-500 rounded-full animate-pulse">
                <Clock className="w-12 h-12" />
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900">En attente de validation manuelle</h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                Votre transaction de <span className="font-semibold text-slate-800">9.99 €</span> a bien été confirmée par Stripe. Notre équipe administrative valide manuellement votre compte sous peu pour que vous commenciez à recevoir vos emails quotidiens.
              </p>
              <div className="text-[10px] bg-amber-50 text-amber-800 font-semibold px-3 py-1 rounded-full w-fit mx-auto border border-amber-100">
                Paiement Enregistré
              </div>
            </div>

            {/* Support Message Box */}
            <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Besoin d'aide ? Messagerie support administrative</h3>
              <MessageSection
                currentUserId={currentUser.uid}
                currentUsername={userProfile.username}
                targetUserId={currentUser.uid}
              />
            </div>
          </div>
        )}

        {/* UN-SUBSCRIBED RE-JOIN SCREEN */}
        {isUnsubscribed && (
          <div className="max-w-2xl mx-auto space-y-6 animate-fade-in" id="unsubscribed-screen">
            <div className="bg-white rounded-2xl border border-orange-200 p-8 text-center shadow-lg space-y-4">
              <div className="inline-flex p-3 bg-orange-50 text-orange-500 rounded-full">
                <Calendar className="w-12 h-12" />
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900">Vous êtes désabonné</h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                Vous avez choisi de suspendre vos inspirations quotidiennes. Vous pouvez réactiver votre abonnement à tout moment pour recommencer à cultiver votre esprit matinal positif.
              </p>
              <button
                id="btn-re-subscribe"
                onClick={() => setShowStripeSimulator(true)}
                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Réactiver mon abonnement
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE / ADMIN CONTENT */}
        {isActive && (
          <div className="space-y-8" id="active-dashboard">
            
            {/* Admin and User Navigation Tabs */}
            <div className="flex border-b border-slate-200 mb-6 gap-2 bg-white p-1.5 rounded-xl border border-slate-100 max-w-fit shadow-sm" id="dashboard-navbar">
              <button
                id="tab-inspiration"
                onClick={() => setActiveTab("inspiration")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === "inspiration" ? "bg-slate-900 text-white shadow" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Mon Inspiration
              </button>
              <button
                id="tab-community"
                onClick={() => setActiveTab("community")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === "community" ? "bg-slate-900 text-white shadow" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Espace Communautaire
              </button>
              <button
                id="tab-support"
                onClick={() => setActiveTab("support")}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === "support" ? "bg-slate-900 text-white shadow" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Mail className="w-3.5 h-3.5" /> Écrire à l'Admin
              </button>
              {userProfile.role === "admin" && (
                <button
                  id="tab-admin"
                  onClick={() => setActiveTab("admin")}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer text-indigo-700 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 ${
                    activeTab === "admin" ? "bg-indigo-900! text-white! border-indigo-900 shadow" : ""
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" /> Console Admin
                </button>
              )}
            </div>

            {/* TAB 1: INSPIRATION & HISTORY */}
            {activeTab === "inspiration" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="inspiration-tab-content">
                
                {/* Current inspiration card (Left columns) */}
                <div className="lg:col-span-2 space-y-6">
                  {userHistory.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-slate-100 p-8 text-center space-y-6 shadow-sm">
                      <div className="p-4 bg-emerald-50 rounded-full w-fit mx-auto text-emerald-500">
                        <Sparkles className="w-8 h-8 animate-spin" />
                      </div>
                      <div className="space-y-2">
                        <h2 className="text-xl font-bold font-display text-slate-800">Prêt pour votre première inspiration ?</h2>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                          Votre heure d'envoi préférée est configurée à <span className="font-semibold text-slate-700">{prefSendTime}</span>. Notre planificateur automatique vous transmettra votre première citation à cette heure précise.
                        </p>
                      </div>

                      {/* Demo presentation default card */}
                      <div className="border-t border-slate-100 pt-6 text-left space-y-4">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">Exemple d'inspiration matinale</span>
                        <div className="bg-slate-50 rounded-2xl overflow-hidden border border-slate-100">
                          <img 
                            src="https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=600&h=400&q=80" 
                            alt="Visual placeholder" 
                            className="w-full h-[180px] object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="p-5 space-y-3">
                            <p className="text-sm italic font-semibold text-slate-800 leading-relaxed">
                              "Le plus grand secret du bonheur est d'être bien avec soi-même."
                            </p>
                            <p className="text-xs font-bold text-slate-500">— Socrate</p>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              Socrate, père fondateur de la philosophie morale occidentale. Ce précepte met en avant la recherche de la paix intérieure et de l'harmonie de l'âme comme clé ultime de l'épanouissement humain.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Real active quote
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden" id="active-quote-card">
                      <div className="p-4 bg-slate-900 text-white flex justify-between items-center text-xs font-semibold">
                        <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-emerald-400" /> Inspiration du Jour</span>
                        <span className="text-[10px] text-slate-400">Reçu le {new Date(userHistory[0].sentAt).toLocaleDateString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      
                      {/* Quote image rendered by IA */}
                      <div className="relative">
                        <img 
                          src={userHistory[0].imageUrl} 
                          alt="Citation illustrée par l'IA" 
                          className="w-full max-h-[500px] object-cover mx-auto"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Content panel */}
                      <div className="p-6 sm:p-8 space-y-4">
                        <blockquote className="bg-slate-50 border-l-4 border-slate-700 p-5 rounded-r-2xl space-y-2">
                          <p className="text-base sm:text-lg italic font-bold text-slate-900 leading-relaxed">
                            "{userHistory[0].quote}"
                          </p>
                          <footer className="text-xs font-extrabold text-slate-500 text-right">
                            — {userHistory[0].author}
                          </footer>
                        </blockquote>

                        <div className="space-y-1.5">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Origine et contexte</h4>
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                            {userHistory[0].companionText}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* HISTORY GALLERY */}
                  {userHistory.length > 1 && (
                    <div className="space-y-3" id="history-gallery-wrapper">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <History className="w-4 h-4" /> Vos inspirations précédentes
                      </h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {userHistory.slice(1).map((entry) => (
                          <div key={entry.id} className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                            <img 
                              src={entry.imageUrl} 
                              alt="Quote card" 
                              className="w-full h-[160px] object-cover"
                              referrerPolicy="no-referrer"
                            />
                            <div className="p-4 flex-1 flex flex-col justify-between">
                              <p className="text-xs font-bold text-slate-800 italic line-clamp-2">"{entry.quote}"</p>
                              <div className="flex justify-between items-end mt-3 border-t border-slate-50 pt-2 text-[10px] text-slate-400">
                                <span className="font-bold text-slate-500">— {entry.author}</span>
                                <span>{new Date(entry.sentAt).toLocaleDateString("fr-FR")}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Preferences scheduling sidebar (Right column) */}
                <div className="lg:col-span-1 space-y-6">
                  <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-5" id="preferences-settings-card">
                    <div className="flex items-center gap-2 border-b border-slate-50 pb-3">
                      <Sliders className="w-4.5 h-4.5 text-emerald-600" />
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Réglages Matinals</h3>
                    </div>

                    <form onSubmit={handleUpdatePreferences} className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Heure d'envoi quotidienne
                        </label>
                        <input
                          id="pref-send-time"
                          type="time"
                          value={prefSendTime}
                          onChange={(e) => setPrefSendTime(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5" /> Fuseau horaire
                        </label>
                        <select
                          id="pref-timezone"
                          value={prefTimezone}
                          onChange={(e) => setPrefTimezone(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 h-[34px]"
                        >
                          <option value="Europe/Paris">Europe/Paris (Paris)</option>
                          <option value="Europe/London">Europe/London (Londres)</option>
                          <option value="America/New_York">America/New_York (New York)</option>
                          <option value="America/Los_Angeles">America/Los_Angeles (Los Angeles)</option>
                          <option value="Asia/Tokyo">Asia/Tokyo (Tokyo)</option>
                          <option value="Asia/Dubai">Asia/Dubai (Dubaï)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Modèle d'image IA
                        </label>
                        <select
                          id="pref-imagemodel"
                          value={prefImageModel}
                          onChange={(e) => setPrefImageModel(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 h-[34px]"
                        >
                          <option value="imagen-4">Imagen 4 (Par défaut)</option>
                          <option value="nano">Nano (Minimaliste & Tracé Épuré)</option>
                          <option value="banana">Banana (Fun, Jaune Pop & Amical)</option>
                          <option value="pro">Pro (Ultra Artistique & Cinématique)</option>
                          <option value="lite">Lite (Douces Couleurs Pastel)</option>
                        </select>
                      </div>

                      <button
                        id="pref-save-btn"
                        type="submit"
                        disabled={savingPrefs}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        {savingPrefs ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                        Enregistrer mes préférences
                      </button>
                    </form>

                    {/* Subscription status info & cancel */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-medium">Abonnement actif</span>
                      <button
                        id="btn-unsubscribe-action"
                        onClick={handleUnsubscribe}
                        className="text-rose-500 hover:text-rose-700 font-bold transition-colors cursor-pointer"
                      >
                        Se désabonner
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SPACE DISCUSSION / COMMENTS */}
            {activeTab === "community" && (
              <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 shadow-sm space-y-6" id="community-tab-content">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Espace d'Échanges de Groupe</h2>
                  <p className="text-xs text-slate-400">Partagez votre philosophie positive et vos ressentis avec les autres abonnés.</p>
                </div>
                
                <CommentsSection
                  currentUserId={currentUser.uid}
                  currentUsername={userProfile.username}
                  userRole={userProfile.role}
                />
              </div>
            )}

            {/* TAB 3: SUPPORT PRIVATE MESSAGING */}
            {activeTab === "support" && (
              <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 shadow-sm space-y-6" id="support-tab-content">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Assistance & Correspondance Privée</h2>
                  <p className="text-xs text-slate-400">Échangez en direct de manière confidentielle avec l'administrateur de la plateforme.</p>
                </div>

                <MessageSection
                  currentUserId={currentUser.uid}
                  currentUsername={userProfile.username}
                  targetUserId={currentUser.uid}
                />
              </div>
            )}

            {/* TAB 4: ADMIN CONSOLE */}
            {activeTab === "admin" && userProfile.role === "admin" && (
              <div className="max-w-5xl mx-auto" id="admin-tab-content">
                <AdminPanel
                  adminUserId={currentUser.uid}
                  adminUsername={userProfile.username}
                />
              </div>
            )}

          </div>
        )}

      </main>

      {/* Elegant minimalist footer */}
      <footer className="py-6 border-t border-slate-100 text-center text-[10px] text-slate-400 mt-12 bg-white" id="main-footer">
        <div className="max-w-7xl mx-auto px-4">
          <p>© 2026 Daily Inspiring Quotes. Tous droits réservés.</p>
          <p className="mt-1">Sécurisé par Firebase Auth & Stripe. Grounded on Google Search Wisdom.</p>
        </div>
      </footer>
      
    </div>
  );
}
