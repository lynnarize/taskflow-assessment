'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { trackEvent } from '@/lib/tracker';
import { Comment, Task, TaskStatus } from '@/lib/types';

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<Task>(`/tasks/${id}`);
      setTask(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load task');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!user) return;
    void trackEvent('page_view', { page: 'task_detail', taskId: Number(id) }, `/tasks/${id}`);
    void loadTask();
  }, [user, id, loadTask]);

  async function handleStatusChange(newStatus: TaskStatus) {
    if (!task) return;
    try {
      const updated = await apiFetch<Task>(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setTask(updated);
      void trackEvent('task_status_changed', {
        taskId: task.id,
        from: task.status,
        to: newStatus,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !commentText.trim()) return;
    setSubmittingComment(true);
    setError('');
    try {
      const created = await apiFetch<Comment>(`/tasks/${task.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText.trim() }),
      });
      setCommentText('');
      setTask({
        ...task,
        comments: [...(task.comments ?? []), created],
      });
      void trackEvent('comment_added', {
        taskId: task.id,
        commentId: created.id,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    if (!task) return;
    try {
      await apiFetch(`/tasks/${task.id}/comments/${commentId}`, {
        method: 'DELETE',
      });
      setTask({
        ...task,
        comments: (task.comments ?? []).filter((c) => c.id !== commentId),
      });
      void trackEvent('comment_deleted', { taskId: task.id, commentId });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete comment');
    }
  }

  async function handleDeleteTask() {
    if (!task || !window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await apiFetch(`/tasks/${task.id}`, { method: 'DELETE' });
      void trackEvent('task_deleted', { taskId: task.id });
      router.push('/tasks');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task');
    }
  }

  const canEdit =
    !!user &&
    !!task &&
    (user.role === 'ADMIN' ||
      task.createdById === user.id ||
      task.assigneeId === user.id);

  const canDeleteTask =
    !!user &&
    !!task &&
    (user.role === 'ADMIN' || task.createdById === user.id);

  return (
    <ProtectedRoute>
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Link
          href="/tasks"
          className="mb-4 inline-block text-sm font-medium text-indigo-600 hover:underline"
        >
          ← Back to Tasks
        </Link>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading task...
          </div>
        ) : !task ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Task not found.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Task Details Card */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {task.title}
                  </h1>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                    {task.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && (
                    <select
                      value={task.status}
                      onChange={(e) =>
                        handleStatusChange(e.target.value as TaskStatus)
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="DONE">Done</option>
                    </select>
                  )}

                  {canDeleteTask && (
                    <button
                      onClick={handleDeleteTask}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
                <div>
                  <span className="block text-xs text-slate-500">Priority</span>
                  <span className="font-semibold text-slate-800">
                    {task.priority}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Due Date</span>
                  <span className="font-semibold text-slate-800">
                    {task.dueDate ? task.dueDate.slice(0, 10) : 'None'}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Assignee</span>
                  <span className="font-semibold text-slate-800">
                    {task.assignee?.name ?? 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Created By</span>
                  <span className="font-semibold text-slate-800">
                    {task.createdBy?.name}
                  </span>
                </div>
              </div>
            </section>

            {/* Comments Section */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">
                Comments ({task.comments?.length ?? 0})
              </h2>

              <div className="mt-4 space-y-3">
                {(task.comments ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No comments yet. Start the discussion below.
                  </p>
                ) : (
                  (task.comments ?? []).map((comment) => {
                    const canDeleteComment =
                      user &&
                      (user.role === 'ADMIN' || comment.authorId === user.id);

                    return (
                      <div
                        key={comment.id}
                        className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {comment.author?.name ?? 'Unknown'}
                          </span>
                          <div className="flex items-center gap-3">
                            <span>
                              {new Date(comment.createdAt).toLocaleString()}
                            </span>
                            {canDeleteComment && (
                              <button
                                onClick={() => handleDeleteComment(comment.id)}
                                className="text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">
                          {comment.content}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleAddComment} className="mt-5 space-y-3">
                <textarea
                  rows={3}
                  required
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submittingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
