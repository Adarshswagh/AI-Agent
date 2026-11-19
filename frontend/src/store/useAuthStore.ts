import { create } from 'zustand';
import apiClient from '../services/api';

export interface User {
  id: string;
  email: string;
  fullName: string;
  isEmailVerified: boolean;
  isSuperAdmin?: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  websitesCount?: number;
  membersCount?: number;
}

interface AuthState {
  user: User | null;
  organization: Organization | null;
  organizations: Organization[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (data: {
    fullName: string;
    email: string;
    password: string;
    companyName: string;
    acceptTerms: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<boolean>;
  loadOrganizations: () => Promise<void>;
  setActiveOrganization: (orgId: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  organization: null,
  organizations: [],
  isAuthenticated: !!localStorage.getItem('webpilot_access_token'),
  isLoading: true,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const res = await apiClient.post('/api/auth/login', { email, password });
      const { user, organization, accessToken } = res.data.data;

      localStorage.setItem('webpilot_access_token', accessToken);
      if (organization?.id) {
        localStorage.setItem('webpilot_active_org_id', organization.id);
      }

      set({
        user,
        organization,
        isAuthenticated: true,
        isLoading: false,
      });

      await get().loadOrganizations();
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (data) => {
    set({ isLoading: true });
    try {
      const res = await apiClient.post('/api/auth/register', data);
      const { user, organization, accessToken } = res.data.data;

      localStorage.setItem('webpilot_access_token', accessToken);
      if (organization?.id) {
        localStorage.setItem('webpilot_active_org_id', organization.id);
      }

      set({
        user,
        organization,
        isAuthenticated: true,
        isLoading: false,
      });

      await get().loadOrganizations();
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    try {
      await apiClient.post('/api/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('webpilot_access_token');
      localStorage.removeItem('webpilot_active_org_id');
      set({
        user: null,
        organization: null,
        organizations: [],
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  checkAuth: async () => {
    const token = localStorage.getItem('webpilot_access_token');
    if (!token) {
      set({ user: null, organization: null, isAuthenticated: false, isLoading: false });
      return false;
    }

    try {
      const res = await apiClient.get('/api/auth/me');
      const { user, organization } = res.data.data;

      set({
        user,
        organization,
        isAuthenticated: true,
        isLoading: false,
      });

      await get().loadOrganizations();
      return true;
    } catch {
      localStorage.removeItem('webpilot_access_token');
      localStorage.removeItem('webpilot_active_org_id');
      set({ user: null, organization: null, isAuthenticated: false, isLoading: false });
      return false;
    }
  },

  loadOrganizations: async () => {
    try {
      const res = await apiClient.get('/api/organizations');
      const organizations = res.data.data;
      set({ organizations });

      const activeOrgId = localStorage.getItem('webpilot_active_org_id');
      const currentOrg = organizations.find((o: Organization) => o.id === activeOrgId) || organizations[0] || null;

      if (currentOrg) {
        localStorage.setItem('webpilot_active_org_id', currentOrg.id);
        set({ organization: currentOrg });
      }
    } catch {
      // Ignore
    }
  },

  setActiveOrganization: async (orgId: string) => {
    const current = get().organizations.find((o) => o.id === orgId);
    if (current) {
      localStorage.setItem('webpilot_active_org_id', current.id);
      set({ organization: current });
    }
  },
}));

