import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { RedisService } from '../redis/redis.service';
import { WebhookService } from '../webhooks/webhook.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateFacultyDto } from './dto/create-faculty.dto';
import { ADMIN_PERMISSION_CATALOG } from '../auth/decorators/permissions.decorator';
import { UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private authService: AuthService,
    private redis: RedisService,
    private webhooks: WebhookService,
  ) {}

  async createStudent(dto: CreateStudentDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already registered');

    const existingRoll = await this.prisma.student.findUnique({
      where: { rollNo: dto.rollNo },
    });
    if (existingRoll) throw new ConflictException('Roll number already exists');

    // Default password: student@{rollNo}
    const password = dto.password || `student@${dto.rollNo}`;
    const passwordHash = await this.authService.hashPassword(password);

    // Auto-resolve regulation from batchStartYear if not provided
    let regulationId = dto.regulationId;
    if (!regulationId && dto.batchStartYear) {
      const batchMap = await this.prisma.regulationBatchMap.findUnique({
        where: { batchStartYear: dto.batchStartYear },
      });
      if (batchMap) {
        regulationId = batchMap.regulationId;
      } else {
        const fallbackReg = await this.prisma.regulation.findFirst({
          where: { code: dto.batchStartYear >= 2022 ? 'R22' : 'R20' },
        });
        if (fallbackReg) regulationId = fallbackReg.id;
      }
    }
    if (!regulationId) {
      const defaultReg = await this.prisma.regulation.findFirst();
      if (defaultReg) regulationId = defaultReg.id;
    }

    const result = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        phone: dto.phone || dto.studentPhone,
        passwordHash,
        role: UserRole.STUDENT,
        student: {
          create: {
            rollNo: dto.rollNo,
            sectionId: dto.sectionId,
            departmentId: dto.departmentId,
            regulationId: regulationId!,
            batchStartYear: dto.batchStartYear,
            batchEndYear: dto.batchEndYear,
            currentYear: dto.currentYear || 1,
            currentSemester: dto.currentSemester || 1,
            // Personal
            studentPhone: dto.studentPhone || dto.phone,
            dob: dto.dob ? new Date(dto.dob) : undefined,
            gender: dto.gender,
            bloodGroup: dto.bloodGroup,
            aadharNumber: dto.aadharNumber,
            admissionType: dto.admissionType || 'REGULAR',
            admissionQuota: (dto as any).admissionQuota === 'MANAGEMENT' ? 'MANAGEMENT' : 'CONVENER',
            usesBus: Boolean((dto as any).usesBus),
            busFee: Number((dto as any).busFee) || 0,
            category: dto.category,
            religion: dto.religion,
            nationality: dto.nationality || 'Indian',
            // Father
            fatherName: dto.fatherName,
            fatherPhone: dto.fatherPhone,
            fatherOccupation: dto.fatherOccupation,
            fatherEmail: dto.fatherEmail,
            // Mother
            motherName: dto.motherName,
            motherPhone: dto.motherPhone,
            motherOccupation: dto.motherOccupation,
            motherEmail: dto.motherEmail,
            // Guardian
            guardianName: dto.guardianName,
            guardianPhone: dto.guardianPhone,
            guardianRelation: dto.guardianRelation,
            // Address
            presentAddress: dto.presentAddress,
            permanentAddress: dto.permanentAddress,
            city: dto.city,
            state: dto.state,
            pincode: dto.pincode,
          },
        },
      },
      include: { student: { include: { section: true, department: true } } },
    });

    // Fire webhook non-blocking
    this.webhooks.studentCreated(result, password).catch(() => {});

    return result;
  }

  async createFaculty(dto: CreateFacultyDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already registered');

    const existingEmp = await this.prisma.faculty.findUnique({
      where: { empId: dto.empId },
    });
    if (existingEmp) throw new ConflictException('Employee ID already exists');

    // Default password: faculty@{empId}
    const password = dto.password || `faculty@${dto.empId}`;
    const passwordHash = await this.authService.hashPassword(password);

    const result = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        role: dto.role || UserRole.FACULTY,
        faculty: {
          create: {
            empId: dto.empId,
            departmentId: dto.departmentId,
            dateOfJoin: new Date(dto.dateOfJoin),
          },
        },
      },
      include: { faculty: { include: { department: true } } },
    });

    // Fire webhook non-blocking
    this.webhooks.facultyCreated(result, password).catch(() => {});

    return result;
  }

  // ── Bulk Upload Faculty from Excel Data ──
  async bulkCreateFaculty(
    faculties: Array<{
      name: string;
      email: string;
      phone?: string;
      empId: string;
      departmentId: string;
      dateOfJoin: string;
      role?: UserRole;
    }>,
  ) {
    const results: any[] = [];
    const errors: any[] = [];

    for (const faculty of faculties) {
      try {
        const existing = await this.prisma.user.findUnique({
          where: { email: faculty.email },
        });
        if (existing) {
          errors.push({ empId: faculty.empId, error: 'Email already exists' });
          continue;
        }

        const existingEmp = await this.prisma.faculty.findUnique({
          where: { empId: faculty.empId },
        });
        if (existingEmp) {
          errors.push({
            empId: faculty.empId,
            error: 'Employee ID already exists',
          });
          continue;
        }

        // Default password: faculty@{empId}
        const password = `faculty@${faculty.empId}`;
        const passwordHash = await this.authService.hashPassword(password);

        const result = await this.prisma.user.create({
          data: {
            name: faculty.name,
            email: faculty.email,
            phone: faculty.phone,
            passwordHash,
            role: faculty.role || UserRole.FACULTY,
            faculty: {
              create: {
                empId: faculty.empId,
                departmentId: faculty.departmentId,
                dateOfJoin: new Date(faculty.dateOfJoin),
              },
            },
          },
          include: { faculty: { include: { department: true } } },
        });

        // Fire n8n webhook for bulk too (non-blocking)
        this.webhooks.facultyCreated(result, password).catch(() => {});

        results.push({
          empId: faculty.empId,
          name: faculty.name,
          status: 'created',
        });
      } catch (err: any) {
        errors.push({ empId: faculty.empId, error: err.message });
      }
    }

    return {
      totalProcessed: faculties.length,
      created: results.length,
      failed: errors.length,
      results,
      errors,
    };
  }

  // ── Bulk Upload Students from Excel Data (Academic + Fee + Quota + Bus Details) ──
  async bulkCreateStudents(
    students: Array<{
      name: string;
      email: string;
      phone?: string;
      studentPhone?: string;
      parentName?: string;
      parentPhone?: string;
      fatherName?: string;
      motherName?: string;
      gender?: string;
      dob?: string;
      bloodGroup?: string;
      aadharNumber?: string;
      admissionType?: string;
      admissionQuota?: string;
      govtReimbursementStatus?: string;
      govtReimbursementAmount?: number;
      usesBus?: boolean | string;
      busRouteId?: string;
      busRouteNumber?: string;
      busStopId?: string;
      busStopName?: string;
      busFee?: number;
      currentYear?: number;
      currentSemester?: number;
      rollNo: string;
      sectionId: string;
      departmentId: string;
      regulationId: string;
      batchStartYear: number;
      batchEndYear: number;
      password?: string;
    }>,
  ) {
    const results: any[] = [];
    const errors: any[] = [];

    const busRoutes = await (this.prisma as any).busRoute
      .findMany({ include: { stops: true } })
      .catch(() => []);

    for (const student of students) {
      try {
        const cleanEmail = String(student.email || '').trim().toLowerCase();
        const cleanRollNo = String(student.rollNo || '').trim().toUpperCase();
        if (!student.name || !cleanEmail || !cleanRollNo) {
          errors.push({ rollNo: cleanRollNo || 'ROW', error: 'Missing required name, email, or rollNo' });
          continue;
        }

        const existing = await this.prisma.user.findUnique({
          where: { email: cleanEmail },
        });
        if (existing) {
          errors.push({ rollNo: cleanRollNo, error: 'Email already exists' });
          continue;
        }

        const existingRoll = await this.prisma.student.findUnique({
          where: { rollNo: cleanRollNo },
        });
        if (existingRoll) {
          errors.push({ rollNo: cleanRollNo, error: 'Roll number already exists' });
          continue;
        }

        // Normalize quota: CONVENER vs MANAGEMENT (Donation/NRI/Management)
        const rawQuota = String(student.admissionQuota || 'CONVENER').trim().toUpperCase();
        const admissionQuota =
          rawQuota.includes('DONAT') ||
          rawQuota.includes('MGMT') ||
          rawQuota.includes('MANAGE') ||
          rawQuota.includes('NRI')
            ? 'MANAGEMENT'
            : 'CONVENER';

        // Parse bus transport preference and optionally resolve BusRoute & BusStop
        const rawBus = String(student.usesBus ?? '').trim().toLowerCase();
        const usesBus =
          student.usesBus === true ||
          ['true', 'yes', 'y', '1', 'bus', 'college bus'].includes(rawBus) ||
          Boolean(student.busRouteId || student.busRouteNumber || Number(student.busFee) > 0);

        let resolvedRouteId: string | null = student.busRouteId || null;
        let resolvedStopId: string | null = student.busStopId || null;
        let resolvedBusFee = Number(student.busFee) || 0;

        if (usesBus && busRoutes.length > 0) {
          let route = busRoutes.find((r: any) => r.id === resolvedRouteId);
          if (!route && student.busRouteNumber) {
            const rKey = String(student.busRouteNumber).trim().toLowerCase();
            route = busRoutes.find(
              (r: any) =>
                r.routeNumber?.toLowerCase() === rKey ||
                r.routeName?.toLowerCase().includes(rKey),
            );
          }
          if (route) {
            resolvedRouteId = route.id;
            const stops = route.stops || [];
            let stop = stops.find((st: any) => st.id === resolvedStopId);
            if (!stop && student.busStopName) {
              const sKey = String(student.busStopName).trim().toLowerCase();
              stop = stops.find((st: any) => st.stopName?.toLowerCase().includes(sKey));
            }
            if (stop) {
              resolvedStopId = stop.id;
              if (!resolvedBusFee && stop.pickupFee > 0) resolvedBusFee = Number(stop.pickupFee);
            }
          }
        }
        if (usesBus && resolvedBusFee <= 0) resolvedBusFee = 18000;
        if (!usesBus) {
          resolvedRouteId = null;
          resolvedStopId = null;
          resolvedBusFee = 0;
        }

        const currSem = Math.min(8, Math.max(1, Number(student.currentSemester) || 1));
        const currYear = Math.min(
          4,
          Math.max(1, Number(student.currentYear) || Math.ceil(currSem / 2)),
        );
        const govtStatus =
          student.govtReimbursementStatus ||
          (admissionQuota === 'CONVENER' ? 'PENDING' : 'NA');
        const govtAmount =
          student.govtReimbursementAmount !== undefined
            ? Number(student.govtReimbursementAmount) || 0
            : admissionQuota === 'CONVENER'
              ? 35000
              : 0;

        const password = student.password?.trim() || `student@${cleanRollNo}`;
        const passwordHash = await this.authService.hashPassword(password);

        const result = await this.prisma.user.create({
          data: {
            name: student.name.trim(),
            email: cleanEmail,
            phone: student.phone ? String(student.phone).trim() : undefined,
            passwordHash,
            role: UserRole.STUDENT,
            student: {
              create: {
                rollNo: cleanRollNo,
                sectionId: student.sectionId,
                departmentId: student.departmentId,
                regulationId: student.regulationId,
                batchStartYear: Number(student.batchStartYear) || 2024,
                batchEndYear: Number(student.batchEndYear) || 2028,
                currentYear: currYear,
                currentSemester: currSem,
                gender: student.gender || undefined,
                dob: student.dob ? new Date(student.dob) : undefined,
                bloodGroup: student.bloodGroup || undefined,
                aadharNumber: student.aadharNumber || undefined,
                admissionType: student.admissionType || 'REGULAR',
                admissionQuota,
                govtReimbursementStatus: govtStatus,
                govtReimbursementAmount: govtAmount,
                usesBus,
                busRouteId: resolvedRouteId,
                busStopId: resolvedStopId,
                busFee: resolvedBusFee,
                studentPhone: student.studentPhone || student.phone || undefined,
                parentName: student.parentName || student.fatherName || undefined,
                parentPhone: student.parentPhone || undefined,
                fatherName: student.fatherName || undefined,
                motherName: student.motherName || undefined,
              } as any,
            },
          },
          include: {
            student: { include: { section: true, department: true } },
          },
        });

        // Auto-initialize FeeDues ledger so Fee Admin immediately sees year/quota/bus dues
        if (result.student?.id) {
          const yearBaseFees: Record<number, number> = { 1: 95000, 2: 85000, 3: 85000, 4: 80000 };
          const tuitionFee = yearBaseFees[currYear] || 85000;
          const totalFee = tuitionFee + resolvedBusFee;
          try {
            await (this.prisma as any).feeDues.upsert({
              where: {
                studentId_academicYear: {
                  studentId: result.student.id,
                  academicYear: '2026-2027',
                },
              },
              update: {
                yearLevel: currYear,
                tuitionFee,
                busFee: resolvedBusFee,
                totalFee,
                balanceDue: totalFee,
                govtDues: govtAmount,
                govtStatus,
                busPassStatus: usesBus ? 'PENDING_PAYMENT' : 'INACTIVE',
              },
              create: {
                studentId: result.student.id,
                academicYear: '2026-2027',
                yearLevel: currYear,
                tuitionFee,
                busFee: resolvedBusFee,
                totalFee,
                amountPaid: 0,
                balanceDue: totalFee,
                govtDues: govtAmount,
                govtStatus,
                busPassStatus: usesBus ? 'PENDING_PAYMENT' : 'INACTIVE',
              },
            });
          } catch { /* non-fatal fee sync */ }
        }

        // Fire n8n webhook for bulk too (non-blocking)
        this.webhooks.studentCreated(result, password).catch(() => {});

        results.push({
          rollNo: cleanRollNo,
          name: student.name,
          admissionQuota,
          usesBus,
          busFee: resolvedBusFee,
          year: currYear,
          semester: currSem,
          status: 'created',
        });
      } catch (err: any) {
        errors.push({ rollNo: student.rollNo, error: err.message });
      }
    }

    return {
      totalProcessed: students.length,
      created: results.length,
      failed: errors.length,
      results,
      errors,
    };
  }

  // ── Create Staff (Exam Cell / TPO / Fee Admin / Library Admin) ──
  async createStaff(dto: {
    name: string;
    email: string;
    phone?: string;
    role: 'EXAM_CELL' | 'TPO' | 'FEE_ADMIN' | 'LIBRARY_ADMIN';
    password?: string;
  }) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) throw new ConflictException('Email already registered');

    const allowedRoles: string[] = ['EXAM_CELL', 'TPO', 'FEE_ADMIN', 'LIBRARY_ADMIN'];
    if (!allowedRoles.includes(dto.role)) {
      throw new BadRequestException('Role must be EXAM_CELL, TPO, FEE_ADMIN, or LIBRARY_ADMIN');
    }

    const password = dto.password || `staff@${normalizedEmail.split('@')[0]}`;
    const passwordHash = await this.authService.hashPassword(password);

    const result = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: normalizedEmail,
        phone: dto.phone,
        passwordHash,
        role: dto.role as UserRole,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    // Send welcome email to TPO/Exam Cell staff (non-blocking)
    this.webhooks.facultyCreated(
      { name: result.name, email: result.email, faculty: { empId: result.role, department: { name: 'Administration' } } },
      password,
    ).catch(() => {});

    return result;
  }

  async findAll(role?: UserRole) {
    const where = role ? { role } : {};
    return this.prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        permissions: true,
        responsibilityLabel: true,
        departmentScope: true,
        lastLoginAt: true,
        createdAt: true,
        student: { include: { section: true, department: true } },
        faculty: { include: { department: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Validate Bulk Student Import Before Saving ──
  async validateBulkStudents(
    students: Array<{
      name?: string;
      email?: string;
      rollNo?: string;
      sectionId?: string;
      departmentId?: string;
      batchStartYear?: number;
      batchEndYear?: number;
    }>,
  ) {
    if (!Array.isArray(students) || students.length === 0) {
      throw new BadRequestException('No student rows provided');
    }

    const existingUsers = await this.prisma.user.findMany({
      select: { email: true },
    });
    const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));

    const existingStudents = await this.prisma.student.findMany({
      select: { rollNo: true },
    });
    const existingRolls = new Set(existingStudents.map((s) => s.rollNo.toUpperCase()));

    const seenBatchEmails = new Set<string>();
    const seenBatchRolls = new Set<string>();

    const validRows: any[] = [];
    const errors: Array<{ row: number; rollNo?: string; email?: string; reason: string }> = [];

    students.forEach((row, idx) => {
      const rowNum = idx + 1;
      const email = (row.email || '').trim().toLowerCase();
      const rollNo = (row.rollNo || '').trim().toUpperCase();
      const name = (row.name || '').trim();

      if (!name || !email || !rollNo) {
        errors.push({ row: rowNum, rollNo, email, reason: 'Missing required name, email, or rollNo' });
        return;
      }
      if (existingEmails.has(email) || seenBatchEmails.has(email)) {
        errors.push({ row: rowNum, rollNo, email, reason: `Duplicate email: ${email}` });
        return;
      }
      if (existingRolls.has(rollNo) || seenBatchRolls.has(rollNo)) {
        errors.push({ row: rowNum, rollNo, email, reason: `Duplicate roll number: ${rollNo}` });
        return;
      }

      seenBatchEmails.add(email);
      seenBatchRolls.add(rollNo);
      validRows.push({ ...row, email, rollNo, name });
    });

    return {
      totalRows: students.length,
      validCount: validRows.length,
      errorCount: errors.length,
      errors,
      preview: validRows.slice(0, 25),
    };
  }

  // ── Multi-Admin Management & Granular PBAC ──
  async getAdminAccounts() {
    const admins = await this.prisma.user.findMany({
      where: { role: { in: [UserRole.ADMIN, UserRole.PRINCIPAL] } },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        permissions: true,
        responsibilityLabel: true,
        departmentScope: true,
        tokenVersion: true,
        lastLoginAt: true,
        invitedById: true,
        createdAt: true,
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });

    const invitations = await this.prisma.adminInvitation.findMany({
      where: { acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    return {
      admins,
      invitations,
      permissionCatalog: ADMIN_PERMISSION_CATALOG,
    };
  }

  async createAdminAccount(
    actorUserId: string,
    dto: {
      name: string;
      email: string;
      phone?: string;
      password: string;
      responsibilityLabel?: string;
      permissions: string[];
      departmentScope?: string;
    },
  ) {
    if (!dto.name?.trim() || !dto.email?.trim() || !dto.password || dto.password.length < 8) {
      throw new BadRequestException('Name, email, and a unique password (min 8 chars) are required');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) throw new ConflictException('Email is already registered');

    const passwordHash = await this.authService.hashPassword(dto.password);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: normalizedEmail,
        phone: dto.phone?.trim() || undefined,
        passwordHash,
        role: UserRole.ADMIN,
        permissions: Array.isArray(dto.permissions) ? dto.permissions : [],
        responsibilityLabel: dto.responsibilityLabel?.trim() || 'Department & Operations Admin',
        departmentScope: dto.departmentScope || null,
        invitedById: actorUserId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        permissions: true,
        responsibilityLabel: true,
        departmentScope: true,
        createdAt: true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        action: 'CREATE_ADMIN_ACCOUNT',
        entityType: 'USER',
        entityId: created.id,
        metaJson: JSON.stringify({
          email: created.email,
          responsibilityLabel: created.responsibilityLabel,
          permissions: created.permissions,
        }),
      },
    }).catch(() => null);

    return created;
  }

  async inviteAdminAccount(
    actorUserId: string,
    dto: {
      name: string;
      email: string;
      responsibilityLabel?: string;
      permissions: string[];
      departmentScope?: string;
    },
  ) {
    if (!dto.name?.trim() || !dto.email?.trim()) {
      throw new BadRequestException('Name and email are required for invitation');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) throw new ConflictException('An account with this email already exists');

    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.adminInvitation.create({
      data: {
        email: normalizedEmail,
        name: dto.name.trim(),
        role: UserRole.ADMIN,
        responsibilityLabel: dto.responsibilityLabel?.trim() || 'Operations Administrator',
        permissions: Array.isArray(dto.permissions) ? dto.permissions : [],
        departmentScope: dto.departmentScope || null,
        token,
        expiresAt,
        invitedById: actorUserId,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        action: 'INVITE_ADMIN_ACCOUNT',
        entityType: 'ADMIN_INVITATION',
        entityId: invitation.id,
        metaJson: JSON.stringify({ email: normalizedEmail, permissions: invitation.permissions }),
      },
    }).catch(() => null);

    const inviteUrl = `${process.env.FRONTEND_URL || 'https://vignan-connect.vercel.app'}/login/accept-invite?token=${token}`;
    try {
      const { sendEmail } = await import('../utils/mailer');
      await sendEmail(
        normalizedEmail,
        'V-Connect 2.0 Administrative Account Invitation',
        `<div style="font-family:Arial,sans-serif;padding:20px;">
          <h2>Welcome to V-Connect 2.0 Administration</h2>
          <p>Hello ${invitation.name}, you have been invited as <strong>${invitation.responsibilityLabel}</strong>.</p>
          <p>Use the secure link below to set your personal password and activate your account (expires in 7 days):</p>
          <p><a href="${inviteUrl}" style="background:#2563eb;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Activate Admin Account</a></p>
        </div>`,
      );
    } catch {}

    return { invitation, inviteUrl };
  }

  async updateAdminPermissions(
    actorUserId: string,
    targetId: string,
    dto: {
      permissions?: string[];
      responsibilityLabel?: string;
      departmentScope?: string | null;
      isActive?: boolean;
    },
  ) {
    const target = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw new NotFoundException('Admin account not found');
    if (target.role === UserRole.PRINCIPAL) {
      throw new ForbiddenException('Principal permissions cannot be downgraded here');
    }

    const updated = await this.prisma.user.update({
      where: { id: targetId },
      data: {
        ...(dto.permissions !== undefined ? { permissions: dto.permissions } : {}),
        ...(dto.responsibilityLabel !== undefined ? { responsibilityLabel: dto.responsibilityLabel } : {}),
        ...(dto.departmentScope !== undefined ? { departmentScope: dto.departmentScope || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isActive === false ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        permissions: true,
        responsibilityLabel: true,
        departmentScope: true,
        tokenVersion: true,
      },
    });

    if (dto.isActive === false) {
      await this.redis.del(`refresh:${targetId}`).catch(() => null);
    }

    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        action: 'UPDATE_ADMIN_PERMISSIONS',
        entityType: 'USER',
        entityId: targetId,
        metaJson: JSON.stringify({
          previousPermissions: target.permissions,
          newPermissions: updated.permissions,
          isActive: updated.isActive,
        }),
      },
    }).catch(() => null);

    return updated;
  }

  async revokeAdminSessions(actorUserId: string, targetId: string) {
    const target = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!target) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: targetId },
      data: { tokenVersion: { increment: 1 } },
      select: { id: true, email: true, tokenVersion: true },
    });

    await this.redis.del(`refresh:${targetId}`).catch(() => null);

    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        action: 'REVOKE_USER_SESSIONS',
        entityType: 'USER',
        entityId: targetId,
        metaJson: JSON.stringify({ email: target.email, tokenVersion: updated.tokenVersion }),
      },
    }).catch(() => null);

    return { success: true, message: `All active sessions revoked for ${target.email}` };
  }

  async reassignAdminResponsibilities(
    actorUserId: string,
    fromId: string,
    toId: string,
    deactivateOutgoing = true,
  ) {
    if (fromId === toId) throw new BadRequestException('Source and target admin cannot be the same');

    const [fromAdmin, toAdmin] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: fromId } }),
      this.prisma.user.findUnique({ where: { id: toId } }),
    ]);
    if (!fromAdmin || !toAdmin) throw new NotFoundException('Admin account not found');
    if (fromAdmin.role === UserRole.PRINCIPAL) {
      throw new ForbiddenException('Cannot reassign Principal account via admin transfer');
    }

    const mergedPermissions = Array.from(
      new Set([...(toAdmin.permissions || []), ...(fromAdmin.permissions || [])]),
    );

    await this.prisma.user.update({
      where: { id: toId },
      data: {
        permissions: mergedPermissions,
        responsibilityLabel: toAdmin.responsibilityLabel
          ? `${toAdmin.responsibilityLabel} + ${fromAdmin.responsibilityLabel || 'Transferred Scope'}`
          : fromAdmin.responsibilityLabel,
      },
    });

    if (deactivateOutgoing) {
      await this.prisma.user.update({
        where: { id: fromId },
        data: { isActive: false, permissions: [], tokenVersion: { increment: 1 } },
      });
      await this.redis.del(`refresh:${fromId}`).catch(() => null);
    }

    await this.prisma.auditLog.create({
      data: {
        actorUserId,
        action: 'REASSIGN_ADMIN_RESPONSIBILITIES',
        entityType: 'USER',
        entityId: toId,
        metaJson: JSON.stringify({
          fromId,
          fromEmail: fromAdmin.email,
          toId,
          toEmail: toAdmin.email,
          transferredPermissions: fromAdmin.permissions,
          deactivatedOutgoing: deactivateOutgoing,
        }),
      },
    }).catch(() => null);

    return {
      success: true,
      message: `Transferred responsibilities from ${fromAdmin.name} to ${toAdmin.name}.`,
    };
  }

  async getUserActivityHistory(userId: string) {
    const [auditLogs, aiLogs, user] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { actorUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      this.prisma.aiAuditLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, role: true, lastLoginAt: true, isActive: true, permissions: true, responsibilityLabel: true },
      }),
    ]);

    return { user, auditLogs, aiLogs };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        student: {
          include: { section: true, department: true, regulation: true },
        },
        faculty: { include: { department: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async toggleActive(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const nextActive = !user.isActive;
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        isActive: nextActive,
        ...(!nextActive ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    if (!nextActive) {
      await this.redis.del(`refresh:${id}`).catch(() => null);
    }
    return updated;
  }

  async updateUser(id: string, dto: any) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    
    // Simple top-level update: name, email, phone
    const userUpdate: any = {};
    if (dto.name) userUpdate.name = dto.name;
    if (dto.email) userUpdate.email = dto.email;
    if (dto.phone) userUpdate.phone = dto.phone;

    if (Object.keys(userUpdate).length > 0) {
      await this.prisma.user.update({
        where: { id },
        data: userUpdate,
      });
    }

    if (user.role === 'STUDENT' && dto.rollNo) {
        const student = await this.prisma.student.findUnique({ where: { userId: id } });
        if (student) {
            await this.prisma.student.update({
                where: { id: student.id },
                data: { rollNo: dto.rollNo }
            });
        }
    } else if (user.role === 'FACULTY' && dto.empId) {
        const faculty = await this.prisma.faculty.findUnique({ where: { userId: id } });
        if (faculty) {
            await this.prisma.faculty.update({
                where: { id: faculty.id },
                data: { empId: dto.empId }
            });
        }
    }

    return { message: 'User updated successfully' };
  }

  async getStudentsBySection(sectionId: string) {
    return this.prisma.student.findMany({
      where: { sectionId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isActive: true,
          },
        },
      },
      orderBy: { rollNo: 'asc' },
    });
  }

  async updateStudentPhoto(userId: string, photoUrl: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');
    return this.prisma.student.update({
      where: { id: student.id },
      data: { photoUrl },
    });
  }

  async getStudentProfile(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        section: true,
        department: true,
        regulation: true,
      },
    });
    if (!student) throw new NotFoundException('Student profile not found');

    const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch {
        return fallback;
      }
    };

    const [skillProfile, projects, certifications, experiences, achievements, resumes, codeStreaks] =
      await Promise.all([
        safe(() => this.prisma.studentSkillProfile.findUnique({ where: { studentId: student.id } }), null),
        safe(() => this.prisma.studentProject.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' } }), []),
        safe(() => this.prisma.studentCertification.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' } }), []),
        safe(() => this.prisma.studentExperience.findMany({ where: { studentId: student.id }, orderBy: { startDate: 'desc' } }), []),
        safe(() => this.prisma.studentAchievement.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' } }), []),
        safe(() => this.prisma.studentResume.findMany({ where: { studentId: student.id }, orderBy: { uploadedAt: 'desc' } }), []),
        safe(() => this.prisma.codeStreak.findUnique({ where: { studentId: student.id } }), null),
      ]);

    return {
      ...student,
      skillProfile,
      projects,
      certifications,
      experiences,
      achievements,
      resumes,
      codeStreaks,
    };
  }

  // ── Student Professional Portfolio CRUD ──
  async updateSkillProfile(userId: string, data: {
    primarySkills?: string[];
    secondarySkills?: string[];
    bio?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    portfolioUrl?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentSkillProfile.upsert({
      where: { studentId: student.id },
      update: {
        primarySkills: data.primarySkills,
        secondarySkills: data.secondarySkills,
        bio: data.bio,
        githubUrl: data.githubUrl,
        linkedinUrl: data.linkedinUrl,
        portfolioUrl: data.portfolioUrl,
      },
      create: {
        studentId: student.id,
        primarySkills: data.primarySkills || [],
        secondarySkills: data.secondarySkills || [],
        bio: data.bio,
        githubUrl: data.githubUrl,
        linkedinUrl: data.linkedinUrl,
        portfolioUrl: data.portfolioUrl,
      },
    });
  }

  async addProject(userId: string, data: {
    title: string;
    description: string;
    problemStatement?: string;
    technologies: string[];
    githubUrl?: string;
    liveUrl?: string;
    projectCategory?: string;
    isTeamProject?: boolean;
    teamRole?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentProject.create({
      data: {
        studentId: student.id,
        title: data.title,
        description: data.description,
        problemStatement: data.problemStatement,
        technologies: data.technologies || [],
        githubUrl: data.githubUrl,
        liveUrl: data.liveUrl,
        projectCategory: data.projectCategory || 'ACADEMIC',
        isTeamProject: data.isTeamProject || false,
        teamRole: data.teamRole,
      },
    });
  }

  async deleteProject(userId: string, projectId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentProject.deleteMany({
      where: { id: projectId, studentId: student.id },
    });
  }

  async addCertification(userId: string, data: {
    title: string;
    issuingOrg: string;
    issueDate?: string;
    credentialId?: string;
    credentialUrl?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentCertification.create({
      data: {
        studentId: student.id,
        title: data.title,
        issuingOrg: data.issuingOrg,
        issueDate: data.issueDate ? new Date(data.issueDate) : undefined,
        credentialId: data.credentialId,
        credentialUrl: data.credentialUrl,
      },
    });
  }

  async deleteCertification(userId: string, certId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentCertification.deleteMany({
      where: { id: certId, studentId: student.id },
    });
  }

  async addExperience(userId: string, data: {
    companyOrOrg: string;
    roleTitle: string;
    experienceType?: string;
    startDate: string;
    endDate?: string;
    isCurrent?: boolean;
    description?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentExperience.create({
      data: {
        studentId: student.id,
        companyOrOrg: data.companyOrOrg,
        roleTitle: data.roleTitle,
        experienceType: data.experienceType || 'INTERNSHIP',
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        isCurrent: data.isCurrent || false,
        description: data.description,
      },
    });
  }

  async deleteExperience(userId: string, expId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentExperience.deleteMany({
      where: { id: expId, studentId: student.id },
    });
  }

  async addAchievement(userId: string, data: {
    title: string;
    category: string;
    eventName?: string;
    positionOrRank?: string;
    dateAchieved?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentAchievement.create({
      data: {
        studentId: student.id,
        title: data.title,
        category: data.category || 'HACKATHON',
        eventName: data.eventName,
        positionOrRank: data.positionOrRank,
        dateAchieved: data.dateAchieved ? new Date(data.dateAchieved) : undefined,
      },
    });
  }

  async deleteAchievement(userId: string, achId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentAchievement.deleteMany({
      where: { id: achId, studentId: student.id },
    });
  }

  async deleteUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { student: true, faculty: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'ADMIN')
      throw new BadRequestException('Cannot delete admin users');

    // Delete related records first (cascade)
    if (user.student) {
      const sId = user.student.id;
      // Delete student's attendance, marks, submissions, etc.
      try {
        await this.prisma.attendanceRecord.deleteMany({
          where: { studentId: sId },
        });
      } catch {}
      try {
        await this.prisma.marks.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.hallTicket.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.codeSubmission.deleteMany({
          where: { studentId: sId },
        });
      } catch {}
      try {
        await this.prisma.codeStreak.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.contestParticipation.deleteMany({
          where: { studentId: sId },
        });
      } catch {}
      try {
        await this.prisma.codeNote.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.clubMember.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.semesterPromotionRecord.deleteMany({
          where: { studentId: sId },
        });
      } catch {}
      try {
        await this.prisma.placementApplication.deleteMany({
          where: { studentId: sId },
        });
      } catch {}
      try {
        await this.prisma.groupMember.deleteMany({ where: { studentId: sId } });
      } catch {}
      try {
        await this.prisma.groupSubmission.deleteMany({
          where: { studentId: sId },
        });
      } catch {}

      await this.prisma.student.delete({ where: { id: sId } });
    }
    if (user.faculty) {
      await this.prisma.faculty.delete({ where: { id: user.faculty.id } });
    }

    // Delete any service requests
    try {
      await this.prisma.serviceRequest.deleteMany({
        where: { fromUserId: id },
      });
    } catch {}
    try {
      await this.prisma.serviceRequest.deleteMany({ where: { toUserId: id } });
    } catch {}
    try {
      await this.prisma.groupMessage.deleteMany({ where: { senderId: id } });
    } catch {}

    // Delete the user
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully', id };
  }
}
