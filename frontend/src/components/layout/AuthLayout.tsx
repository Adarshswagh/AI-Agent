import React from 'react';
import { Compass, ShieldCheck, BarChart3, Globe, Sun, Moon } from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme } = useThemeStore();

  return (
    <div className="flex min-h-screen w-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Left Context Panel (Desktop only) */}
      <div className="hidden lg:flex flex-col justify-between w-[46%] p-12 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 dark:bg-blue-600 text-white">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white leading-tight">
              WebPilot
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-tight">
              Web Analytics & Site Profiling
            </p>
          </div>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white leading-tight">
              First-party web analytics and site configuration in one place.
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Connect any website or mobile app, inspect public pages, structure business attributes, and measure real visitor journeys without third-party clutter.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
              <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Visitor & Page Telemetry</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Per-visitor timelines, session tracking, traffic sources, and page performance.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
              <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Automated Site Discovery</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Crawl public pages safely to detect industry verticals and generate dynamic schemas.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Multi-Tenant Workspaces</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Isolated data per organization with role-based member permissions.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-zinc-500 dark:text-zinc-400">
          © {new Date().getFullYear()} WebPilot. All rights reserved.
        </div>
      </div>

      {/* Right Form Container */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-8 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-blue-600 text-white">
              <Compass className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-zinc-900 dark:text-white">WebPilot</span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex items-center justify-center h-8 w-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-2xs">
            {children}
          </div>
        </div>

        <div className="text-center text-xs text-zinc-500 dark:text-zinc-500 lg:hidden">
          © {new Date().getFullYear()} WebPilot
        </div>
      </div>
    </div>
  );
};
