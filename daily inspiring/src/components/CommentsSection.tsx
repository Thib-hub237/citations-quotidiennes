import React, { useState, useEffect } from "react";
import { db, collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, orderBy } from "../firebase";
import { MessageSquare, Reply, Edit3, Trash2, Check, X, Loader2 } from "lucide-react";

interface Comment {
  id: string;
  userId: string;
  username: string;
  text: string;
  parentId: string | null;
  createdAt: string;
}

interface CommentsSectionProps {
  currentUserId: string;
  currentUsername: string;
  userRole: string;
}

export default function CommentsSection({ currentUserId, currentUsername, userRole }: CommentsSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newCommentText, setNewCommentText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [loading, setLoading] = useState(false);

  // Load all comments from Firestore
  const loadComments = async () => {
    try {
      setLoading(true);
      const commentsRef = collection(db, "comments");
      const q = query(commentsRef, orderBy("createdAt", "asc"));
      const querySnapshot = await getDocs(q);
      const list: Comment[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          userId: data.userId,
          username: data.username,
          text: data.text,
          parentId: data.parentId || null,
          createdAt: data.createdAt,
        });
      });
      setComments(list);
    } catch (err) {
      console.error("Error loading comments:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComments();
  }, []);

  // Post top-level comment
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    try {
      const text = newCommentText;
      setNewCommentText("");
      await addDoc(collection(db, "comments"), {
        userId: currentUserId,
        username: currentUsername,
        text: text,
        parentId: null,
        createdAt: new Date().toISOString()
      });
      loadComments();
    } catch (err) {
      console.error("Error posting comment:", err);
    }
  };

  // Post reply
  const handlePostReply = async (parentId: string) => {
    if (!replyText.trim()) return;

    try {
      const text = replyText;
      setReplyText("");
      setReplyToId(null);
      await addDoc(collection(db, "comments"), {
        userId: currentUserId,
        username: currentUsername,
        text: text,
        parentId: parentId,
        createdAt: new Date().toISOString()
      });
      loadComments();
    } catch (err) {
      console.error("Error posting reply:", err);
    }
  };

  // Edit comment
  const handleEditComment = async (id: string) => {
    if (!editingText.trim()) return;

    try {
      const text = editingText;
      setEditingId(null);
      setEditingText("");
      const commentRef = doc(db, "comments", id);
      await updateDoc(commentRef, {
        text: text,
        updatedAt: new Date().toISOString()
      });
      loadComments();
    } catch (err) {
      console.error("Error updating comment:", err);
    }
  };

  // Delete comment
  const handleDeleteComment = async (id: string) => {
    const confirmDelete = window.confirm("Voulez-vous vraiment supprimer ce commentaire ?");
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "comments", id));
      
      // Also delete any replies to keep clean hierarchy
      const repliesToDelete = comments.filter((c) => c.parentId === id);
      for (const reply of repliesToDelete) {
        await deleteDoc(doc(db, "comments", reply.id));
      }
      
      loadComments();
    } catch (err) {
      console.error("Error deleting comment:", err);
    }
  };

  // Render comments tree
  const topLevelComments = comments.filter((c) => !c.parentId);

  const getReplies = (parentId: string) => {
    return comments.filter((c) => c.parentId === parentId);
  };

  return (
    <div className="space-y-6" id="comments-section-wrapper">
      {/* Comment Form */}
      <form onSubmit={handlePostComment} className="flex gap-3" id="main-comment-form">
        <input
          id="new-comment-input"
          type="text"
          placeholder="Ajouter au fil de discussion..."
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs"
        />
        <button
          id="post-comment-btn"
          type="submit"
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition-colors shrink-0 cursor-pointer"
        >
          Publier
        </button>
      </form>

      {/* Discussion Tree */}
      <div className="space-y-4" id="comments-list">
        {loading && comments.length === 0 ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 text-emerald-500 animate-spin" />
          </div>
        ) : topLevelComments.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 rounded-2xl border border-slate-100">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-500">Aucun commentaire de groupe</p>
            <p className="text-[10px] text-slate-400 mt-1">Initiez le fil de discussion positif en posant votre mot de gratitude !</p>
          </div>
        ) : (
          topLevelComments.map((comment) => {
            const replies = getReplies(comment.id);
            const isMyComment = comment.userId === currentUserId;
            const isAdmin = userRole === "admin";

            return (
              <div key={comment.id} className="p-4 bg-white rounded-xl border border-slate-100 space-y-3" id={`comment-${comment.id}`}>
                {/* Header */}
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-xs font-bold text-slate-800">{comment.username}</span>
                    <span className="text-[10px] text-slate-400 ml-2">
                      {new Date(comment.createdAt).toLocaleDateString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      id={`reply-btn-${comment.id}`}
                      onClick={() => {
                        setReplyToId(comment.id);
                        setReplyText("");
                      }}
                      className="p-1 text-slate-400 hover:text-emerald-500 rounded transition-colors text-[10px] font-medium flex items-center gap-1"
                      title="Répondre"
                    >
                      <Reply className="w-3.5 h-3.5" /> Répondre
                    </button>

                    {isMyComment && (
                      <button
                        id={`edit-btn-${comment.id}`}
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditingText(comment.text);
                        }}
                        className="p-1 text-slate-400 hover:text-indigo-500 rounded transition-colors text-[10px] font-medium flex items-center gap-1"
                        title="Modifier"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Modifier
                      </button>
                    )}

                    {(isMyComment || isAdmin) && (
                      <button
                        id={`delete-btn-${comment.id}`}
                        onClick={() => handleDeleteComment(comment.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 rounded transition-colors text-[10px] font-medium flex items-center gap-1"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Supprimer
                      </button>
                    )}
                  </div>
                </div>

                {/* Body Text */}
                {editingId === comment.id ? (
                  <div className="flex gap-2" id={`edit-comment-form-${comment.id}`}>
                    <input
                      id={`edit-comment-input-${comment.id}`}
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    />
                    <button
                      id={`save-edit-btn-${comment.id}`}
                      onClick={() => handleEditComment(comment.id)}
                      className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      id={`cancel-edit-btn-${comment.id}`}
                      onClick={() => setEditingId(null)}
                      className="p-1.5 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">{comment.text}</p>
                )}

                {/* Reply Form */}
                {replyToId === comment.id && (
                  <div className="pl-4 border-l-2 border-slate-100 flex gap-2" id={`reply-form-${comment.id}`}>
                    <input
                      id={`reply-input-${comment.id}`}
                      type="text"
                      placeholder={`Répondre à ${comment.username}...`}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    />
                    <button
                      id={`submit-reply-btn-${comment.id}`}
                      onClick={() => handlePostReply(comment.id)}
                      className="px-3 py-1.5 bg-emerald-500 text-white text-[10px] font-bold rounded-lg hover:bg-emerald-600"
                    >
                      Répondre
                    </button>
                    <button
                      id={`cancel-reply-btn-${comment.id}`}
                      onClick={() => setReplyToId(null)}
                      className="px-3 py-1.5 bg-slate-100 text-slate-500 text-[10px] font-bold rounded-lg hover:bg-slate-200"
                    >
                      Annuler
                    </button>
                  </div>
                )}

                {/* Nested Replies */}
                {replies.length > 0 && (
                  <div className="pl-6 border-l-2 border-slate-100 space-y-3.5 pt-1.5" id={`replies-to-${comment.id}`}>
                    {replies.map((reply) => {
                      const isMyReply = reply.userId === currentUserId;
                      return (
                        <div key={reply.id} className="space-y-1.5" id={`comment-${reply.id}`}>
                          <div className="flex justify-between items-center">
                            <div>
                              <span className="text-xs font-semibold text-slate-700">{reply.username}</span>
                              <span className="text-[9px] text-slate-400 ml-2">
                                {new Date(reply.createdAt).toLocaleDateString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {isMyReply && editingId !== reply.id && (
                                <button
                                  id={`edit-reply-btn-${reply.id}`}
                                  onClick={() => {
                                    setEditingId(reply.id);
                                    setEditingText(reply.text);
                                  }}
                                  className="text-[9px] text-slate-400 hover:text-indigo-500 flex items-center gap-0.5 font-medium"
                                >
                                  <Edit3 className="w-3 h-3" /> Modifier
                                </button>
                              )}
                              {(isMyReply || isAdmin) && (
                                <button
                                  id={`delete-reply-btn-${reply.id}`}
                                  onClick={() => handleDeleteComment(reply.id)}
                                  className="text-[9px] text-slate-400 hover:text-rose-500 flex items-center gap-0.5 font-medium"
                                >
                                  <Trash2 className="w-3 h-3" /> Supprimer
                                </button>
                              )}
                            </div>
                          </div>

                          {editingId === reply.id ? (
                            <div className="flex gap-2" id={`edit-reply-form-${reply.id}`}>
                              <input
                                id={`edit-reply-input-${reply.id}`}
                                type="text"
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                className="flex-1 px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                              />
                              <button
                                id={`save-reply-edit-btn-${reply.id}`}
                                onClick={() => handleEditComment(reply.id)}
                                className="p-1 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                id={`cancel-reply-edit-btn-${reply.id}`}
                                onClick={() => setEditingId(null)}
                                className="p-1 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500 font-medium">{reply.text}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
