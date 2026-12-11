import { create } from 'zustand';
import apiClient from '../services/api';

export interface GlobalWebsite {
  id: string;
  name: string;
  domain: string;
  url: string;
  trackingSiteId?: string;
  scanStatus?: string;
  isConfigured?: boolean;
  organizationId?: string;
}

interface WebsiteState {
  websites: GlobalWebsite[];
  selectedWebsiteId: string;
  isLoading: boolean;
  loadedOrgId: string | null;
  loadWebsites: (orgId?: string | null, force?: boolean) => Promise<GlobalWebsite[]>;
  selectWebsite: (websiteId: string, orgId?: string | null) => void;
  resetWebsites: () => void;
}

function getStorageKey(orgId?: string | null): string {
  const resolvedOrg = orgId || localStorage.getItem('webpilot_active_org_id') || 'default';
  return `webpilot_active_website_id_${resolvedOrg}`;
}

function readPersistedWebsiteId(orgId?: string | null): string {
  try {
    return (
      localStorage.getItem(getStorageKey(orgId)) ||
      localStorage.getItem('webpilot_active_website_id') ||
      ''
    );
  } catch {
    return '';
  }
}

function writePersistedWebsiteId(websiteId: string, orgId?: string | null): void {
  try {
    if (websiteId) {
      localStorage.setItem(getStorageKey(orgId), websiteId);
      localStorage.setItem('webpilot_active_website_id', websiteId);
    }
  } catch {
    // Ignore storage access errors
  }
}

export const useWebsiteStore = create<WebsiteState>((set, get) => ({
  websites: [],
  selectedWebsiteId: readPersistedWebsiteId(),
  isLoading: false,
  loadedOrgId: null,

  loadWebsites: async (orgId?: string | null, force = false) => {
    const activeOrg = orgId ?? localStorage.getItem('webpilot_active_org_id');
    const state = get();
    if (!force && state.loadedOrgId === activeOrg && state.websites.length > 0) {
      return state.websites;
    }

    set({ isLoading: true });
    try {
      const res = await apiClient.get('/api/websites', { params: { limit: 100 } });
      const sites: GlobalWebsite[] = res.data?.data || [];

      const persistedId = readPersistedWebsiteId(activeOrg);
      const currentId = get().selectedWebsiteId;

      let nextId = '';
      if (persistedId && sites.some((s) => s.id === persistedId)) {
        nextId = persistedId;
      } else if (currentId && sites.some((s) => s.id === currentId)) {
        nextId = currentId;
      } else if (sites.length > 0) {
        nextId = sites[0].id;
      }

      if (nextId) {
        writePersistedWebsiteId(nextId, activeOrg);
      }

      set({
        websites: sites,
        selectedWebsiteId: nextId,
        loadedOrgId: activeOrg || 'default',
        isLoading: false,
      });
      return sites;
    } catch {
      set({ isLoading: false });
      return get().websites;
    }
  },

  selectWebsite: (websiteId: string, orgId?: string | null) => {
    const activeOrg = orgId ?? get().loadedOrgId ?? localStorage.getItem('webpilot_active_org_id');
    writePersistedWebsiteId(websiteId, activeOrg);
    set({ selectedWebsiteId: websiteId });
  },

  resetWebsites: () => {
    set({ websites: [], selectedWebsiteId: '', loadedOrgId: null, isLoading: false });
  },
}));
