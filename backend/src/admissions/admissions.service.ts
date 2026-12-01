import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AdmissionsService {
  constructor(private prisma: PrismaService) {}

  // ── Submit Application ──
  async apply(data: {
    candidateName: string;
    email: string;
    phone: string;
    programApplied?: string;
    departmentCode: string;
    category?: string;
    tenthPercentage?: number;
    twelfthPercentage?: number;
    entranceRank?: number;
    entranceExamName?: string;
    address?: string;
    documents?: Array<{ docType: string; documentUrl: string }>;
  }) {
    const appNumber = `VITS-ADM-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    return this.prisma.admissionApplication.create({
      data: {
        applicationNumber: appNumber,
        candidateName: data.candidateName,
        email: data.email,
        phone: data.phone,
        programApplied: data.programApplied || 'B.Tech',
        departmentCode: data.departmentCode,
        category: data.category || 'OC',
        tenthPercentage: data.tenthPercentage,
        twelfthPercentage: data.twelfthPercentage,
        entranceRank: data.entranceRank,
        entranceExamName: data.entranceExamName,
        address: data.address,
        status: 'SUBMITTED',
        documents: data.documents
          ? {
              create: data.documents.map((d) => ({
                docType: d.docType,
                documentUrl: d.documentUrl,
                verificationStatus: 'PENDING',
              })),
            }
          : undefined,
      },
      include: { documents: true },
    });
  }

  // ── List Applications ──
  async getApplications(filter?: { status?: string; departmentCode?: string }) {
    const where: any = {};
    if (filter?.status) where.status = filter.status;
    if (filter?.departmentCode) where.departmentCode = filter.departmentCode;

    return this.prisma.admissionApplication.findMany({
      where,
      include: { documents: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Review Application ──
  async reviewApplication(id: string, reviewerId: string, data: { status: string; remarks?: string }) {
    const app = await this.prisma.admissionApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');

    return this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: data.status,
        remarks: data.remarks,
        reviewedById: reviewerId,
      },
      include: { documents: true },
    });
  }

  // ── Onboard Approved Applicant into Student Account ──
  async onboardApplicant(id: string) {
    const app = await this.prisma.admissionApplication.findUnique({ where: { id } });
    if (!app) throw new NotFoundException('Application not found');
    if (app.status !== 'APPROVED') {
      throw new BadRequestException('Only approved applications can be onboarded');
    }

    const dept = await this.prisma.department.findFirst({
      where: { code: app.departmentCode },
      include: { sections: true },
    });

    if (!dept) throw new NotFoundException(`Department with code ${app.departmentCode} not found`);

    const section = dept.sections[0];
    if (!section) throw new BadRequestException(`No active sections found for department ${dept.name}`);

    const regulation = await this.prisma.regulation.findFirst();
    if (!regulation) throw new BadRequestException('No active academic regulations found');

    const normalizedEmail = app.email.trim().toLowerCase();
    const existingEmail = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingEmail) {
      throw new BadRequestException(`Cannot onboard: a user account already exists for email ${normalizedEmail}`);
    }

    // Generate Roll Number without collision: e.g. 26VITS05101
    let rollNo = `26VITS${dept.code.slice(0, 2)}${Math.floor(100 + Math.random() * 900)}`;
    while (await this.prisma.student.findUnique({ where: { rollNo } })) {
      rollNo = `26VITS${dept.code.slice(0, 2)}${Math.floor(100 + Math.random() * 900)}`;
    }
    const defaultPassword = `student@${rollNo}`;
    const passwordHash = await bcrypt.hash(defaultPassword, 12);

    // Create User & Student Profile
    const newUser = await this.prisma.user.create({
      data: {
        name: app.candidateName,
        email: normalizedEmail,
        phone: app.phone,
        passwordHash,
        role: 'STUDENT',
        student: {
          create: {
            rollNo,
            sectionId: section.id,
            departmentId: dept.id,
            regulationId: regulation.id,
            batchStartYear: 2026,
            batchEndYear: 2030,
            currentYear: 1,
            currentSemester: 1,
            admissionType: 'REGULAR',
            category: app.category,
            presentAddress: app.address,
          },
        },
      },
      include: { student: true },
    });

    await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: 'ONBOARDED',
        studentId: newUser.student?.id,
      },
    });

    return {
      message: 'Student onboarded successfully',
      rollNo,
      email: app.email,
      studentId: newUser.student?.id,
    };
  }
}
