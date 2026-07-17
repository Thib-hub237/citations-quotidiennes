import React, { useState, useEffect } from "react";
import { 
  db, 
  collection, 
  getDocs, 
  doc, 
  updateDoc, 
  googleProvider, 
  signInWithPopup,
  auth
} from "../firebase";
import { 
  Users, 
  Mail, 
  Play, 
  ShieldAlert, 
  MessageSquare, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Send,
  Loader2,
  Lock,
  Unlock,
  Sparkles
} from "lucide-react";
import MessageSection from "./MessageSection";

interface UserProfile {
  id: string;
  username: string;
  email: string;
  sendTime: string;
  timezone: string;
  status: string;
  role: string;
  createdAt: string;
}

interface QuoteHistory {
  id: string;
  userId: string;
  userEmail: string;
  username: string;
  quote: string;
  author: string;
  companionText: string;
  imageUrl: string;
  sentAt: any;
}

interface SystemConfig {
  adminGmailConnected: boolean;
  adminEmail: string | null;
  adminName: string | null;
  resendApiKey: string | null;
  resendFromEmail: string | null;
  activeProvider: "gmail" | "resend" | null;
}

interface AdminPanelProps {
  adminUserId: string;
  adminUsername: string;
}

export default function AdminPanel({ adminUserId, adminUsername }: AdminPanelProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [history, setHistory] = useState<QuoteHistory[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Tab states
  const [activeSubTab, setActiveSubTab] = useState<"users" | "gmail" | "history" | "messages">("users");

  // Chat state
  const [selectedChatUserId, setSelectedChatUserId] = useState<string | null>(null);
  const [selectedChatUsername, setSelectedChatUsername] = useState<string | null>(null);

  // Loading indicator for background tasks
  const [engineLoading, setEngineLoading] = useState(false);
  const [quoteTriggerUser, setQuoteTriggerUser] = useState<string>("");
  const [adminSelectedModel, setAdminSelectedModel] = useState<string>("imagen-4");
  const [triggeringQuote, setTriggeringQuote] = useState(false);

  // Scheduling Simulation State
  const [simulationMode, setSimulationMode] = useState<"time" | "force">("time");
  const [simulatedTime, setSimulatedTime] = useState("08:00");
  const [simTargetUser, setSimTargetUser] = useState("");
  const [ignoreAlreadySent, setIgnoreAlreadySent] = useState(true);
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);

  // Resend Config State
  const [inputResendApiKey, setInputResendApiKey] = useState("");
  const [inputResendFromEmail, setInputResendFromEmail] = useState("onboarding@resend.dev");
  const [activeProvider, setActiveProvider] = useState<"gmail" | "resend">("gmail");
  const [savingResend, setSavingResend] = useState(false);

  // Fetch all users
  const loadUsers = async () => {
    try {
      setLoading(true);
      const querySnapshot = await getDocs(collection(db, "users"));
      const list: UserProfile[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          username: data.username || "Utilisateur",
          email: data.email || "",
          sendTime: data.sendTime || "08:00",
          timezone: data.timezone || "Europe/Paris",
          status: data.status || "inscrit_non_abonné",
          role: data.role || "user",
          createdAt: data.createdAt || "",
        });
      });
      setUsers(list);
    } catch (err) {
      console.error("Error loading users:", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all quote histories
  const loadHistory = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "quotesHistory"));
      const list: QuoteHistory[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          userId: data.userId || "",
          userEmail: data.userEmail || "",
          username: data.username || "Utilisateur",
          quote: data.quote || "",
          author: data.author || "",
          companionText: data.companionText || "",
          imageUrl: data.imageUrl || "",
          sentAt: data.sentAt ? (data.sentAt.toDate ? data.sentAt.toDate() : new Date(data.sentAt)) : null,
        });
      });
      // Sort newest first
      list.sort((a, b) => {
        const timeA = a.sentAt ? new Date(a.sentAt).getTime() : 0;
        const timeB = b.sentAt ? new Date(b.sentAt).getTime() : 0;
        return timeB - timeA;
      });
      setHistory(list);
    } catch (err) {
      console.error("Error loading history:", err);
    }
  };

  // Fetch Admin system Gmail config from our custom Express API
  const loadSystemConfig = async () => {
    try {
      const res = await fetch("/api/admin/system-config");
      if (res.ok) {
        const data = await res.json();
        setSystemConfig(data);
        if (data.resendApiKey) {
          setInputResendApiKey(data.resendApiKey);
        }
        if (data.resendFromEmail) {
          setInputResendFromEmail(data.resendFromEmail);
        }
        if (data.activeProvider) {
          setActiveProvider(data.activeProvider);
        }
      }
    } catch (err) {
      console.error("Error getting system config:", err);
    }
  };

  const saveResendConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingResend(true);
    try {
      const res = await fetch("/api/admin/save-resend-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resendApiKey: inputResendApiKey,
          resendFromEmail: inputResendFromEmail,
          activeProvider: activeProvider,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert("Configuration de messagerie enregistrée avec succès !");
        loadSystemConfig();
      } else {
        alert(`Échec : ${data.error || "Une erreur est survenue."}`);
      }
    } catch (err) {
      console.error(err);
      alert("Erreur lors de la sauvegarde.");
    } finally {
      setSavingResend(false);
    }
  };

  useEffect(() => {
    loadUsers();
    loadHistory();
    loadSystemConfig();
  }, []);

  // Connect Admin Gmail account via Google login
  const connectAdminGmail = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = (result as any)._credential || (result as any).credential;
      const accessToken = credential?.accessToken;

      if (!accessToken) {
        alert("Impossible de récupérer le jeton d'accès Google.");
        return;
      }

      // Save token to backend API
      const res = await fetch("/api/admin/save-gmail-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: accessToken,
          email: result.user.email,
          name: result.user.displayName,
        }),
      });

      if (res.ok) {
        alert("Compte Gmail connecté avec succès pour l'envoi d'emails !");
        loadSystemConfig();
      } else {
        const errData = await res.json();
        alert(`Erreur backend: ${errData.error}`);
      }
    } catch (err: any) {
      console.error("Gmail authorization failed:", err);
      alert("La connexion Gmail a échoué.");
    }
  };

  // Manual check trigger with simulation parameters
  const triggerEngineCheck = async () => {
    setEngineLoading(true);
    setSimulationLogs([]);
    try {
      const payload: any = {
        ignoreLastSent: ignoreAlreadySent
      };

      if (simulationMode === "force") {
        if (!simTargetUser) {
          alert("Veuillez sélectionner un utilisateur pour forcer l'envoi.");
          setEngineLoading(false);
          return;
        }
        payload.forceUserId = simTargetUser;
      } else {
        payload.fakeTime = simulatedTime;
      }

      const res = await fetch("/api/trigger-check", { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok) {
        if (data.messages && data.messages.length > 0) {
          setSimulationLogs(data.messages);
        } else {
          setSimulationLogs([`Moteur exécuté. Traités : ${data.processed}, Envoyés : ${data.sent}`]);
        }
        loadHistory();
        loadUsers();
      } else {
        alert(`Échec : ${data.error || "Erreur lors du déclenchement."}`);
        if (data.messages) {
          setSimulationLogs(data.messages);
        }
      }
    } catch (err: any) {
      console.error(err);
      alert("Erreur lors de la communication avec le serveur.");
    } finally {
      setEngineLoading(false);
    }
  };

  // Direct test quote email send
  const triggerDirectQuote = async () => {
    if (!quoteTriggerUser) {
      alert("Veuillez sélectionner un utilisateur.");
      return;
    }

    setTriggeringQuote(true);
    try {
      const res = await fetch("/api/admin/trigger-test-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          userId: quoteTriggerUser,
          imageModel: adminSelectedModel
        }),
      });

      if (res.ok) {
        alert("Félicitations ! L'image de citation générée par IA a été créée et envoyée par email avec succès !");
        loadHistory();
      } else {
        const data = await res.json();
        alert(`Échec : ${data.error}`);
      }
    } catch (err) {
      console.error(err);
      alert("Erreur de communication avec le serveur.");
    } finally {
      setTriggeringQuote(false);
    }
  };

  // Update user status
  const updateUserStatus = async (userId: string, status: string) => {
    try {
      const userRef = doc(db, "users", userId);
      await updateDoc(userRef, { status: status });
      alert(`Statut de l'utilisateur modifié à : ${status}`);
      loadUsers();
    } catch (err) {
      console.error(err);
      alert("Erreur de modification du statut.");
    }
  };

  // Render Sub Tabs Content
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" id="admin-panel-container">
      {/* Title Header */}
      <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base font-bold font-display">Console d'Administration Globale</h2>
        </div>
        <div className="text-[10px] bg-white/15 px-3 py-1 rounded-full text-slate-300 font-semibold tracking-wider uppercase">
          Accès Admin
        </div>
      </div>

      {/* Action panel headers / Submenus */}
      <div className="flex border-b border-slate-100 bg-slate-50 px-4" id="admin-tabs">
        <button
          id="admin-tab-users"
          onClick={() => setActiveSubTab("users")}
          className={`px-4 py-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === "users" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Utilisateurs & Demandes
        </button>
        <button
          id="admin-tab-gmail"
          onClick={() => setActiveSubTab("gmail")}
          className={`px-4 py-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === "gmail" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> Configuration Messagerie
        </button>
        <button
          id="admin-tab-history"
          onClick={() => setActiveSubTab("history")}
          className={`px-4 py-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === "history" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> Historique Général des Quotes
        </button>
        <button
          id="admin-tab-messages"
          onClick={() => setActiveSubTab("messages")}
          className={`px-4 py-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === "messages" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" /> Messageries Privées
        </button>
      </div>

      <div className="p-6">
        {/* USERS & REQUESTS TAB */}
        {activeSubTab === "users" && (
          <div className="space-y-6" id="admin-tab-users-content">
            {/* Quick Actions engine runner */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-5 rounded-xl border border-slate-150">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 text-indigo-500" /> Simulateur de Planification
                  </h3>
                  <span className="text-[9px] bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold px-1.5 py-0.5 rounded">
                    Diagnostic Actif
                  </span>
                </div>
                
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Le moteur d'envoi s'arrête lorsque l'application se met en veille. Utilisez ces outils pour simuler les envois et diagnostiquer les échecs de livraison.
                </p>

                {/* Mode selectors */}
                <div className="flex gap-2 p-0.5 bg-slate-200/60 rounded-lg text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSimulationMode("time")}
                    className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                      simulationMode === "time" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Simuler une Heure
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulationMode("force")}
                    className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                      simulationMode === "force" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Forcer un Utilisateur
                  </button>
                </div>

                {/* Conditional Inputs */}
                {simulationMode === "time" ? (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-600 font-semibold">Simuler l'heure actuelle de l'application :</label>
                    <input
                      type="time"
                      value={simulatedTime}
                      onChange={(e) => setSimulatedTime(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg text-xs px-2.5 py-1 focus:outline-none h-[32px] font-mono font-medium"
                    />
                    <p className="text-[9px] text-slate-400">
                      Vérifie tous les utilisateurs programmés à cette heure précise (+/- 15min) dans leur fuseau horaire.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-600 font-semibold">Utilisateur cible du forçage :</label>
                    <select
                      value={simTargetUser}
                      onChange={(e) => setSimTargetUser(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg text-xs px-2 py-1 focus:outline-none h-[32px]"
                    >
                      <option value="">Sélectionnez un utilisateur à forcer...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.username} ({u.email})
                        </option>
                      ))}
                    </select>
                    <p className="text-[9px] text-slate-400">
                      Génère et envoie directement la citation du jour à cet utilisateur en ignorant l'heure d'envoi paramétrée.
                    </p>
                  </div>
                )}

                {/* Global simulation controls */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    id="chk-ignore-sent"
                    checked={ignoreAlreadySent}
                    onChange={(e) => setIgnoreAlreadySent(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3 h-3 cursor-pointer"
                  />
                  <label htmlFor="chk-ignore-sent" className="text-[10px] text-slate-600 font-bold select-none cursor-pointer">
                    Autoriser l'envoi même s'il a déjà reçu aujourd'hui
                  </label>
                </div>

                <button
                  id="btn-run-check"
                  disabled={engineLoading || (simulationMode === "force" && !simTargetUser)}
                  onClick={triggerEngineCheck}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  {engineLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {simulationMode === "time" ? "Lancer le cycle de simulation d'heure" : "Forcer l'envoi planifié"}
                </button>

                {/* Simulation Logs display */}
                {simulationLogs.length > 0 && (
                  <div className="mt-3 p-3 bg-slate-900 border border-slate-950 rounded-lg max-h-[140px] overflow-y-auto space-y-1 font-mono text-[9px] text-indigo-300 shadow-inner">
                    <div className="text-[8px] uppercase tracking-wider font-bold text-slate-400 border-b border-slate-800 pb-1 mb-1">
                      Journal du Diagnostic
                    </div>
                    {simulationLogs.map((log, index) => (
                      <div key={index} className={log.startsWith("Succès") ? "text-emerald-400" : log.startsWith("Échec") || log.startsWith("Erreur") ? "text-rose-400" : "text-slate-300"}>
                        &gt; {log}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" /> Envoyer de l'Inspiration en Direct
                </h3>
                <p className="text-[10px] text-slate-500">
                  Générez instantanément une citation avec recherche Google Search + image IA, et envoyez-la immédiatement par email.
                </p>
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      id="quote-target-user-select"
                      value={quoteTriggerUser}
                      onChange={(e) => setQuoteTriggerUser(e.target.value)}
                      className="flex-1 bg-white border border-slate-200 rounded-lg text-xs px-2 py-1 focus:outline-none h-[32px]"
                    >
                      <option value="">Sélectionnez un utilisateur...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.username} ({u.email}) - {u.status}
                        </option>
                      ))}
                    </select>
                    
                    <select
                      id="quote-target-model-select"
                      value={adminSelectedModel}
                      onChange={(e) => setAdminSelectedModel(e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg text-xs px-2 py-1 focus:outline-none h-[32px]"
                    >
                      <option value="imagen-4">Imagen 4 (Par défaut)</option>
                      <option value="nano">Nano</option>
                      <option value="banana">Banana</option>
                      <option value="pro">Pro</option>
                      <option value="lite">Lite</option>
                    </select>
                  </div>
                  <button
                    id="btn-send-instant"
                    disabled={triggeringQuote || !quoteTriggerUser}
                    onClick={triggerDirectQuote}
                    className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {triggeringQuote ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                    Générer & Envoyer immédiatement
                  </button>
                </div>
              </div>
            </div>

            {/* Users List table */}
            <div className="overflow-x-auto rounded-xl border border-slate-150">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-150 text-slate-500 font-semibold">
                    <th className="p-3">Utilisateur</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Création</th>
                    <th className="p-3">Préférence d'envoi</th>
                    <th className="p-3">Statut actuel</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {users.map((u) => {
                    const statusColors: Record<string, string> = {
                      "inscrit_non_abonné": "bg-slate-100 text-slate-600",
                      "en attente de validation": "bg-amber-100 text-amber-700 font-bold border border-amber-200 animate-pulse",
                      "actif": "bg-emerald-50 text-emerald-700",
                      "bloqué": "bg-rose-50 text-rose-700",
                      "désabonné": "bg-orange-50 text-orange-700",
                    };
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/50">
                        <td className="p-3 font-semibold text-slate-800">{u.username}</td>
                        <td className="p-3 text-slate-600">{u.email}</td>
                        <td className="p-3 text-slate-400 text-[10px]">{new Date(u.createdAt).toLocaleDateString("fr-FR")}</td>
                        <td className="p-3 text-slate-600">
                          {u.sendTime} <span className="text-[10px] text-slate-400">({u.timezone})</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] ${statusColors[u.status] || "bg-slate-50"}`}>
                            {u.status}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-1">
                          {u.status === "en attente de validation" && (
                            <>
                              <button
                                id={`btn-validate-${u.id}`}
                                onClick={() => updateUserStatus(u.id, "actif")}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Valider Paiement
                              </button>
                              <button
                                id={`btn-refuse-${u.id}`}
                                onClick={() => updateUserStatus(u.id, "inscrit_non_abonné")}
                                className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Refuser
                              </button>
                            </>
                          )}
                          {u.status !== "bloqué" && u.role !== "admin" && (
                            <button
                              id={`btn-block-${u.id}`}
                              onClick={() => updateUserStatus(u.id, "bloqué")}
                              className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Lock className="w-3 h-3" /> Bloquer
                            </button>
                          )}
                          {u.status === "bloqué" && (
                            <button
                              id={`btn-unblock-${u.id}`}
                              onClick={() => updateUserStatus(u.id, "actif")}
                              className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Unlock className="w-3 h-3" /> Débloquer
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* GMAIL & RESEND SENDER CONFIGURATION TAB */}
        {activeSubTab === "gmail" && (
          <div className="space-y-6 max-w-2xl" id="admin-tab-gmail-content">
            {/* Provider Selection */}
            <div className="p-5 border border-slate-100 bg-slate-50 rounded-2xl space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4.5 h-4.5 text-indigo-500" /> Mode d'Envoi Principal
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Choisissez le service de messagerie actif pour l'envoi automatisé de vos citations quotidiennes :
              </p>
              
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  id="provider-choice-resend"
                  onClick={() => {
                    setActiveProvider("resend");
                  }}
                  className={`p-4 border rounded-xl text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    activeProvider === "resend"
                      ? "border-slate-900 bg-white shadow-sm ring-1 ring-slate-900/10"
                      : "border-slate-100 bg-slate-50 hover:bg-white text-slate-500"
                  }`}
                >
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${activeProvider === "resend" ? "bg-indigo-500" : "bg-slate-300"}`} />
                    Resend API (Conseillé)
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Haute fiabilité. Idéal pour forcer et tester l'envoi immédiat de vos emails sans restrictions Google.
                  </span>
                </button>

                <button
                  type="button"
                  id="provider-choice-gmail"
                  onClick={() => {
                    setActiveProvider("gmail");
                  }}
                  className={`p-4 border rounded-xl text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    activeProvider === "gmail"
                      ? "border-slate-900 bg-white shadow-sm ring-1 ring-slate-900/10"
                      : "border-slate-100 bg-slate-50 hover:bg-white text-slate-500"
                  }`}
                >
                  <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${activeProvider === "gmail" ? "bg-emerald-500" : "bg-slate-300"}`} />
                    Gmail API via OAuth
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Envoyez depuis votre compte personnel Gmail. Nécessite une connexion active.
                  </span>
                </button>
              </div>

              {systemConfig?.activeProvider !== activeProvider && (
                <div className="pt-2">
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch("/api/admin/save-resend-config", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ activeProvider }),
                        });
                        if (res.ok) {
                          alert("Fournisseur de messagerie principal mis à jour !");
                          loadSystemConfig();
                        }
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-[11px] cursor-pointer"
                  >
                    Définir {activeProvider === "resend" ? "Resend" : "Gmail"} comme actif
                  </button>
                </div>
              )}
            </div>

            {/* Provider Form Content */}
            {activeProvider === "resend" ? (
              <form onSubmit={saveResendConfig} className="p-5 border border-slate-100 bg-white rounded-2xl space-y-4 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Mail className="w-4.5 h-4.5 text-indigo-500" /> Configuration Resend
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed mt-1">
                      Configurez votre clé d'API de messagerie Resend pour assurer un routage de courrier optimal.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[9px] font-bold uppercase tracking-wider rounded border border-indigo-100">
                    Actif
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Clé API Resend (re_***)
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxx"
                      value={inputResendApiKey}
                      onChange={(e) => setInputResendApiKey(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                    />
                    <p className="text-[10px] text-slate-400 font-medium leading-normal">
                      Votre clé d'API confidentielle Resend. Elle est masquée après le premier enregistrement.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Adresse Email Expéditeur (Sender)
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="onboarding@resend.dev"
                      value={inputResendFromEmail}
                      onChange={(e) => setInputResendFromEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-indigo-500"
                    />
                    <p className="text-[10px] text-slate-400 font-medium leading-normal">
                      Par défaut, Resend autorise l'envoi depuis <span className="font-semibold text-slate-500">onboarding@resend.dev</span> pour tester vers votre adresse validée. Pour utiliser une adresse personnalisée, vous devez d'abord configurer et vérifier votre domaine sur Resend.
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingResend}
                    className="px-5 py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold rounded-xl text-xs flex items-center gap-2 cursor-pointer shadow-md"
                  >
                    {savingResend ? "Enregistrement..." : "Enregistrer la Configuration Resend"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-5 border border-slate-100 bg-white rounded-2xl space-y-4 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Mail className="w-4.5 h-4.5 text-emerald-500" /> Connexion Expéditeur Gmail
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed mt-1">
                      Authentifiez-vous avec votre compte personnel Gmail pour l'expédition.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[9px] font-bold uppercase tracking-wider rounded border border-emerald-100">
                    Actif
                  </span>
                </div>

                {systemConfig?.adminGmailConnected ? (
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs">
                      <CheckCircle className="w-4.5 h-4.5" /> Service d'Envoi Gmail Connecté et Actif
                    </div>
                    <div className="text-[11px] text-slate-600 font-medium">
                      <span className="font-semibold text-slate-700">Adresse de l'expéditeur :</span> {systemConfig.adminEmail} <br/>
                      <span className="font-semibold text-slate-700">Nom affiché :</span> {systemConfig.adminName}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 text-xs text-amber-800 font-medium space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <XCircle className="w-4 h-4 text-amber-600" /> Aucun compte Gmail connecté
                    </div>
                    <p>
                      Veuillez cliquer ci-dessous pour connecter votre compte Gmail expéditeur par OAuth.
                    </p>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    id="btn-connect-admin-gmail"
                    onClick={connectAdminGmail}
                    className="px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md"
                  >
                    <Mail className="w-4 h-4 text-emerald-400" />
                    {systemConfig?.adminGmailConnected ? "Connecter un autre compte Gmail expéditeur" : "Se connecter avec Google"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* GENERAL HISTORY TAB */}
        {activeSubTab === "history" && (
          <div className="space-y-4" id="admin-tab-history-content">
            <h3 className="text-xs font-bold text-slate-800">Citations récemment envoyées (Tous utilisateurs confondus)</h3>
            
            {history.length === 0 ? (
              <p className="text-xs text-slate-400 font-semibold py-4 text-center">Aucune citation n'a encore été envoyée par le moteur.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {history.map((entry) => (
                  <div key={entry.id} className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm flex flex-col md:flex-row h-[180px]">
                    <img 
                      src={entry.imageUrl} 
                      alt="Quote illustration" 
                      className="w-full md:w-[150px] h-[100px] md:h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between overflow-hidden">
                      <div className="space-y-1.5 overflow-hidden">
                        <div className="flex justify-between items-center text-[9px] text-slate-400 font-bold">
                          <span>Dest : {entry.userEmail}</span>
                          <span>{entry.sentAt ? new Date(entry.sentAt).toLocaleDateString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                        </div>
                        <p className="text-[11px] italic font-semibold text-slate-800 line-clamp-2">"{entry.quote}"</p>
                        <p className="text-[10px] font-bold text-slate-500">— {entry.author}</p>
                        <p className="text-[9px] text-slate-500 line-clamp-2 leading-relaxed">{entry.companionText}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PRIVATE MESSAGES TAB */}
        {activeSubTab === "messages" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="admin-tab-messages-content">
            {/* Thread select List */}
            <div className="md:col-span-1 border-r border-slate-100 pr-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 mb-3">Conversations actives</h3>
              {users.filter(u => u.role !== "admin").length === 0 ? (
                <p className="text-[10px] text-slate-400">Aucun utilisateur inscrit.</p>
              ) : (
                <div className="space-y-1.5">
                  {users.filter(u => u.role !== "admin").map((u) => (
                    <button
                      id={`btn-chat-user-${u.id}`}
                      key={u.id}
                      onClick={() => {
                        setSelectedChatUserId(u.id);
                        setSelectedChatUsername(u.username);
                      }}
                      className={`w-full p-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                        selectedChatUserId === u.id 
                          ? "bg-slate-900 text-white" 
                          : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <Users className="w-4.5 h-4.5 opacity-70 shrink-0" />
                      <div className="overflow-hidden">
                        <div className="truncate">{u.username}</div>
                        <div className="text-[9px] text-slate-400 truncate">{u.email}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selected chat frame */}
            <div className="md:col-span-2">
              {selectedChatUserId && selectedChatUsername ? (
                <MessageSection
                  currentUserId={adminUserId}
                  currentUsername={adminUsername}
                  targetUserId={selectedChatUserId}
                  isAdminView={true}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                  <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-xs font-semibold text-slate-500">Sélectionnez une discussion</p>
                  <p className="text-[10px] text-slate-400 mt-1">Choisissez un utilisateur dans la colonne de gauche pour démarrer la messagerie privée.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
