import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  Globe,
  PlusCircle,
  Settings,
  LogOut,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Building2,
  Check,
  ShieldCheck,
  BarChart3,
  Sparkles,
  Briefcase,
  Activity,
  Lightbulb,
  Sliders,
  LineChart,
  Bell,
  PlugZap,
  FileText,
  Users,
  UserCheck,
  Workflow,
  SlidersHorizontal,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useWebsiteStore } from '../../store/useWebsiteStore';
import { cn } from '../../utils';
import { Badge } from '../ui/Badge';

export const AppLayout: React.FC = () => {
  const { user, organization, organizations, logout, checkAuth, setActiveOrganization, isLoading } =
    useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { websites, selectedWebsiteId, loadWebsites, selectWebsite, resetWebsites } = useWebsiteStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(true);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [orgDropdownOpen, setOrgDropdownOpen] = useState(false);
  const [siteDropdownOpen, setSiteDropdownOpen] = useState(false);
  const desktopOrgRef = useRef<HTMLDivElement>(null);
  const mobileOrgRef = useRef<HTMLDivElement>(null);
  const desktopSiteRef = useRef<HTMLDivElement>(null);
  const mobileSiteRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktopOrg = desktopOrgRef.current?.contains(target);
      const inMobileOrg = mobileOrgRef.current?.contains(target);
      if (!inDesktopOrg && !inMobileOrg) {
        setOrgDropdownOpen(false);
      }
      const inDesktopSite = desktopSiteRef.current?.contains(target);
      const inMobileSite = mobileSiteRef.current?.contains(target);
      if (!inDesktopSite && !inMobileSite) {
        setSiteDropdownOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOrgDropdownOpen(false);
        setSiteDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    checkAuth().then((authenticated) => {
      if (!authenticated) {
        navigate('/login', { replace: true });
      }
    });
  }, [checkAuth, navigate]);

  useEffect(() => {
    if (organization?.id) {
      loadWebsites(organization.id, true);
    }
  }, [organization?.id, loadWebsites]);

  useEffect(() => {
    setMobileOpen(false);
    if (location.pathname.startsWith('/ai')) {
      setAiMenuOpen(true);
    }
    if (location.pathname.startsWith('/notifications')) {
      setNotifMenuOpen(true);
    }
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

  const coreNav = [
    { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  ];

  const aiSubNav = [
    { label: 'AI Overview', path: '/ai', icon: Sparkles, end: true },
    { label: 'Business Context', path: '/ai/business-understanding', icon: Briefcase },
    { label: 'Behaviour Analysis', path: '/ai/behaviour', icon: Activity },
    { label: 'Recommendations', path: '/ai/recommendations', icon: Lightbulb },
    { label: 'Personalization', path: '/ai/personalization', icon: Sliders },
    { label: 'Business Insights', path: '/ai/insights', icon: LineChart },
  ];

  const notifSubNav = [
    { label: 'Overview & Analytics', path: '/notifications', icon: Bell, end: true },
    { label: 'Channels & Accounts', path: '/notifications/settings', icon: PlugZap },
    { label: 'Templates & AI', path: '/notifications/templates', icon: FileText },
    { label: 'Team & Roles', path: '/notifications/team', icon: Users },
    { label: 'Lead Assignment', path: '/notifications/leads', icon: UserCheck },
    { label: 'Automation Builder', path: '/notifications/automations', icon: Workflow },
    { label: 'Preferences & Logs', path: '/notifications/preferences', icon: SlidersHorizontal },
  ];

  const manageNav = [
    { label: 'Websites', path: '/websites', icon: Globe },
    { label: 'Add Website', path: '/websites/new', icon: PlusCircle },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const isAiRoute = location.pathname.startsWith('/ai');
  const isNotifRoute = location.pathname.startsWith('/notifications');

  const getPageBreadcrumb = () => {
    const p = location.pathname;
    if (p === '/dashboard') return 'Overview';
    if (p === '/analytics') return 'Analytics';
    if (p === '/notifications') return 'Notification Center / Overview';
    if (p === '/notifications/settings') return 'Notification Center / Channels';
    if (p === '/notifications/templates') return 'Notification Center / Templates & AI';
    if (p === '/notifications/team') return 'Notification Center / Team & Roles';
    if (p === '/notifications/leads') return 'Notification Center / Lead Assignment';
    if (p === '/notifications/automations') return 'Notification Center / Automation Builder';
    if (p === '/notifications/preferences') return 'Notification Center / Preferences & Logs';
    if (p === '/ai') return 'AI Intelligence / Overview';
    if (p === '/ai/business-understanding') return 'AI Intelligence / Business Context';
    if (p === '/ai/behaviour') return 'AI Intelligence / Behaviour Analysis';
    if (p === '/ai/recommendations') return 'AI Intelligence / Recommendations';
    if (p === '/ai/personalization') return 'AI Intelligence / Personalization';
    if (p === '/ai/insights') return 'AI Intelligence / Business Insights';
    if (p === '/websites') return 'Websites';
    if (p === '/websites/new' || p === '/onboarding') return 'Add Website';
    if (p.startsWith('/websites/')) return 'Website Details';
    if (p === '/settings') return 'Workspace Settings';
    if (p === '/admin') return 'Platform Admin';
    return 'Workspace';
  };

  const renderOrgSwitcher = (refObj: React.RefObject<HTMLDivElement>, alignRight = false) => (
    <div ref={refObj} className="relative">
      <button
        type="button"
        onClick={() => setOrgDropdownOpen((prev) => !prev)}
        className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer shadow-2xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="max-w-[120px] sm:max-w-[190px] truncate font-medium">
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
        <div
          className={cn(
            'absolute mt-1.5 w-64 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 shadow-xl z-50 text-left',
            alignRight ? 'right-0' : 'left-0'
          )}
        >
          <p className="px-2.5 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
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
                    ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white'
                )}
              >
                <span className="truncate">{org.name}</span>
                {org.id === organization?.id && (
                  <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const activeWebsite = websites.find((w) => w.id === selectedWebsiteId) || websites[0];

  const renderWebsiteSwitcher = (refObj: React.RefObject<HTMLDivElement>, alignRight = false) => (
    <div ref={refObj} className="relative">
      <button
        type="button"
        onClick={() => setSiteDropdownOpen((prev) => !prev)}
        disabled={websites.length === 0}
        className="flex items-center justify-between gap-2 rounded-lg border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:border-blue-300 dark:hover:border-blue-500/50 transition-colors cursor-pointer shadow-2xs disabled:opacity-60"
        title="Active website across Analytics, AI & Notifications"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="max-w-[130px] sm:max-w-[200px] truncate font-medium">
            {activeWebsite ? `${activeWebsite.name} (${activeWebsite.domain})` : 'No websites'}
          </span>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
      </button>

      {siteDropdownOpen && websites.length > 0 && (
        <div
          className={cn(
            'absolute mt-1.5 w-72 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5 shadow-xl z-50 text-left',
            alignRight ? 'right-0' : 'left-0'
          )}
        >
          <p className="px-2.5 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Active Website (Persists across dashboard)
          </p>
          <div className="space-y-0.5 mt-0.5 max-h-60 overflow-y-auto">
            {websites.map((site) => (
              <button
                key={site.id}
                onClick={() => {
                  selectWebsite(site.id, organization?.id);
                  setSiteDropdownOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  site.id === activeWebsite?.id
                    ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white'
                )}
              >
                <div className="min-w-0 text-left">
                  <span className="truncate block text-zinc-900 dark:text-zinc-100">{site.name}</span>
                  <span className="truncate block text-[10px] font-mono text-zinc-500">{site.domain}</span>
                </div>
                {site.id === activeWebsite?.id && (
                  <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderSidebarNav = (isCollapsed: boolean) => (
    <div className="space-y-5">
      {/* Core Section */}
      <div className="space-y-1">
        {!isCollapsed && (
          <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5">
            Core
          </p>
        )}
        {coreNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all',
                  isCollapsed && 'justify-center px-2',
                  isActive
                    ? 'bg-zinc-900 dark:bg-blue-600 text-white shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </div>

      {/* AI Intelligence Section with Expandable Submenu */}
      <div className="space-y-1">
        {!isCollapsed && (
          <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5">
            Intelligence
          </p>
        )}

        {isCollapsed ? (
          <NavLink
            to="/ai"
            title="AI Intelligence"
            className={cn(
              'flex items-center justify-center rounded-lg px-2 py-2 text-[13px] font-medium transition-all',
              isAiRoute
                ? 'bg-zinc-900 dark:bg-blue-600 text-white shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
          </NavLink>
        ) : (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setAiMenuOpen((prev) => !prev)}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors cursor-pointer',
                isAiRoute
                  ? 'bg-blue-50/90 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/20'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Sparkles className={cn('h-4 w-4 shrink-0', isAiRoute ? 'text-blue-600 dark:text-blue-400' : '')} />
                <span className="truncate">AI Intelligence</span>
              </span>
              {aiMenuOpen ? (
                <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
              )}
            </button>

            {aiMenuOpen && (
              <div className="ml-3 pl-2.5 border-l border-zinc-200 dark:border-zinc-800 space-y-0.5 py-0.5">
                {aiSubNav.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <NavLink
                      key={sub.path}
                      to={sub.path}
                      end={sub.end}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-zinc-900 dark:bg-zinc-800 text-white shadow-2xs'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-200'
                        )
                      }
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Notification Center Section */}
      <div className="space-y-1">
        {!isCollapsed && (
          <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5">
            Communication
          </p>
        )}

        {isCollapsed ? (
          <NavLink
            to="/notifications"
            title="Notification Center"
            className={cn(
              'flex items-center justify-center rounded-lg px-2 py-2 text-[13px] font-medium transition-all',
              isNotifRoute
                ? 'bg-zinc-900 dark:bg-blue-600 text-white shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <Bell className="h-4 w-4 shrink-0" />
          </NavLink>
        ) : (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setNotifMenuOpen((prev) => !prev)}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors cursor-pointer',
                isNotifRoute
                  ? 'bg-blue-50/90 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/20'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Bell className={cn('h-4 w-4 shrink-0', isNotifRoute ? 'text-blue-600 dark:text-blue-400' : '')} />
                <span className="truncate">Notification Center</span>
              </span>
              {notifMenuOpen ? (
                <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
              )}
            </button>

            {notifMenuOpen && (
              <div className="ml-3 pl-2.5 border-l border-zinc-200 dark:border-zinc-800 space-y-0.5 py-0.5">
                {notifSubNav.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <NavLink
                      key={sub.path}
                      to={sub.path}
                      end={sub.end}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-zinc-900 dark:bg-zinc-800 text-white shadow-2xs'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-200'
                        )
                      }
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Management Section */}
      <div className="space-y-1">
        {!isCollapsed && (
          <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-1.5">
            Management
          </p>
        )}
        {manageNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all',
                  isCollapsed && 'justify-center px-2',
                  isActive
                    ? 'bg-zinc-900 dark:bg-blue-600 text-white shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 antialiased">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col justify-between border-r border-zinc-200/90 dark:border-zinc-800/90 bg-white dark:bg-zinc-950 p-3.5 shrink-0 sticky top-0 h-screen transition-all duration-200',
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <div className="space-y-5 overflow-y-auto no-scrollbar pb-4">
          {/* Logo Header & Collapse Button */}
          <div className={cn('flex items-center gap-2 px-1 py-0.5', sidebarCollapsed ? 'justify-center' : 'justify-between')}>
            <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 dark:bg-blue-600 text-white shrink-0 shadow-2xs">
                <Compass className="h-4 w-4" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0 text-left">
                  <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white block leading-tight">
                    WebPilot AI
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block leading-tight">
                    Intelligence &amp; Analytics
                  </span>
                </div>
              )}
            </Link>

            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {sidebarCollapsed && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Super Admin Shortcut */}
          {user?.isSuperAdmin && (
            <Link
              to="/admin"
              title={sidebarCollapsed ? 'Platform Admin' : undefined}
              className={cn(
                'flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors border',
                sidebarCollapsed && 'justify-center px-2',
                location.pathname === '/admin'
                  ? 'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/30'
                  : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              )}
            >
              <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
              {!sidebarCollapsed && <span>Platform Admin</span>}
            </Link>
          )}

          {renderSidebarNav(sidebarCollapsed)}
        </div>

        {/* Bottom User Profile */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <div
            className={cn(
              'flex items-center gap-2 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80',
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-zinc-800 text-white font-semibold text-xs uppercase shrink-0">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0 text-left">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">{user?.fullName}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user?.email}</p>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                onClick={() => {
                  resetWebsites();
                  logout().then(() => navigate('/login'));
                }}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200/90 dark:border-zinc-800/90 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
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
              <span className="font-semibold text-sm text-zinc-900 dark:text-white hidden sm:inline">WebPilot AI</span>
            </Link>

            <div className="hidden sm:flex items-center gap-2">
              {renderOrgSwitcher(desktopOrgRef, false)}
              {renderWebsiteSwitcher(desktopSiteRef, false)}
            </div>

            <div className="hidden xl:flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500 pl-1 min-w-0">
              <span>/</span>
              <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">{getPageBreadcrumb()}</span>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex sm:hidden items-center gap-1.5">
              {renderWebsiteSwitcher(mobileSiteRef, true)}
              {renderOrgSwitcher(mobileOrgRef, true)}
            </div>

            <Link
              to="/websites/new"
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-zinc-900 dark:bg-blue-600 text-white text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Add Website</span>
            </Link>

            {user?.isSuperAdmin && (
              <Link to="/admin" className="hidden sm:inline-flex">
                <Badge variant="purple" size="md" className="cursor-pointer">
                  Admin
                </Badge>
              </Link>
            )}

            <button
              onClick={toggleTheme}
              className="flex items-center justify-center h-8 w-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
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
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between z-10 text-left overflow-y-auto">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-blue-600 text-white">
                      <Compass className="h-4 w-4" />
                    </div>
                    <span className="font-semibold text-sm text-zinc-900 dark:text-white">WebPilot AI</span>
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
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30"
                  >
                    <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span>Platform Admin</span>
                  </Link>
                )}

                {renderSidebarNav(false)}
              </div>

              <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="px-1">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">{user?.fullName}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={() => {
                    resetWebsites();
                    logout().then(() => navigate('/login'));
                  }}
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
