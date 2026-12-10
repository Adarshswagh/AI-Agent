import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { LeadStatus, Role, TeamRole } from '@prisma/client';
import { prisma } from '../../config/database';

export const DEFAULT_TEAM_PERMISSIONS: Record<TeamRole, Record<string, boolean>> = {
  BUSINESS_OWNER: {
    manageIntegrations: true,
    manageTeam: true,
    manageTemplates: true,
    manageAutomations: true,
    assignLeads: true,
    viewAllLeads: true,
    viewAnalytics: true,
  },
  ADMIN: {
    manageIntegrations: true,
    manageTeam: true,
    manageTemplates: true,
    manageAutomations: true,
    assignLeads: true,
    viewAllLeads: true,
    viewAnalytics: true,
  },
  SALES_MANAGER: {
    manageIntegrations: false,
    manageTeam: true,
    manageTemplates: true,
    manageAutomations: true,
    assignLeads: true,
    viewAllLeads: true,
    viewAnalytics: true,
  },
  SALES_EXECUTIVE: {
    manageIntegrations: false,
    manageTeam: false,
    manageTemplates: false,
    manageAutomations: false,
    assignLeads: false,
    viewAllLeads: false,
    viewAnalytics: true,
  },
  MARKETING_MANAGER: {
    manageIntegrations: false,
    manageTeam: false,
    manageTemplates: true,
    manageAutomations: true,
    assignLeads: false,
    viewAllLeads: true,
    viewAnalytics: true,
  },
  SUPPORT_EXECUTIVE: {
    manageIntegrations: false,
    manageTeam: false,
    manageTemplates: false,
    manageAutomations: false,
    assignLeads: false,
    viewAllLeads: false,
    viewAnalytics: false,
  },
};

export class TeamManagementService {
  private mapTeamRoleToBaseRole(teamRole: TeamRole): Role {
    if (teamRole === TeamRole.BUSINESS_OWNER) return Role.OWNER;
    if (teamRole === TeamRole.ADMIN) return Role.ADMIN;
    return Role.MEMBER;
  }

  async listMembers(organizationId: string) {
    const members = await prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
          },
        },
        _count: {
          select: {
            assignedLeads: {
              where: {
                deletedAt: null,
                status: { notIn: [LeadStatus.CONVERTED, LeadStatus.LOST] },
              },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'asc' }],
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      fullName: m.user.fullName,
      email: m.user.email,
      avatarUrl: m.user.avatarUrl,
      baseRole: m.role,
      teamRole: m.teamRole,
      department: m.department,
      designation: m.designation,
      phoneNumber: m.phoneNumber,
      languages: (m.languagesJson as string[]) || ['English'],
      permissions:
        (m.permissionsJson as Record<string, boolean>) || DEFAULT_TEAM_PERMISSIONS[m.teamRole],
      maxActiveLeads: m.maxActiveLeads,
      activeLeadsCount: m._count.assignedLeads,
      isActive: m.isActive,
      createdAt: m.createdAt,
    }));
  }

  async addTeamMember(
    organizationId: string,
    dto: {
      fullName: string;
      email: string;
      password?: string;
      phoneNumber?: string;
      department?: string;
      designation?: string;
      teamRole: TeamRole;
      languages?: string[];
      permissions?: Record<string, boolean>;
      maxActiveLeads?: number;
    }
  ) {
    const email = dto.email.toLowerCase().trim();
    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      const rawPassword = dto.password || crypto.randomBytes(12).toString('hex');
      const passwordHash = await bcrypt.hash(rawPassword, 10);
      user = await prisma.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          isEmailVerified: false,
        },
      });
    }

    const existingMembership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: user.id,
        },
      },
    });
    if (existingMembership) {
      throw Object.assign(new Error('This user is already a team member of your organization.'), {
        statusCode: 409,
      });
    }

    const baseRole = this.mapTeamRoleToBaseRole(dto.teamRole);
    const mergedPerms = {
      ...DEFAULT_TEAM_PERMISSIONS[dto.teamRole],
      ...(dto.permissions || {}),
    };

    const member = await prisma.organizationMember.create({
      data: {
        organizationId,
        userId: user.id,
        role: baseRole,
        teamRole: dto.teamRole,
        department: dto.department || null,
        designation: dto.designation || null,
        phoneNumber: dto.phoneNumber || null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        languagesJson: (dto.languages || ['English']) as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        permissionsJson: mergedPerms as any,
        maxActiveLeads: dto.maxActiveLeads ?? 25,
        isActive: true,
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    return member;
  }

  async updateTeamMember(
    organizationId: string,
    memberId: string,
    dto: {
      phoneNumber?: string;
      department?: string;
      designation?: string;
      teamRole?: TeamRole;
      languages?: string[];
      permissions?: Record<string, boolean>;
      maxActiveLeads?: number;
      isActive?: boolean;
    }
  ) {
    const existing = await prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
    });
    if (!existing) {
      throw Object.assign(new Error('Team member not found in your organization.'), { statusCode: 404 });
    }

    if (dto.isActive === false && existing.role === Role.OWNER) {
      const ownerCount = await prisma.organizationMember.count({
        where: { organizationId, role: Role.OWNER, isActive: true },
      });
      if (ownerCount <= 1) {
        throw Object.assign(new Error('Cannot deactivate the only active Business Owner.'), {
          statusCode: 400,
        });
      }
    }

    const nextBaseRole = dto.teamRole ? this.mapTeamRoleToBaseRole(dto.teamRole) : existing.role;

    return prisma.organizationMember.update({
      where: { id: existing.id },
      data: {
        role: nextBaseRole,
        ...(dto.teamRole ? { teamRole: dto.teamRole } : {}),
        ...(dto.department !== undefined ? { department: dto.department } : {}),
        ...(dto.designation !== undefined ? { designation: dto.designation } : {}),
        ...(dto.phoneNumber !== undefined ? { phoneNumber: dto.phoneNumber } : {}),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(dto.languages ? { languagesJson: dto.languages as any } : {}),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(dto.permissions ? { permissionsJson: dto.permissions as any } : {}),
        ...(dto.maxActiveLeads !== undefined ? { maxActiveLeads: dto.maxActiveLeads } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  async getTeamActivity(organizationId: string) {
    return prisma.leadActivity.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        lead: { select: { id: true, customerName: true, status: true } },
        member: {
          include: { user: { select: { fullName: true, email: true } } },
        },
      },
    });
  }
}

export const teamManagementService = new TeamManagementService();
