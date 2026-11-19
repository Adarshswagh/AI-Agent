import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { Role } from '@prisma/client';

export async function requireTenant(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required prior to tenant resolution.' },
    });
    return;
  }

  // Look for organization ID in header, query, or params
  const headerOrgId = req.headers['x-organization-id'] as string | undefined;
  const paramOrgId = req.params.organizationId as string | undefined;
  const requestedOrgId = headerOrgId || paramOrgId;

  try {
    let membership;

    if (requestedOrgId) {
      // Validate that user explicitly belongs to requested organization
      membership = await prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId: requestedOrgId,
            userId: req.user.id,
          },
        },
        include: {
          organization: true,
        },
      });
    } else {
      // Fallback: resolve user's primary or first membership
      membership = await prisma.organizationMember.findFirst({
        where: { userId: req.user.id },
        include: { organization: true },
        orderBy: { createdAt: 'asc' },
      });
    }

    if (!membership) {
      res.status(403).json({
        success: false,
        error: {
          message: 'Tenant access denied. You do not belong to the requested organization.',
        },
      });
      return;
    }

    req.tenant = {
      id: membership.organization.id,
      name: membership.organization.name,
      slug: membership.organization.slug,
      role: membership.role,
    };

    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Failed to verify tenant authorization context.' },
    });
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      res.status(403).json({
        success: false,
        error: { message: 'Tenant context required for role verification.' },
      });
      return;
    }

    if (!allowedRoles.includes(req.tenant.role)) {
      res.status(403).json({
        success: false,
        error: {
          message: `Insufficient permissions. Operation requires role: ${allowedRoles.join(' or ')}.`,
        },
      });
      return;
    }

    next();
  };
}

