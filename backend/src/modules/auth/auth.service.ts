import crypto from 'crypto';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import {
  hashPassword,
  verifyPassword,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../../utils/token.utils';
import { Role } from '@prisma/client';

export interface RegisterDTO {
  fullName: string;
  email: string;
  password: string;
  companyName: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export class AuthService {
  async register(data: RegisterDTO) {
    const existing = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existing) {
      throw new Error('A user with this email address already exists.');
    }

    const passwordHash = await hashPassword(data.password);
    const slugBase = data.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;

    // Execute atomic transaction: User + Organization + Owner Membership + Verification Token
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: data.fullName,
          email: data.email,
          passwordHash,
          isEmailVerified: false,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: data.companyName,
          slug,
          billingEmail: data.email,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          role: Role.OWNER,
        },
      });

      const verifyToken = crypto.randomBytes(32).toString('hex');
      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          token: verifyToken,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        },
      });

      const accessToken = generateAccessToken({ userId: user.id, email: user.email });
      const refreshToken = generateRefreshToken({ userId: user.id, email: user.email });

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
      });

      return {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          isEmailVerified: user.isEmailVerified,
        },
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          role: Role.OWNER,
        },
        accessToken,
        refreshToken,
        ...(env.NODE_ENV !== 'production' ? { verifyToken } : {}),
      };
    });
  }

  async login(data: LoginDTO) {
    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: {
        memberships: {
          include: {
            organization: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!user) {
      throw new Error('Invalid email or password.');
    }

    const isValid = await verifyPassword(data.password, user.passwordHash);
    if (!isValid) {
      throw new Error('Invalid email or password.');
    }

    const defaultMembership = user.memberships[0];

    const accessToken = generateAccessToken({ userId: user.id, email: user.email });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isEmailVerified: user.isEmailVerified,
      },
      organization: defaultMembership
        ? {
            id: defaultMembership.organization.id,
            name: defaultMembership.organization.name,
            slug: defaultMembership.organization.slug,
            role: defaultMembership.role,
          }
        : null,
      accessToken,
      refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new Error('Invalid or expired refresh token.');
    }

    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: {
        user: {
          include: {
            memberships: {
              include: { organization: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });

    if (!tokenRecord || tokenRecord.revokedAt || new Date() > tokenRecord.expiresAt) {
      throw new Error('Refresh token has expired or been revoked.');
    }

    // Revoke old token and rotate
    await prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revokedAt: new Date() },
    });

    const newAccessToken = generateAccessToken({
      userId: tokenRecord.user.id,
      email: tokenRecord.user.email,
    });
    const newRefreshToken = generateRefreshToken({
      userId: tokenRecord.user.id,
      email: tokenRecord.user.email,
    });

    await prisma.refreshToken.create({
      data: {
        userId: tokenRecord.user.id,
        token: newRefreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const defaultMembership = tokenRecord.user.memberships[0];

    return {
      user: {
        id: tokenRecord.user.id,
        email: tokenRecord.user.email,
        fullName: tokenRecord.user.fullName,
        isEmailVerified: tokenRecord.user.isEmailVerified,
      },
      organization: defaultMembership
        ? {
            id: defaultMembership.organization.id,
            name: defaultMembership.organization.name,
            slug: defaultMembership.organization.slug,
            role: defaultMembership.role,
          }
        : null,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await prisma.refreshToken
        .updateMany({
          where: { token: refreshToken, revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch(() => {});
    }
  }

  async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Return success anyway to avoid user enumeration
      return { message: 'If an account exists, a password reset link has been generated.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: resetToken,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    return {
      message: 'If an account exists, a password reset link has been generated.',
      ...(env.NODE_ENV !== 'production' ? { resetToken } : {}),
    };
  }

  async resetPassword(token: string, newPass: string) {
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!resetRecord || resetRecord.usedAt || new Date() > resetRecord.expiresAt) {
      throw new Error('Password reset token is invalid or has expired.');
    }

    const passwordHash = await hashPassword(newPass);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      // Revoke all existing refresh tokens for security
      prisma.refreshToken.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password has been reset successfully. You can now log in.' };
  }

  async verifyEmail(token: string) {
    const record = await prisma.emailVerificationToken.findUnique({
      where: { token },
    });

    if (!record || new Date() > record.expiresAt) {
      throw new Error('Email verification link is invalid or has expired.');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { isEmailVerified: true },
      }),
      prisma.emailVerificationToken.delete({
        where: { id: record.id },
      }),
    ]);

    return { message: 'Email address has been successfully verified.' };
  }
}

export const authService = new AuthService();

