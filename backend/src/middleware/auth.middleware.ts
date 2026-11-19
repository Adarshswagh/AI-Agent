import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/token.utils';
import { prisma } from '../config/database';

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required. Missing or malformed authorization token.' },
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        isEmailVerified: true,
      },
    });

    if (!user) {
      res.status(401).json({
        success: false,
        error: { message: 'Invalid authentication token. User no longer exists.' },
      });
      return;
    }

    // Check platform superadmin status from database
    const adminCheck = await prisma.$queryRawUnsafe<Array<{ isSuperAdmin: boolean }>>(
      `SELECT "isSuperAdmin" FROM "User" WHERE id = $1`,
      user.id
    );

    req.user = {
      ...user,
      isSuperAdmin: Boolean(adminCheck[0]?.isSuperAdmin),
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      error: { message: 'Invalid or expired access token. Please log in again.' },
    });
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isSuperAdmin) {
    res.status(403).json({
      success: false,
      error: { message: 'Access denied. Platform Super Admin credentials required.' },
    });
    return;
  }
  next();
}
