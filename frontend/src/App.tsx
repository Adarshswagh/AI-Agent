import { motion } from 'framer-motion';
import { Compass, CheckCircle2 } from 'lucide-react';
import { useAppStore } from './store/useAppStore';

export const App = () => {
  const { appName, isReady } = useAppStore();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex max-w-md flex-col items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-8 shadow-2xl backdrop-blur-sm"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
          <Compass className="h-8 w-8 animate-pulse" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{appName}</h1>
        <p className="text-sm text-slate-400">
          Initial project structure initialized. Ready for application architecture and module development.
        </p>
        <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Status: {isReady ? 'Ready' : 'Initializing'}</span>
        </div>
      </motion.div>
    </div>
  );
};

export default App;
