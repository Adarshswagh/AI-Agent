import { prisma } from '../../config/database';

export class AdminService {
  async getPlatformOverview() {
    const [totalUsers, totalOrganizations, totalWebsites, totalScans, completedScans, failedScans] =
      await Promise.all([
        prisma.user.count(),
        prisma.organization.count(),
        prisma.website.count(),
        prisma.websiteScan.count(),
        prisma.websiteScan.count({ where: { status: 'COMPLETED' } }),
        prisma.websiteScan.count({ where: { status: 'FAILED' } }),
      ]);

    return {
      totalUsers,
      totalOrganizations,
      totalWebsites,
      totalScans,
      completedScans,
      failedScans,
    };
  }

  async getAllUsers() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const users: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        u.id, 
        u.email, 
        u."fullName", 
        u."isEmailVerified", 
        u."isSuperAdmin", 
        u."createdAt",
        COUNT(DISTINCT om."organizationId") as "organizationsCount"
      FROM "User" u
      LEFT JOIN "OrganizationMember" om ON om."userId" = u.id
      GROUP BY u.id
      ORDER BY u."createdAt" DESC
    `);

    return users.map((u) => ({
      ...u,
      isSuperAdmin: Boolean(u.isSuperAdmin),
      isEmailVerified: Boolean(u.isEmailVerified),
      organizationsCount: Number(u.organizationsCount || 0),
    }));
  }

  async getAllOrganizations() {
    return prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            websites: true,
            members: true,
          },
        },
      },
    });
  }

  async getAllWebsites() {
    return prisma.website.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        businessProfile: {
          include: {
            industry: true,
          },
        },
        scans: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  }

  async getGlobalScanLogs() {
    return prisma.websiteScan.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        website: {
          select: {
            id: true,
            name: true,
            url: true,
            domain: true,
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });
  }

  async updateUser(
    id: string,
    data: { fullName?: string; email?: string; isEmailVerified?: boolean; isSuperAdmin?: boolean }
  ) {
    const updatePayload: Record<string, unknown> = {};
    if (data.fullName !== undefined) updatePayload.fullName = data.fullName;
    if (data.email !== undefined) updatePayload.email = data.email;
    if (data.isEmailVerified !== undefined) updatePayload.isEmailVerified = data.isEmailVerified;

    if (Object.keys(updatePayload).length > 0) {
      await prisma.user.update({
        where: { id },
        data: updatePayload,
      });
    }

    if (typeof data.isSuperAdmin === 'boolean') {
      await prisma.$executeRawUnsafe(
        `UPDATE "User" SET "isSuperAdmin" = $1 WHERE id = $2`,
        data.isSuperAdmin,
        id
      );
    }

    return { success: true };
  }

  async deleteUser(id: string, callerId?: string) {
    if (callerId && id === callerId) {
      throw new Error('Security violation: Cannot delete your own active Super Admin account.');
    }

    return prisma.user.delete({
      where: { id },
    });
  }

  async updateOrganization(
    id: string,
    data: { name?: string; slug?: string; billingEmail?: string }
  ) {
    return prisma.organization.update({
      where: { id },
      data,
    });
  }

  async deleteOrganization(id: string) {
    return prisma.organization.delete({
      where: { id },
    });
  }

  async updateWebsite(
    id: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: { name?: string; url?: string; domain?: string; scanStatus?: any; isConfigured?: boolean }
  ) {
    return prisma.website.update({
      where: { id },
      data,
    });
  }

  async deleteWebsite(id: string) {
    return prisma.website.delete({
      where: { id },
    });
  }

  async deleteScan(id: string) {
    return prisma.websiteScan.delete({
      where: { id },
    });
  }
}

export const adminService = new AdminService();
