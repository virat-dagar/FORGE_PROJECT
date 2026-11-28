import { useState } from "react";
import { api } from "../api";

export default function CommentsPanel({
  token,
  taskId,
  comments,
  myId,
  canWrite,
}) {
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [error, setError] = useState("");

  const list = comments.filter((c) => c.task === taskId);

  async function post(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setError("");
    try {
      await api(`/tasks/${taskId}/comments`, {
        method: "POST",
        token,
        body: { body: draft },
      });
      setDraft("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveEdit(id) {
    setError("");
    try {
      await api(`/comments/${id}`, {
        method: "PATCH",
        token,
        body: { body: editText },
      });
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="comments">
      <h4>Comments</h4>

      {list.length === 0 && <p className="muted">No comments yet.</p>}

      {list.map((c) => (
        <div key={c._id} className="comment">
          <div className="comment-head">
            <span className="comment-code">{c.code}</span>
            <strong>{c.authorName}</strong>
            <span className="muted">
              {new Date(c.createdAt).toLocaleString()}
            </span>
            {c.editedAt && <span className="muted">· edited</span>}
          </div>

          {editingId === c._id ? (
            <div className="comment-edit">
              <textarea
                rows={3}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
              />
              <div className="comment-actions">
                <button onClick={() => saveEdit(c._id)}>Save</button>
                <button onClick={() => setEditingId(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <p className="comment-body">{c.body}</p>
              {canWrite && c.author === myId && (
                <button
                  className="link"
                  onClick={() => {
                    setEditingId(c._id);
                    setEditText(c.body);
                  }}
                >
                  Edit
                </button>
              )}
            </>
          )}
        </div>
      ))}

      {canWrite && (
        <form onSubmit={post} className="comment-form">
          <textarea
            rows={3}
            placeholder="Write a comment"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit">Post</button>
        </form>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
