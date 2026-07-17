import React, { useState, useEffect, useRef } from "react";
import { db, collection, addDoc, query, where, orderBy, getDocs } from "../firebase";
import { Send, MessageSquare, Loader2, User as UserIcon } from "lucide-react";

interface MessageSectionProps {
  currentUserId: string;
  currentUsername: string;
  targetUserId: string; // The conversation user ID thread
  isAdminView?: boolean;
}

interface DBMessage {
  id: string;
  userId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: any;
}

export default function MessageSection({ 
  currentUserId, 
  currentUsername, 
  targetUserId, 
  isAdminView = false 
}: MessageSectionProps) {
  const [messages, setMessages] = useState<DBMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load conversation messages
  const loadMessages = async () => {
    try {
      setLoading(true);
      const messagesRef = collection(db, "messages");
      
      // Query messages belonging to this thread
      const q = query(
        messagesRef,
        where("userId", "==", targetUserId),
        orderBy("createdAt", "asc")
      );
      
      const querySnapshot = await getDocs(q);
      const msgList: DBMessage[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        msgList.push({
          id: doc.id,
          userId: data.userId,
          senderId: data.senderId,
          senderName: data.senderName,
          text: data.text,
          createdAt: data.createdAt,
        });
      });
      setMessages(msgList);
    } catch (err) {
      console.error("Error loading messages:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
    
    // Set up a refresh polling interval of 5 seconds for messages to simulate real-time safely without complex listeners
    const interval = setInterval(() => {
      loadMessages();
    }, 5000);
    return () => clearInterval(interval);
  }, [targetUserId]);

  useEffect(() => {
    // Scroll to bottom on load
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const messageText = inputText;
    setInputText("");

    try {
      await addDoc(collection(db, "messages"), {
        userId: targetUserId,
        senderId: currentUserId,
        senderName: isAdminView ? "Administrateur" : currentUsername,
        text: messageText,
        createdAt: new Date().toISOString()
      });
      // Instant append for local responsiveness
      setMessages(prev => [
        ...prev,
        {
          id: "temp-" + Date.now(),
          userId: targetUserId,
          senderId: currentUserId,
          senderName: isAdminView ? "Administrateur" : currentUsername,
          text: messageText,
          createdAt: new Date().toISOString()
        }
      ]);
    } catch (err) {
      console.error("Error sending message:", err);
      alert("Erreur lors de l'envoi du message.");
    }
  };

  return (
    <div className="flex flex-col h-[400px] bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden" id="message-section-container">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center gap-2">
        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
          <MessageSquare className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-800">
            {isAdminView ? "Discussion avec l'utilisateur" : "Messagerie avec l'Administrateur"}
          </h3>
          <p className="text-[10px] text-slate-400">
            {isAdminView ? "Répondez aux demandes privées" : "Écrivez en toute confidentialité"}
          </p>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {loading && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <UserIcon className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-xs text-slate-400 font-medium">Aucun message pour le moment.</p>
            <p className="text-[10px] text-slate-400 mt-1">
              {isAdminView ? "Envoyez le premier message à cet utilisateur." : "Posez vos questions ou laissez vos impressions ici."}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === currentUserId;
            return (
              <div 
                key={msg.id} 
                className={`flex flex-col max-w-[80%] ${isMe ? "ml-auto items-end" : "mr-auto items-start"}`}
              >
                <span className="text-[9px] font-semibold text-slate-400 mb-0.5 px-1">
                  {msg.senderName}
                </span>
                <div 
                  className={`px-4 py-2.5 rounded-2xl text-xs shadow-sm ${
                    isMe 
                      ? "bg-slate-900 text-white rounded-tr-none" 
                      : "bg-white text-slate-700 border border-slate-100 rounded-tl-none"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Form Input */}
      <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2" id="message-send-form">
        <input
          id="message-text-input"
          type="text"
          placeholder="Votre message privé..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
        />
        <button
          id="message-send-button"
          type="submit"
          className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
