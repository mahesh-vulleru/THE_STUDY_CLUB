import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BookOpen, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Spaces', to: '/spaces' },
  { label: 'Membership', to: '/membership' },
  { label: 'Events', to: '/events' },
  { label: 'Contact', to: '/contact' },
];

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();

  const dashboardPath =
    user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
      ? '/dashboard/admin'
      : user?.role === 'MANAGER'
      ? '/dashboard/manager'
      : user?.role === 'STAFF'
      ? '/dashboard/staff'
      : '/dashboard/student';

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-[#F5F0E6]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#26382B] text-[#B89550] shadow-xs">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <span className="font-serif text-xl font-bold tracking-wide text-[#17251D]">
              THE STUDY CLUB
            </span>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#B89550]">
              Your Space. Your Focus.
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#26382B] underline decoration-[#B89550] decoration-2 underline-offset-8'
                    : 'text-[#292B28]/80 hover:text-[#26382B]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <Link to={dashboardPath}>
              <Button size="sm">Open Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">Join Now</Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-[#26382B] hover:bg-[#26382B]/10 lg:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-stone-200 bg-[#F5F0E6] px-4 py-5 lg:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#292B28] hover:bg-white"
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex gap-3 border-t border-stone-200 pt-4">
              {isAuthenticated ? (
                <Link to={dashboardPath} className="w-full" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full">Open Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="w-1/2" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full">
                      Sign In
                    </Button>
                  </Link>
                  <Link to="/register" className="w-1/2" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full">Join Now</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
