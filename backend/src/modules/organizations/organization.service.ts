import { prisma } from '../../config/database';
import { Role } from '@prisma/client';
import crypto from 'crypto';

export class OrganizationService {
  async getUserOrganizations(userId: string) {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId },
      include: {
        organization: {
          include: {
            _count: {
              select: {
                websites: true,
                members: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      billingEmail: m.organization.billingEmail,
      role: m.role,
      websitesCount: m.organization._count.websites,
      membersCount: m.organization._count.members,
      createdAt: m.organization.createdAt,
    }));
  }

  async getOrganizationById(orgId: string, userId: string) {
    const member = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgId,
          userId,
        },
      },
      include: {
        organization: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    email: true,
                    avatarUrl: true,
                  },
                },
              },
            },
            websites: {
              select: {
                id: true,
                name: true,
                url: true,
                scanStatus: true,
                isConfigured: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    if (!member) {
      throw new Error('Organization not found or you lack access.');
    }

    return {
      organization: member.organization,
      userRole: member.role,
    };
  }

  async createOrganization(userId: string, name: string) {
    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;

    return prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name, slug },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId,
          role: Role.OWNER,
        },
      });

      return org;
    });
  }

  async updateOrganization(orgId: string, data: { name?: string; billingEmail?: string }) {
    return prisma.organization.update({
      where: { id: orgId },
      data,
    });
  }

  async addMember(orgId: string, email: string, role: Role = Role.MEMBER) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new Error('User with this email does not exist on the platform.');
    }

    const existing = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgId,
          userId: user.id,
        },
      },
    });

    if (existing) {
      throw new Error('User is already a member of this organization.');
    }

    return prisma.organizationMember.create({
      data: {
        organizationId: orgId,
        userId: user.id,
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }
}

export const organizationService = new OrganizationService();

