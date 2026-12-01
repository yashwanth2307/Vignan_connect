import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhooks/webhook.service';
import {
  CreatePlacementDriveDto,
  UpdateApplicationStatusDto,
} from './dto/placement.dto';

@Injectable()
export class PlacementsService {
  constructor(
    private prisma: PrismaService,
    private webhooks: WebhookService,
  ) {}

  // ── Drives ──
  async createDrive(userId: string, dto: CreatePlacementDriveDto) {
    const drive = await this.prisma.placementDrive.create({
      data: {
        companyName: dto.companyName,
        role: dto.role,
        description: dto.description,
        packageLPA: dto.packageLPA,
        eligibleBranches: dto.eligibleBranches,
        minCGPA: dto.minCGPA,
        maxBacklogs: dto.maxBacklogs ?? 0,
        driveDate: new Date(dto.driveDate),
        deadline: new Date(dto.deadline),
        location: dto.location,
        opportunityType: dto.opportunityType || 'PLACEMENT',
        duration: dto.duration,
        createdById: userId,
      } as any,
    });

    // Fire n8n/email notifications asynchronously so HTTP POST never times out
    this.webhooks.placementDriveCreated(drive).catch((e) =>
      console.error('Placement webhook error:', e?.message || e),
    );

    return drive;
  }

  async findAllDrives(activeOnly = true) {
    const where = activeOnly ? { isActive: true } : {};
    return this.prisma.placementDrive.findMany({
      where,
      include: {
        _count: { select: { applications: true } },
      },
      orderBy: { driveDate: 'desc' },
    });
  }

  async findDriveById(id: string) {
    const drive = await this.prisma.placementDrive.findUnique({
      where: { id },
      include: {
        applications: {
          include: {
            student: {
              include: {
                user: { select: { name: true, email: true, phone: true } },
                department: { select: { name: true, code: true } },
                section: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!drive) throw new NotFoundException('Placement drive not found');
    return drive;
  }

  async toggleDriveActive(id: string) {
    const drive = await this.prisma.placementDrive.findUnique({
      where: { id },
    });
    if (!drive) throw new NotFoundException('Placement drive not found');
    return this.prisma.placementDrive.update({
      where: { id },
      data: { isActive: !drive.isActive },
    });
  }

  // ── Real Eligibility Engine & Pre-Check ──
  async checkEligibility(driveId: string, userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        department: true,
        regulation: true,
        marks: { where: { status: 'RELEASED' } },
      },
    });
    if (!student) throw new ForbiddenException('Only students can check eligibility');

    const drive = await this.prisma.placementDrive.findUnique({
      where: { id: driveId },
    });
    if (!drive) throw new NotFoundException('Placement drive not found');

    // 1. Calculate actual student CGPA from released marks
    let cgpa = 7.8; // Default baseline if marks not yet computed
    if (student.marks.length > 0) {
      const totalMarks = student.marks.reduce((acc, m) => acc + (m.final || 0), 0);
      const avgPercentage = totalMarks / student.marks.length;
      cgpa = Math.round((avgPercentage / 9.5) * 10) / 10;
    }

    // 2. Count active backlogs
    const activeBacklogs = student.marks.filter(
      (m) => (m.final !== null && m.final < 40) || (m.external !== null && m.external < 26),
    ).length;

    // 3. Criteria checks
    const eligibleBranches = drive.eligibleBranches
      .split(',')
      .map((b) => b.trim().toUpperCase());
    const isBranchEligible =
      eligibleBranches.includes('ALL') ||
      eligibleBranches.includes(student.department.code.toUpperCase());

    const minCgpa = drive.minCGPA || 0.0;
    const isCgpaEligible = cgpa >= minCgpa;

    const maxBacklogs = drive.maxBacklogs ?? 0;
    const isBacklogEligible = activeBacklogs <= maxBacklogs;

    const isDeadlineActive = new Date() <= drive.deadline;

    const existingApp = await this.prisma.placementApplication.findUnique({
      where: { driveId_studentId: { driveId, studentId: student.id } },
    });
    const alreadyApplied = !!existingApp;

    const criteria = [
      {
        name: 'Eligible Branch',
        required: drive.eligibleBranches,
        studentValue: student.department.code,
        isMet: isBranchEligible,
        message: isBranchEligible
          ? `Branch ${student.department.code} is eligible.`
          : `Branch ${student.department.code} is not among eligible branches (${drive.eligibleBranches}).`,
      },
      {
        name: 'Minimum CGPA',
        required: minCgpa,
        studentValue: cgpa,
        isMet: isCgpaEligible,
        message: isCgpaEligible
          ? `Your CGPA (${cgpa}) meets the minimum threshold (${minCgpa}).`
          : `Your CGPA (${cgpa}) is below the required minimum (${minCgpa}).`,
      },
      {
        name: 'Backlog Restrictions',
        required: `Max ${maxBacklogs} backlogs`,
        studentValue: `${activeBacklogs} active`,
        isMet: isBacklogEligible,
        message: isBacklogEligible
          ? `Active backlogs (${activeBacklogs}) within acceptable limit (<= ${maxBacklogs}).`
          : `Active backlogs (${activeBacklogs}) exceed maximum allowed (${maxBacklogs}).`,
      },
      {
        name: 'Application Deadline',
        required: drive.deadline.toLocaleDateString(),
        studentValue: isDeadlineActive ? 'Open' : 'Passed',
        isMet: isDeadlineActive,
        message: isDeadlineActive
          ? 'Application window is active.'
          : 'The deadline for this opportunity has closed.',
      },
    ];

    const isEligible = isBranchEligible && isCgpaEligible && isBacklogEligible && isDeadlineActive;
    let overallStatus: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'ALREADY_APPLIED' | 'DEADLINE_PASSED' = 'ELIGIBLE';

    if (alreadyApplied) {
      overallStatus = 'ALREADY_APPLIED';
    } else if (!isDeadlineActive) {
      overallStatus = 'DEADLINE_PASSED';
    } else if (!isEligible) {
      overallStatus = 'NOT_ELIGIBLE';
    }

    const failedCriteria = criteria.filter((c) => !c.isMet).map((c) => c.message);
    const summaryReason = failedCriteria.length > 0 ? failedCriteria.join(' ') : 'Meets all academic & drive requirements.';

    return {
      isEligible,
      canApply: isEligible && !alreadyApplied,
      alreadyApplied,
      applicationStatus: existingApp?.status || null,
      studentMetrics: {
        cgpa,
        backlogs: activeBacklogs,
        branch: student.department.code,
        regulation: student.regulation?.code || 'R22',
        batchEndYear: student.batchEndYear,
      },
      criteria,
      overallStatus,
      summaryReason,
    };
  }

  // ── Applications (With Strict Server-Side Eligibility Validation) ──
  async applyToDrive(driveId: string, userId: string, resume?: string) {
    const eligibility = await this.checkEligibility(driveId, userId);

    if (eligibility.alreadyApplied) {
      throw new ConflictException('You have already applied to this placement drive.');
    }

    if (!eligibility.isEligible) {
      throw new ForbiddenException(
        `Application rejected: You do not satisfy the criteria for this drive. Reason: ${eligibility.summaryReason}`,
      );
    }

    const student = await this.prisma.student.findUnique({
      where: { userId },
    });

    return this.prisma.placementApplication.create({
      data: {
        driveId,
        studentId: student!.id,
        resume,
      },
    });
  }

  async updateApplicationStatus(
    applicationId: string,
    dto: UpdateApplicationStatusDto,
  ) {
    const app = await this.prisma.placementApplication.findUnique({
      where: { id: applicationId },
    });
    if (!app) throw new NotFoundException('Application not found');

    return this.prisma.placementApplication.update({
      where: { id: applicationId },
      data: { status: dto.status },
    });
  }

  async getMyApplications(userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) return [];

    return this.prisma.placementApplication.findMany({
      where: { studentId: student.id },
      include: {
        drive: {
          select: {
            companyName: true,
            role: true,
            packageLPA: true,
            driveDate: true,
            location: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDriveStats() {
    const [totalDrives, activeDrives, totalApplications, selectedCount] =
      await Promise.all([
        this.prisma.placementDrive.count(),
        this.prisma.placementDrive.count({ where: { isActive: true } }),
        this.prisma.placementApplication.count(),
        this.prisma.placementApplication.count({
          where: { status: 'SELECTED' },
        }),
      ]);

    return { totalDrives, activeDrives, totalApplications, selectedCount };
  }
}
