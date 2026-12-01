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

  // ── 4. Faculty Student Talent Discovery Engine ──
  async searchStudentTalent(
    facultyUserId: string,
    filters: {
      departmentId?: string;
      regulationId?: string;
      sectionId?: string;
      semester?: number;
      skill?: string;
      search?: string;
    },
    requesterRole?: string,
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId: facultyUserId },
      include: { department: true },
    });

    const where: any = {};

    // Strictly scope FACULTY and HOD searches to their assigned department
    const isInstitutionWide = requesterRole === 'ADMIN' || requesterRole === 'PRINCIPAL' || requesterRole === 'TPO';
    if (!isInstitutionWide && faculty) {
      where.departmentId = faculty.departmentId;
    } else if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    } else if (faculty) {
      where.departmentId = faculty.departmentId;
    }

    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.regulationId) where.regulationId = filters.regulationId;
    if (filters.semester) where.currentSemester = Number(filters.semester);

    const students = await this.prisma.student.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        department: true,
        section: true,
        regulation: true,
        skillProfile: true,
        projects: { orderBy: { createdAt: 'desc' } },
        certifications: { orderBy: { createdAt: 'desc' } },
        achievements: { orderBy: { createdAt: 'desc' } },
        experiences: { orderBy: { startDate: 'desc' } },
        talentShortlists: faculty ? { where: { facultyId: faculty.id } } : false,
      },
      take: 100,
    });

    let results = students.map((s) => {
      const allSkills = [
        ...(s.skillProfile?.primarySkills || []),
        ...(s.skillProfile?.secondarySkills || []),
      ];

      return {
        id: s.id,
        name: s.user.name,
        email: s.user.email,
        phone: s.user.phone,
        rollNo: s.rollNo,
        department: s.department.code,
        section: s.section.name,
        semester: s.currentSemester,
        year: s.currentYear,
        regulation: s.regulation?.code || 'R22',
        headline: s.skillProfile?.bio || `${s.department.code} Student Developer`,
        skills: allSkills,
        projectsCount: s.projects.length,
        projects: s.projects.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          technologies: p.technologies,
          githubUrl: p.githubUrl,
          liveUrl: p.liveUrl,
          category: p.projectCategory,
        })),
        certificationsCount: s.certifications.length,
        certifications: s.certifications.map((c) => ({
          id: c.id,
          title: c.title,
          issuingOrg: c.issuingOrg,
          credentialId: c.credentialId,
        })),
        achievementsCount: s.achievements.length,
        achievements: s.achievements.map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          eventName: a.eventName,
          positionOrRank: a.positionOrRank,
        })),
        githubUrl: s.skillProfile?.githubUrl,
        linkedinUrl: s.skillProfile?.linkedinUrl,
        portfolioUrl: s.skillProfile?.portfolioUrl,
        photoUrl: s.photoUrl,
        experiences: (s.experiences || []).map((e: any) => ({
          id: e.id,
          company: e.company,
          role: e.role,
          type: e.type,
          startDate: e.startDate,
          endDate: e.endDate,
          isCurrent: e.isCurrent,
          description: e.description,
        })),
        isShortlisted: (s as any).talentShortlists?.length > 0,
      };
    });

    // Client-side filtering by skill or search keyword
    if (filters.skill) {
      const sk = filters.skill.toLowerCase();
      results = results.filter((s) =>
        s.skills.some((skill) => skill.toLowerCase().includes(sk)),
      );
    }

    if (filters.search) {
      const term = filters.search.toLowerCase();
      results = results.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          s.rollNo.toLowerCase().includes(term) ||
          s.skills.some((skill) => skill.toLowerCase().includes(term)) ||
          s.projects.some((p) => p.title.toLowerCase().includes(term) || p.technologies.some((t) => t.toLowerCase().includes(term))),
      );
    }

    return results;
  }

  async shortlistStudent(
    facultyUserId: string,
    data: { studentId: string; purpose: string; notes?: string },
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId: facultyUserId },
    });
    if (!faculty) throw new NotFoundException('Faculty not found');

    const shortlist = await this.prisma.talentShortlist.upsert({
      where: {
        facultyId_studentId_purpose: {
          facultyId: faculty.id,
          studentId: data.studentId,
          purpose: data.purpose,
        },
      },
      create: {
        facultyId: faculty.id,
        studentId: data.studentId,
        purpose: data.purpose,
        notes: data.notes,
        notified: true,
      },
      update: {
        notes: data.notes,
        notified: true,
      },
      include: { student: { include: { user: true } } },
    });

    return {
      success: true,
      message: `Successfully shortlisted ${shortlist.student.user.name} for ${data.purpose}`,
      shortlist,
    };
  }

  async getShortlists(facultyUserId: string) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId: facultyUserId },
    });
    if (!faculty) return [];

    return this.prisma.talentShortlist.findMany({
      where: { facultyId: faculty.id },
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
            section: true,
            skillProfile: true,
            projects: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removeShortlist(facultyUserId: string, id: string) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId: facultyUserId },
    });
    if (!faculty) throw new NotFoundException('Faculty not found');

    return this.prisma.talentShortlist.deleteMany({
      where: { id, facultyId: faculty.id },
    });
  }
}
