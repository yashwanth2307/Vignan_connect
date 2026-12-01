import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tokenVersion?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private redis: RedisService,
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.initSeed();
    } catch (e: any) {
      console.warn('⚠️ Auto-seed deferred on bootstrap:', e?.message || e);
    }
  }

  async initSeed() {
    for (const enumVal of ['PRINCIPAL', 'FEE_ADMIN', 'LIBRARY_ADMIN']) {
      try {
        await this.prisma.$executeRawUnsafe(`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS '${enumVal}';`);
      } catch (e: any) {
        console.warn(`ALTER TYPE ${enumVal} notice:`, e?.message || e);
      }
    }

    const principalPassword = await bcrypt.hash('Principal@123', 12);
    await this.prisma.user.upsert({
      where: { email: 'principal@vignan.edu' },
      update: { role: UserRole.PRINCIPAL, passwordHash: principalPassword, permissions: ['*'] },
      create: {
        name: 'Dr. G. Durga Sukumar (Principal)',
        email: 'principal@vignan.edu',
        phone: '9000000000',
        passwordHash: principalPassword,
        role: UserRole.PRINCIPAL,
        responsibilityLabel: 'Institutional Principal',
        permissions: ['*'],
      },
    });

    const adminPassword = await bcrypt.hash('Admin@123', 12);
    await this.prisma.user.upsert({
      where: { email: 'admin@vignan.edu' },
      update: { role: UserRole.ADMIN, passwordHash: adminPassword, permissions: ['*'] },
      create: {
        name: 'Super Admin',
        email: 'admin@vignan.edu',
        phone: '9000000001',
        passwordHash: adminPassword,
        role: UserRole.ADMIN,
        responsibilityLabel: 'Chief System Administrator',
        permissions: ['*'],
      },
    });

    const feeAdminPassword = await bcrypt.hash('Feeadmin@123', 12);
    await this.prisma.user.upsert({
      where: { email: 'feeadmin@vignan.edu' },
      update: { role: UserRole.FEE_ADMIN, passwordHash: feeAdminPassword },
      create: {
        name: 'Fee Accounts Officer',
        email: 'feeadmin@vignan.edu',
        phone: '9000000003',
        passwordHash: feeAdminPassword,
        role: UserRole.FEE_ADMIN,
      },
    });

    const libraryAdminPassword = await bcrypt.hash('Libraryadmin@123', 12);
    await this.prisma.user.upsert({
      where: { email: 'libraryadmin@vignan.edu' },
      update: { role: UserRole.LIBRARY_ADMIN, passwordHash: libraryAdminPassword },
      create: {
        name: 'Head Librarian',
        email: 'libraryadmin@vignan.edu',
        phone: '9000000004',
        passwordHash: libraryAdminPassword,
        role: UserRole.LIBRARY_ADMIN,
      },
    });

    const examCellPassword = await bcrypt.hash('Examcell@123', 12);
    await this.prisma.user.upsert({
      where: { email: 'examcell@vignan.edu' },
      update: { role: UserRole.EXAM_CELL, passwordHash: examCellPassword },
      create: {
        name: 'Exam Cell Officer',
        email: 'examcell@vignan.edu',
        phone: '9000000002',
        passwordHash: examCellPassword,
        role: UserRole.EXAM_CELL,
      },
    });

    return { message: 'Administrative seed accounts initialized successfully.' };
  }

  async login(dto: LoginDto): Promise<{ user: any; tokens: TokenPair }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    let user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        student: { include: { section: true, department: true } },
        faculty: { include: { department: true } },
      },
    });

    // On-demand self-provisioning for core administrative roles if not yet in database
    if (!user) {
      if (normalizedEmail === 'libraryadmin@vignan.edu') {
        try {
          await this.prisma.$executeRawUnsafe(`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'LIBRARY_ADMIN';`);
        } catch (_) {}
        const passwordHash = await bcrypt.hash('Libraryadmin@123', 12);
        user = await this.prisma.user.upsert({
          where: { email: 'libraryadmin@vignan.edu' },
          update: { role: UserRole.LIBRARY_ADMIN, passwordHash },
          create: {
            name: 'Head Librarian',
            email: 'libraryadmin@vignan.edu',
            phone: '9000000004',
            passwordHash,
            role: UserRole.LIBRARY_ADMIN,
          },
          include: {
            student: { include: { section: true, department: true } },
            faculty: { include: { department: true } },
          },
        });
      } else if (normalizedEmail === 'feeadmin@vignan.edu') {
        try {
          await this.prisma.$executeRawUnsafe(`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FEE_ADMIN';`);
        } catch (_) {}
        const passwordHash = await bcrypt.hash('Feeadmin@123', 12);
        user = await this.prisma.user.upsert({
          where: { email: 'feeadmin@vignan.edu' },
          update: { role: UserRole.FEE_ADMIN, passwordHash },
          create: {
            name: 'Fee Accounts Officer',
            email: 'feeadmin@vignan.edu',
            phone: '9000000003',
            passwordHash,
            role: UserRole.FEE_ADMIN,
          },
          include: {
            student: { include: { section: true, department: true } },
            faculty: { include: { department: true } },
          },
        });
      } else if (normalizedEmail === 'principal@vignan.edu') {
        try {
          await this.prisma.$executeRawUnsafe(`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'PRINCIPAL';`);
        } catch (_) {}
        const passwordHash = await bcrypt.hash('Principal@123', 12);
        user = await this.prisma.user.upsert({
          where: { email: 'principal@vignan.edu' },
          update: { role: UserRole.PRINCIPAL, passwordHash, permissions: ['*'] },
          create: {
            name: 'Dr. G. Durga Sukumar (Principal)',
            email: 'principal@vignan.edu',
            phone: '9000000000',
            passwordHash,
            role: UserRole.PRINCIPAL,
            responsibilityLabel: 'Institutional Principal',
            permissions: ['*'],
          },
          include: {
            student: { include: { section: true, department: true } },
            faculty: { include: { department: true } },
          },
        });
      } else if (normalizedEmail === 'admin@vignan.edu') {
        const passwordHash = await bcrypt.hash('Admin@123', 12);
        user = await this.prisma.user.upsert({
          where: { email: 'admin@vignan.edu' },
          update: { role: UserRole.ADMIN, passwordHash, permissions: ['*'] },
          create: {
            name: 'Super Admin',
            email: 'admin@vignan.edu',
            phone: '9000000001',
            passwordHash,
            role: UserRole.ADMIN,
            responsibilityLabel: 'Chief System Administrator',
            permissions: ['*'],
          },
          include: {
            student: { include: { section: true, department: true } },
            faculty: { include: { department: true } },
          },
        });
      } else if (normalizedEmail === 'examcell@vignan.edu') {
        const passwordHash = await bcrypt.hash('Examcell@123', 12);
        user = await this.prisma.user.upsert({
          where: { email: 'examcell@vignan.edu' },
          update: { role: UserRole.EXAM_CELL, passwordHash },
          create: {
            name: 'Exam Cell Officer',
            email: 'examcell@vignan.edu',
            phone: '9000000002',
            passwordHash,
            role: UserRole.EXAM_CELL,
          },
          include: {
            student: { include: { section: true, department: true } },
            faculty: { include: { department: true } },
          },
        });
      }
    }

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 1,
    });

    // Update lastLoginAt and audit login event
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }).catch(() => null);

    await this.prisma.auditLog.create({
      data: {
        actorUserId: user.id,
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: user.id,
        metaJson: JSON.stringify({ role: user.role, email: user.email }),
      },
    }).catch(() => null);

    // Store refresh token in Redis
    await this.redis.set(
      `refresh:${user.id}`,
      tokens.refreshToken,
      7 * 24 * 60 * 60, // 7 days
    );

    const { passwordHash, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, tokens };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    try {
      const payload = this.jwt.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });

      const storedToken = await this.redis.get(`refresh:${payload.sub}`);
      if (!storedToken || storedToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException('User not found or deactivated');
      }

      if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
        throw new UnauthorizedException('Session has been revoked');
      }

      const tokens = await this.generateTokens({
        sub: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 1,
      });

      // Update refresh token in Redis
      await this.redis.set(
        `refresh:${user.id}`,
        tokens.refreshToken,
        7 * 24 * 60 * 60,
      );

      return tokens;
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string): Promise<void> {
    await this.redis.del(`refresh:${userId}`);
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        student: {
          include: {
            section: true,
            department: true,
            regulation: true,
          },
        },
        faculty: {
          include: { department: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const { passwordHash, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  private async generateTokens(payload: JwtPayload): Promise<TokenPair> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRY', '15m'),
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRY', '7d'),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid)
      throw new UnauthorizedException('Current password is incorrect');

    const newHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    // Invalidate all refresh tokens so user must re-login
    await this.redis.del(`refresh:${userId}`);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return; // Silent return for security

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 15 * 60000); // 15 mins

    await this.prisma.user.update({
      where: { id: user.id },
      data: { resetPasswordToken: otp, resetPasswordExpires: expires },
    });

    const { sendEmail } = await import('../utils/mailer');
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>V-Connect Password Reset</h2>
        <p>You requested a password reset. Here is your 6-digit OTP:</p>
        <h1 style="color: #2563eb; letter-spacing: 5px;">${otp}</h1>
        <p>This code will expire in 15 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
      </div>
    `;
    await sendEmail(email, 'V-Connect Password Reset Code', html);
  }

  async resetPassword(email: string, token: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new ConflictException('Invalid reset token or email');
    if (user.resetPasswordToken !== token) {
      throw new ConflictException('Invalid reset token');
    }
    if (user.resetPasswordExpires && user.resetPasswordExpires < new Date()) {
      throw new ConflictException('Reset token has expired');
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    await this.redis.del(`refresh:${user.id}`);
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async getInvitationDetails(token: string) {
    const inv = await this.prisma.adminInvitation.findUnique({ where: { token } });
    if (!inv) throw new ConflictException('Invalid invitation token');
    if (inv.acceptedAt) throw new ConflictException('Invitation has already been used');
    if (inv.expiresAt < new Date()) throw new ConflictException('Invitation link has expired');
    return {
      email: inv.email,
      name: inv.name,
      role: inv.role,
      responsibilityLabel: inv.responsibilityLabel,
      permissions: inv.permissions,
    };
  }

  async acceptInvitation(token: string, password: string, phone?: string) {
    if (!password || password.length < 8) {
      throw new ConflictException('Password must be at least 8 characters long');
    }
    const inv = await this.prisma.adminInvitation.findUnique({ where: { token } });
    if (!inv) throw new ConflictException('Invalid invitation token');
    if (inv.acceptedAt) throw new ConflictException('Invitation already accepted');
    if (inv.expiresAt < new Date()) throw new ConflictException('Invitation expired');

    const normalizedEmail = inv.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) throw new ConflictException('Email is already registered');

    const passwordHash = await bcrypt.hash(password, 12);
    const createdUser = await this.prisma.user.create({
      data: {
        name: inv.name,
        email: normalizedEmail,
        phone,
        passwordHash,
        role: inv.role,
        permissions: inv.permissions || [],
        responsibilityLabel: inv.responsibilityLabel,
        departmentScope: inv.departmentScope,
        invitedById: inv.invitedById,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        permissions: true,
        responsibilityLabel: true,
      },
    });

    await this.prisma.adminInvitation.update({
      where: { id: inv.id },
      data: { acceptedAt: new Date() },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId: createdUser.id,
        action: 'ADMIN_INVITATION_ACCEPTED',
        entityType: 'USER',
        entityId: createdUser.id,
        metaJson: JSON.stringify({ invitedById: inv.invitedById, permissions: inv.permissions }),
      },
    }).catch(() => null);

    return { message: 'Account activated successfully! You may now sign in.', user: createdUser };
  }
}
