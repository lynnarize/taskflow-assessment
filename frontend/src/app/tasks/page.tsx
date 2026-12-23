'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { TaskFormValues, TaskModal } from '@/components/TaskModal';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { trackEvent } from '@/lib/tracker';
import {
  PaginatedResponse,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '@/lib/types';

const STATUS_BADGE: Record<TaskStatus, string> = {
  TODO: 'bg-slate-100 text-slate-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  DONE: 'bg-emerald-100 text-emerald-700',
};

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-rose-100 text-rose-700',
};

export default function TasksPage() {
  const { user } = useAuth();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const [loadingTasks, setLoadingTasks] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '6',
        sortBy,
        sortOrder,
      });
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiFetch<PaginatedResponse<Task>>(
        `/tasks?${params.toString()}`,
      );
      setTasks(res.data);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoadingTasks(false);
    }
  }, [page, statusFilter, priorityFilter, search, sortBy, sortOrder]);

  useEffect(() => {
    if (!user) return;
    void trackEvent('page_view', { page: 'tasks' }, '/tasks');
    apiFetch<User[]>('/users')
      .then(setUsers)
      .catch(() => setUsers([]));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadTasks();
  }, [user, loadTasks]);

  async function handleSaveTask(values: TaskFormValues) {
    const body = {
      title: values.title,
      description: values.description,
      status: values.status,
      priority: values.priority,
      dueDate: values.dueDate || undefined,
      assigneeId: values.assigneeId ?? undefined,
    };

    if (editingTask) {
      const updated = await apiFetch<Task>(`/tasks/${editingTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      void trackEvent('task_updated', {
        taskId: updated.id,
        status: updated.status,
        priority: updated.priority,
      });
    } else {
      const created = await apiFetch<Task>('/tasks', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      void trackEvent('task_created', {
        taskId: created.id,
        priority: created.priority,
      });
    }

    setEditingTask(null);
    await loadTasks();
  }

  async function handleQuickStatusChange(task: Task, newStatus: TaskStatus) {
    try {
      await apiFetch(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      void trackEvent('task_status_changed', {
        taskId: task.id,
        from: task.status,
        to: newStatus,
      });
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  }

  async function handleDeleteTask(task: Task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await apiFetch(`/tasks/${task.id}`, { method: 'DELETE' });
      void trackEvent('task_deleted', { taskId: task.id });
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task');
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void trackEvent('task_searched', {
      search: search.trim(),
      status: statusFilter || 'ALL',
      priority: priorityFilter || 'ALL',
    });
    void loadTasks();
  }

  function canEdit(task: Task) {
    if (!user) return false;
    return (
      user.role === 'ADMIN' ||
      task.createdById === user.id ||
      task.assigneeId === user.id
    );
  }

  function canDelete(task: Task) {
    if (!user) return false;
    return user.role === 'ADMIN' || task.createdById === user.id;
  }

  return (
    <ProtectedRoute>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
            <p className="text-sm text-slate-500">
              Showing {tasks.length} of {total} tasks
            </p>
          </div>
          <button
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + New Task
          </button>
        </div>

        {/* Search, Filter, and Sort Controls */}
        <form
          onSubmit={handleSearchSubmit}
          className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or description..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none lg:col-span-2"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Done</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Priorities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <div className="flex gap-2">
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [field, dir] = e.target.value.split(':');
                setSortBy(field);
                setSortOrder(dir as 'ASC' | 'DESC');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="createdAt:DESC">Newest First</option>
              <option value="createdAt:ASC">Oldest First</option>
              <option value="dueDate:ASC">Due Soonest</option>
              <option value="title:ASC">Title (A-Z)</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Go
            </button>
          </div>
        </form>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Task List */}
        {loadingTasks ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No tasks match your filters. Try creating a new task!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200"
              >
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[task.status]}`}
                    >
                      {task.status.replace('_', ' ')}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PRIORITY_BADGE[task.priority]}`}
                    >
                      {task.priority}
                    </span>
                    {task.dueDate && (
                      <span className="text-xs text-slate-500">
                        Due: {task.dueDate.slice(0, 10)}
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/tasks/${task.id}`}
                    className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {task.title}
                  </Link>

                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                    {task.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <div>
                    Assignee:{' '}
                    <span className="font-medium text-slate-700">
                      {task.assignee?.name ?? 'Unassigned'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canEdit(task) && (
                      <select
                        aria-label={`Change status for ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          handleQuickStatusChange(
                            task,
                            e.target.value as TaskStatus,
                          )
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="DONE">Done</option>
                      </select>
                    )}

                    <Link
                      href={`/tasks/${task.id}`}
                      className="rounded border border-slate-200 px-2.5 py-1 font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      View / Comment
                    </Link>

                    {canEdit(task) && (
                      <button
                        onClick={() => {
                          setEditingTask(task);
                          setModalOpen(true);
                        }}
                        className="rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    )}

                    {canDelete(task) && (
                      <button
                        onClick={() => handleDeleteTask(task)}
                        className="rounded border border-red-200 px-2.5 py-1 font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="mt-6 flex items-center justify-between text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>

        {modalOpen && (
          <TaskModal
            initialTask={editingTask}
            users={users}
            onClose={() => {
              setModalOpen(false);
              setEditingTask(null);
            }}
            onSubmit={handleSaveTask}
          />
        )}
      </main>
    </ProtectedRoute>
  );
}
