import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  Globe,
  PlusCircle,
  Settings,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Building2,
  Check,
  ShieldCheck,
  BarChart3,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { cn } from '../../utils';
import { Badge } from '../ui/Badge';

export const AppLayout: React.FC = () => {
  const { user, organization, organizations, logout, checkAuth, setActiveOrganization, isLoading } =
    useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orgDropdownOpen, setOrgDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    checkAuth().then((authenticated) => {
      if (!authenticated) {
        navigate('/login', { replace: true });
      }
    });
  }, [checkAuth, navigate]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">Loading workspace...</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Analytics', path: '/analytics', icon: BarChart3 },
    { label: 'AI Intelligence', path: '/ai', icon: Sparkles },
    { label: 'Websites', path: '/websites', icon: Globe },
    { label: 'Add Website', path: '/websites/new', icon: PlusCircle },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const renderOrgSwitcher = (fullWidth = false) => (
    <div className={cn('relative', fullWidth && 'w-full')}>
      <button
        type="button"
        onClick={() => setOrgDropdownOpen(!orgDropdownOpen)}
        className={cn(
          'flex items-center justify-between gap-2 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer',
          fullWidth && 'w-full'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
          <span className="max-w-[110px] sm:max-w-[180px] truncate">
            {organization?.name || 'Workspace'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant="outline" size="sm" className="hidden md:inline-flex font-mono text-[10px]">
            {organization?.role || 'MEMBER'}
          </Badge>
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        </div>
      </button>

      {orgDropdownOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOrgDropdownOpen(false)} />
          <div className="absolute left-0 mt-1.5 w-60 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 shadow-lg z-50 text-left">
            <p className="px-2 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Switch workspace
            </p>
            <div className="space-y-0.5 mt-0.5 max-h-48 overflow-y-auto">
              {organizations.map((org) => (
                <button
                  key={org.id}
                  onClick={() => {
                    setActiveOrganization(org.id);
                    setOrgDropdownOpen(false);
                    window.location.reload();
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    org.id === organization?.id
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white'
                  )}
                >
                  <span className="truncate">{org.name}</span>
                  {org.id === organization?.id && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 antialiased">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 flex-col justify-between border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 shrink-0 sticky top-0 h-screen">
        <div className="space-y-6">
          {/* Logo Header */}
          <Link to="/dashboard" className="flex items-center gap-2.5 px-2 py-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 dark:bg-blue-600 text-white shrink-0">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white block leading-tight">
                WebPilot
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block leading-tight">
                Web Analytics
              </span>
            </div>
          </Link>

          {/* Super Admin Link */}
          {user?.isSuperAdmin && (
            <Link
              to="/admin"
              className={cn(
                'flex items-center gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors border',
                location.pathname === '/admin'
                  ? 'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30'
                  : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              )}
            >
              <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
              <span>Platform Admin</span>
            </Link>
          )}

          {/* Nav Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile */}
        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-semibold text-xs uppercase shrink-0">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0 text-left">
                <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">{user?.fullName}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={() => logout().then(() => navigate('/login'))}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/dashboard" className="flex items-center gap-2 lg:hidden shrink-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-blue-600 text-white">
                <Compass className="h-4 w-4" />
              </div>
              <span className="font-semibold text-sm text-zinc-900 dark:text-white hidden sm:inline">WebPilot</span>
            </Link>

            <div className="hidden sm:block">{renderOrgSwitcher()}</div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="sm:hidden">{renderOrgSwitcher()}</div>

            {user?.isSuperAdmin && (
              <Link to="/admin" className="hidden sm:inline-flex">
                <Badge variant="purple" size="md" className="cursor-pointer">
                  Admin
                </Badge>
              </Link>
            )}

            <button
              onClick={toggleTheme}
              className="flex items-center justify-center h-8 w-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile Slide-Over Navigation */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between z-10 text-left">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-blue-600 text-white">
                      <Compass className="h-4 w-4" />
                    </div>
                    <span className="font-semibold text-sm text-zinc-900 dark:text-white">WebPilot</span>
                  </div>
                  <button
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {user?.isSuperAdmin && (
                  <Link
                    to="/admin"
                    className="flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30"
                  >
                    <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span>Platform Admin</span>
                  </Link>
                )}

                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                          )
                        }
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="px-1">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">{user?.fullName}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={() => logout().then(() => navigate('/login'))}
                  className="flex w-full items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-medium px-2 py-2 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-md cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Page Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
