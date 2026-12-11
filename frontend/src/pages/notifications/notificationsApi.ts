import apiClient from '../../services/api';

export const notificationsApi = {
  // Communication Settings (Model A / Model B)
  getIntegrations: () => apiClient.get('/api/notifications/integrations'),
  saveIntegration: (payload: Record<string, unknown>) =>
    apiClient.put('/api/notifications/integrations', payload),
  testIntegration: (channel: string) =>
    apiClient.post(`/api/notifications/integrations/${channel}/test`),
  syncWhatsAppTemplates: () =>
    apiClient.post('/api/notifications/integrations/whatsapp/sync-templates'),

  // Platform Admin Shared Providers (Model B)
  listAdminSharedProviders: () => apiClient.get('/api/admin/communication-providers'),
  saveAdminSharedProvider: (payload: Record<string, unknown>) =>
    apiClient.put('/api/admin/communication-providers', payload),

  // Team Management
  listTeamMembers: () => apiClient.get('/api/team/members'),
  addTeamMember: (payload: Record<string, unknown>) => apiClient.post('/api/team/members', payload),
  updateTeamMember: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/api/team/members/${id}`, payload),
  getTeamActivity: () => apiClient.get('/api/team/activity'),

  // Leads & Assignment Engine
  listLeads: (params?: Record<string, string>) => apiClient.get('/api/leads', { params }),
  getLeadDetails: (id: string) => apiClient.get(`/api/leads/${id}`),
  getUnassignedAlerts: (websiteId?: string) =>
    apiClient.get('/api/leads/alerts/unassigned', {
      params: websiteId ? { websiteId } : undefined,
    }),
  createLead: (payload: Record<string, unknown>) => apiClient.post('/api/leads', payload),
  assignLead: (id: string, payload: Record<string, unknown>) =>
    apiClient.post(`/api/leads/${id}/assign`, payload),
  updateLeadStatus: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/api/leads/${id}/status`, payload),
  listAssignmentRules: () => apiClient.get('/api/leads/rules'),
  createAssignmentRule: (payload: Record<string, unknown>) => apiClient.post('/api/leads/rules', payload),

  // Templates & AI Template Generator
  listTemplates: (params?: Record<string, string>) =>
    apiClient.get('/api/notifications/templates', { params }),
  createTemplate: (payload: Record<string, unknown>) =>
    apiClient.post('/api/notifications/templates', payload),
  updateTemplate: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/api/notifications/templates/${id}`, payload),
  duplicateTemplate: (id: string) =>
    apiClient.post(`/api/notifications/templates/${id}/duplicate`),
  deleteTemplate: (id: string) => apiClient.delete(`/api/notifications/templates/${id}`),
  previewTemplate: (id: string, variables?: Record<string, unknown>) =>
    apiClient.post(`/api/notifications/templates/${id}/preview`, { variables }),
  generateAITemplate: (payload: Record<string, unknown>) =>
    apiClient.post('/api/notifications/templates/ai-generate', payload),
  approveTemplate: (id: string, decision: 'APPROVED' | 'REJECTED') =>
    apiClient.post(`/api/notifications/templates/${id}/approve`, { decision }),

  // Dispatch, WhatsApp Conversations & Push Devices
  sendNotification: (payload: Record<string, unknown>) =>
    apiClient.post('/api/notifications/send', payload),
  listWhatsAppConversations: () => apiClient.get('/api/notifications/whatsapp/conversations'),
  subscribePush: (payload: Record<string, unknown>) =>
    apiClient.post('/api/notifications/push/subscribe', payload),
  unsubscribePush: (deviceToken: string) =>
    apiClient.delete('/api/notifications/push/subscribe', { data: { deviceToken } }),
  listPushDevices: () => apiClient.get('/api/notifications/push/my'),

  // Automation Builder
  listAutomations: (websiteId?: string) =>
    apiClient.get('/api/notifications/automations', {
      params: websiteId ? { websiteId } : undefined,
    }),
  createAutomation: (payload: Record<string, unknown>) =>
    apiClient.post('/api/notifications/automations', payload),
  updateAutomation: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/api/notifications/automations/${id}`, payload),
  duplicateAutomation: (id: string) =>
    apiClient.post(`/api/notifications/automations/${id}/duplicate`),
  deleteAutomation: (id: string) => apiClient.delete(`/api/notifications/automations/${id}`),
  listAutomationRuns: (websiteId?: string) =>
    apiClient.get('/api/notifications/automations/runs', {
      params: websiteId ? { websiteId } : undefined,
    }),

  // Preferences, Logs & Analytics
  getPreferences: () => apiClient.get('/api/notifications/preferences'),
  updatePreference: (payload: Record<string, unknown>) =>
    apiClient.put('/api/notifications/preferences', payload),
  listLogs: (params?: Record<string, string>) => apiClient.get('/api/notifications/logs', { params }),
  getAnalytics: (days: number = 30, websiteId?: string) =>
    apiClient.get('/api/notifications/analytics', {
      params: { days, ...(websiteId ? { websiteId } : {}) },
    }),
};
