import React from 'react';
import { Compass, Sparkles, ShieldCheck, Zap } from 'lucide-react';

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex min-h-screen w-full bg-slate-950 text-slate-100">
      {/* Left Branding / Value Proposition Column (hidden on mobile) */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 p-12 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950/40 border-r border-slate-800/80 relative overflow-hidden">
        {/* Background Ambient Glow */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-lg shadow-blue-500/25">
            <Compass className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">WebPilot AI</h1>
            <p className="text-xs text-blue-400 font-medium">Autonomous SaaS Intelligence</p>
          </div>
        </div>

        <div className="relative z-10 space-y-8 max-w-md">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-blue-500/30 bg-blue-500/10 text-xs font-semibold text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Next-Gen Enterprise Web Intelligence</span>
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
              Automated Website Discovery & Deep Business Profiling.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Register any business website. Our crawler inspects public pages, identifies industry verticals with AI, and configures dynamic schemas automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-800/70 bg-slate-900/40 backdrop-blur-sm">
              <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">Strict Multi-Tenant Isolation</h4>
                <p className="text-xs text-slate-400">Enterprise data partitioning with role-based access control.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-800/70 bg-slate-900/40 backdrop-blur-sm">
              <Zap className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">Dynamic Field Intelligence</h4>
                <p className="text-xs text-slate-400">Tailored data architectures generated dynamically per industry.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} WebPilot AI Inc. Enterprise SaaS Platform. All rights reserved.
        </div>
      </div>

      {/* Right Form Container */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12 relative">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
};

