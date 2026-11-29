import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FacultyMgmtService {
  constructor(private prisma: PrismaService) {}

  // ── Workload Calculation ──
  async getWorkload(userId: string) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
      include: {
        department: true,
        courseOfferings: {
          include: {
            subject: true,
            section: true,
            timetableSlots: true,
          },
        },
      },
    });

    if (!faculty) throw new NotFoundException('Faculty profile not found');

    let theoryHours = 0;
    let labHours = 0;

    for (const co of faculty.courseOfferings) {
      const slotsCount = co.timetableSlots.length || co.subject.weeklyHours || 3;
      if (co.subject.isLab) {
        labHours += slotsCount;
      } else {
        theoryHours += slotsCount;
      }
    }

    const mentoringCount = 15; // default student mentorship cohort
    const totalHours = theoryHours + labHours;

    return {
      faculty: {
        id: faculty.id,
        empId: faculty.empId,
        department: faculty.department.name,
      },
      workload: {
        academicYear: '2026-2027',
        theoryHours,
        labHours,
        mentoringCount,
        totalHours,
        maxPermissibleHours: 20,
        workloadPercentage: Math.min(100, Math.round((totalHours / 16) * 100)),
      },
      courseOfferings: faculty.courseOfferings.map((co) => ({
        id: co.id,
        subjectCode: co.subject.code,
        subjectTitle: co.subject.title,
        isLab: co.subject.isLab,
        sectionName: co.section.name,
        weeklyHours: co.timetableSlots.length || co.subject.weeklyHours,
      })),
    };
  }

  // ── Leave Management ──
  async applyLeave(userId: string, data: {
    leaveType: string;
    startDate: Date;
    endDate: Date;
    numberOfDays: number;
    reason: string;
  }) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty profile not found');

    return this.prisma.facultyLeave.create({
      data: {
        facultyId: faculty.id,
        leaveType: data.leaveType || 'CASUAL',
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        numberOfDays: data.numberOfDays,
        reason: data.reason,
        status: 'PENDING',
      },
    });
  }

  async getLeaves(userId: string, role: string) {
    if (role === 'FACULTY') {
      const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
      if (!faculty) throw new NotFoundException('Faculty not found');
      return this.prisma.facultyLeave.findMany({
        where: { facultyId: faculty.id },
        orderBy: { appliedAt: 'desc' },
      });
    }

    // HOD or ADMIN view
    return this.prisma.facultyLeave.findMany({
      include: {
        faculty: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
    });
  }

  async reviewLeave(leaveId: string, reviewerId: string, status: string) {
    return this.prisma.facultyLeave.update({
      where: { id: leaveId },
      data: {
        status,
        approvedById: reviewerId,
        decidedAt: new Date(),
      },
    });
  }

  // ── Performance Appraisal ──
  async submitAppraisal(userId: string, data: {
    academicYear: string;
    teachingScore: number;
    researchScore: number;
    studentFeedbackScore: number;
    institutionalScore: number;
    hodRemarks?: string;
  }) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty not found');

    const overallScore = Math.round(
      (data.teachingScore * 0.4 +
        data.researchScore * 0.3 +
        data.studentFeedbackScore * 0.2 +
        data.institutionalScore * 0.1) *
        10,
    ) / 10;

    return this.prisma.facultyAppraisal.upsert({
      where: {
        facultyId_academicYear: {
          facultyId: faculty.id,
          academicYear: data.academicYear,
        },
      },
      create: {
        facultyId: faculty.id,
        academicYear: data.academicYear,
        teachingScore: data.teachingScore,
        researchScore: data.researchScore,
        studentFeedbackScore: data.studentFeedbackScore,
        institutionalScore: data.institutionalScore,
        overallScore,
        hodRemarks: data.hodRemarks,
      },
      update: {
        teachingScore: data.teachingScore,
        researchScore: data.researchScore,
        studentFeedbackScore: data.studentFeedbackScore,
        institutionalScore: data.institutionalScore,
        overallScore,
        hodRemarks: data.hodRemarks,
      },
    });
  }
}
