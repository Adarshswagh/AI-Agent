import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  PlugZap,
  FileText,
  Users,
  UserCheck,
  Workflow,
  SlidersHorizontal,
  Globe,
} from 'lucide-react';
import { cn } from '../../utils';
import { useWebsiteStore } from '../../store/useWebsiteStore';
import { Badge } from '../../components/ui/Badge';

export const NotificationHeaderNav: React.FC<{
  title: string;
  subtitle: string;
  rightActions?: React.ReactNode;
}> = ({ title, subtitle, rightActions }) => {
  const location = useLocation();
  const { websites, selectedWebsiteId } = useWebsiteStore();
  const activeWebsite = websites.find((w) => w.id === selectedWebsiteId);

  const tabs = [
    { label: 'Overview & Analytics', path: '/notifications', icon: Bell },
    { label: 'Channels & Accounts', path: '/notifications/settings', icon: PlugZap },
    { label: 'Templates & AI', path: '/notifications/templates', icon: FileText },
    { label: 'Team & Roles', path: '/notifications/team', icon: Users },
    { label: 'Lead Assignment', path: '/notifications/leads', icon: UserCheck },
    { label: 'Automation Builder', path: '/notifications/automations', icon: Workflow },
    { label: 'Preferences & Logs', path: '/notifications/preferences', icon: SlidersHorizontal },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeWebsite && (
            <Badge variant="outline" className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] py-1 px-2.5">
              <Globe className="h-3 w-3 text-blue-600" />
              {activeWebsite.domain}
            </Badge>
          )}
          {rightActions}
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-xl border border-zinc-200/90 dark:border-zinc-800/90 bg-zinc-100/70 dark:bg-zinc-900/70 p-1 overflow-x-auto no-scrollbar text-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap shrink-0',
                active
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-zinc-800/50'
              )}
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0', active && 'text-blue-600 dark:text-blue-400')} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
