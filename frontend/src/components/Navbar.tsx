'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push('/login');
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/tasks" className="text-lg font-bold text-indigo-600">
            TaskFlow
          </Link>

          {user && (
            <nav className="flex items-center gap-2 text-sm font-medium">
              <Link
                href="/tasks"
                className={`rounded-md px-3 py-1.5 transition ${
                  pathname.startsWith('/tasks')
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Tasks
              </Link>
              <Link
                href="/events"
                className={`rounded-md px-3 py-1.5 transition ${
                  pathname.startsWith('/events')
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Event Tracker
              </Link>
            </nav>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-800">{user.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  user.role === 'ADMIN'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {user.role}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
