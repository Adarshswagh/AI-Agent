import { create } from 'zustand';

interface AppState {
  appName: string;
  isReady: boolean;
  setReady: (isReady: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  appName: 'WebPilot AI',
  isReady: true,
  setReady: (isReady: boolean) => set({ isReady }),
}));

