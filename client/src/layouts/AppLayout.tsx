// The shell around every logged-in page: sidebar navigation + top bar + page content.
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCurrentUser, useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { humanize } from '../utils/format';
import { navForUser } from '../utils/navigation';

export default function AppLayout() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  // The bell shows how many notifications are unread. Refetched every minute.
  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const links = navForUser(user);

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Sidebar: always visible on large screens, slide-over menu on small ones */}
      <aside className={`${menuOpen ? 'block' : 'hidden'} bg-iron-900 text-iron-300 print:hidden lg:block lg:w-64 lg:shrink-0`}>
        <div className="flex h-full flex-col lg:sticky lg:top-0 lg:h-screen">
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-lg font-bold text-white">Z</span>
            <div>
              <p className="font-semibold text-white">Z Gym</p>
              <p className="text-xs text-iron-300">Smart gym management</p>
            </div>
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
            <ul className="space-y-1">
              {links.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive ? 'bg-iron-700 text-white' : 'hover:bg-iron-800 hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="border-t border-iron-700 px-5 py-4 text-sm">
            <p className="truncate font-medium text-white">{user.firstName} {user.lastName}</p>
            <p className="text-xs">{humanize(user.role)}</p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex print:hidden items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="main"
            onClick={() => setMenuOpen((open) => !open)}
          >
            Menu
          </button>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/notifications" className="relative rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Notifications
              {(unread.data?.count ?? 0) > 0 && (
                <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs text-white" aria-label={`${unread.data?.count} unread`}>
                  {unread.data?.count}
                </span>
              )}
            </Link>
            <Link to="/profile" className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">Profile</Link>
            <button type="button" onClick={handleLogout} className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">
              Log out
            </button>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
