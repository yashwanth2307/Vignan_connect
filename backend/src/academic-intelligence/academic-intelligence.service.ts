import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AcademicIntelligenceService {
  constructor(private prisma: PrismaService) {}

  // ── Executive Risk Summary across Batches ──
  async getRiskSummary(userId?: string, role?: string) {
    let deptFilter: string | undefined;
    if (userId && (role === 'HOD' || role === 'FACULTY')) {
      const fac = await this.prisma.faculty.findUnique({ where: { userId }, select: { departmentId: true } });
      if (fac?.departmentId) deptFilter = fac.departmentId;
    }

    const students = await this.prisma.student.findMany({
      where: deptFilter ? { departmentId: deptFilter } : {},
      include: {
        user: { select: { name: true, email: true } },
        department: true,
        section: true,
        mentor: { include: { user: { select: { id: true, name: true, email: true } } } },
        attendanceRecords: { select: { status: true } },
        marks: { where: { status: 'RELEASED' }, select: { internal: true } },
      },
      take: 200,
    });

    const evaluatedStudents = students.map((s) => {
      const totalSessions = s.attendanceRecords.length;
      const attended = s.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
      const attendancePercent = totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 100;

      const marks = s.marks.map((m) => m.internal || 0);
      const avgInternal = marks.length > 0 ? Math.round(marks.reduce((a, b) => a + b, 0) / marks.length) : 25;

      const riskFactors: string[] = [];
      let riskScore = 0;

      if (attendancePercent < 65) {
        riskFactors.push('Critical Attendance Deficit (<65%)');
        riskScore += 50;
      } else if (attendancePercent < 75) {
        riskFactors.push('Attendance Warning (65%-74%)');
        riskScore += 25;
      }

      if (avgInternal < 14) {
        riskFactors.push('Failing Average Internal Assessment (<14/30)');
        riskScore += 40;
      } else if (avgInternal < 18) {
        riskFactors.push('Marginal Internal Marks (14-17/30)');
        riskScore += 15;
      }

      let riskLevel = 'LOW';
      if (riskScore >= 60) riskLevel = 'CRITICAL';
      else if (riskScore >= 35) riskLevel = 'HIGH';
      else if (riskScore >= 15) riskLevel = 'MEDIUM';

      return {
        id: s.id,
        rollNo: s.rollNo,
        name: s.user.name,
        department: s.department.name,
        section: s.section.name,
        attendancePercent,
        avgInternal,
        riskScore: Math.min(100, riskScore),
        riskLevel,
        riskFactors,
        mentor: s.mentor
          ? {
              id: s.mentor.id,
              userId: s.mentor.userId,
              empId: s.mentor.empId,
              name: s.mentor.user.name,
              email: s.mentor.user.email,
            }
          : null,
      };
    });

    const criticalCount = evaluatedStudents.filter((s) => s.riskLevel === 'CRITICAL').length;
    const highCount = evaluatedStudents.filter((s) => s.riskLevel === 'HIGH').length;
    const mediumCount = evaluatedStudents.filter((s) => s.riskLevel === 'MEDIUM').length;
    const lowCount = evaluatedStudents.filter((s) => s.riskLevel === 'LOW').length;

    return {
      totalAnalyzed: evaluatedStudents.length,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      atRiskPercentage: evaluatedStudents.length > 0 ? Math.round(((criticalCount + highCount) / evaluatedStudents.length) * 100) : 0,
      atRiskStudents: evaluatedStudents.filter((s) => s.riskLevel === 'CRITICAL' || s.riskLevel === 'HIGH').slice(0, 20),
    };
  }

  // ── Student Risk Profile ──
  async getStudentRisk(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { name: true, email: true } },
        department: true,
        section: true,
        attendanceRecords: { select: { status: true } },
        marks: { include: { subject: true } },
        mentorAlerts: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!student) throw new NotFoundException('Student not found');

    const totalSessions = student.attendanceRecords.length;
    const attended = student.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
    const attendancePercent = totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 100;

    const riskFactors: string[] = [];
    let riskScore = 0;

    if (attendancePercent < 75) {
      riskFactors.push(`Attendance at ${attendancePercent}% (below university 75% norm)`);
      riskScore += 35;
    }

    const marks = student.marks;
    const failingSubjects = marks.filter((m) => (m.internal || 0) < 14);
    if (failingSubjects.length > 0) {
      riskFactors.push(`Failing internal marks in ${failingSubjects.length} subject(s)`);
      riskScore += failingSubjects.length * 20;
    }

    let riskLevel = 'LOW';
    if (riskScore >= 60) riskLevel = 'CRITICAL';
    else if (riskScore >= 35) riskLevel = 'HIGH';
    else if (riskScore >= 15) riskLevel = 'MEDIUM';

    return {
      student: {
        id: student.id,
        name: student.user.name,
        rollNo: student.rollNo,
        department: student.department.name,
        section: student.section.name,
      },
      metrics: {
        attendancePercent,
        totalSessions,
        failingSubjectsCount: failingSubjects.length,
        overallRiskScore: Math.min(100, riskScore),
        riskLevel,
        riskFactors,
      },
      alerts: student.mentorAlerts,
    };
  }

  // ── Mentor Assignment Workflow ──
  async getMentorsAndAssignments(userId: string, role: string) {
    let deptFilter: string | undefined;
    if (role === 'HOD' || role === 'FACULTY') {
      const fac = await this.prisma.faculty.findUnique({ where: { userId }, select: { departmentId: true } });
      if (fac?.departmentId) deptFilter = fac.departmentId;
    }

    const [facultyList, sections, students] = await Promise.all([
      this.prisma.faculty.findMany({
        where: deptFilter ? { departmentId: deptFilter } : {},
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          department: { select: { code: true, name: true } },
          _count: { select: { mentees: true } },
        },
        orderBy: { empId: 'asc' },
      }),
      this.prisma.section.findMany({
        where: deptFilter ? { departmentId: deptFilter } : {},
        include: { department: { select: { code: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.student.findMany({
        where: deptFilter ? { departmentId: deptFilter } : {},
        include: {
          user: { select: { name: true, email: true } },
          section: { select: { id: true, name: true } },
          department: { select: { code: true } },
          mentor: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
        orderBy: { rollNo: 'asc' },
        take: 250,
      }),
    ]);

    return {
      mentors: facultyList.map((f) => ({
        id: f.id,
        userId: f.userId,
        empId: f.empId,
        name: f.user.name,
        email: f.user.email,
        role: f.user.role,
        departmentCode: f.department.code,
        menteesCount: f._count.mentees,
      })),
      sections: sections.map((sec) => ({
        id: sec.id,
        name: sec.name,
        departmentCode: sec.department.code,
      })),
      students: students.map((s) => ({
        id: s.id,
        rollNo: s.rollNo,
        name: s.user.name,
        sectionId: s.sectionId,
        sectionName: s.section.name,
        departmentCode: s.department.code,
        mentorId: s.mentorId,
        mentorName: s.mentor?.user?.name || null,
      })),
    };
  }

  async assignMentor(
    _userId: string,
    _role: string,
    data: { facultyId: string; sectionId?: string; studentIds?: string[] },
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { id: data.facultyId },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    if (!faculty) throw new NotFoundException('Faculty mentor not found');

    let updatedCount = 0;
    if (data.sectionId) {
      const res = await this.prisma.student.updateMany({
        where: { sectionId: data.sectionId },
        data: { mentorId: faculty.id },
      });
      updatedCount = res.count;
    } else if (data.studentIds && data.studentIds.length > 0) {
      const res = await this.prisma.student.updateMany({
        where: { id: { in: data.studentIds } },
        data: { mentorId: faculty.id },
      });
      updatedCount = res.count;
    }

    return {
      updatedCount,
      mentor: { id: faculty.id, userId: faculty.userId, name: faculty.user.name, email: faculty.user.email },
      message: `Assigned ${faculty.user.name} as mentor for ${updatedCount} student(s).`,
    };
  }

  // ── Mentor Alert Creation & Resolution ──
  async createMentorAlert(
    studentId: string,
    senderUserId: string,
    alertType: string,
    message: string,
    overrideMentorFacultyId?: string,
  ) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        mentor: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    let targetMentorUserId = student.mentor?.userId || senderUserId;
    let dispatchedTo = student.mentor
      ? {
          name: student.mentor.user.name,
          email: student.mentor.user.email,
          empId: student.mentor.empId,
          wasAssignedMentor: true,
        }
      : {
          name: 'Initiating Faculty / Acting Mentor',
          email: '',
          empId: '',
          wasAssignedMentor: false,
        };

    if (overrideMentorFacultyId) {
      const overrideFac = await this.prisma.faculty.findUnique({
        where: { id: overrideMentorFacultyId },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
      if (overrideFac) {
        targetMentorUserId = overrideFac.userId;
        dispatchedTo = {
          name: overrideFac.user.name,
          email: overrideFac.user.email,
          empId: overrideFac.empId,
          wasAssignedMentor: true,
        };
        if (!student.mentorId) {
          await this.prisma.student.update({
            where: { id: student.id },
            data: { mentorId: overrideFac.id },
          });
        }
      }
    } else if (!student.mentor) {
      const senderUser = await this.prisma.user.findUnique({
        where: { id: senderUserId },
        select: { name: true, email: true },
      });
      if (senderUser) {
        dispatchedTo.name = `${senderUser.name} (Acting Mentor)`;
        dispatchedTo.email = senderUser.email;
      }
    }

    const alertRecord = await this.prisma.mentorAlert.create({
      data: {
        studentId,
        mentorId: targetMentorUserId,
        alertType: alertType || 'COMPREHENSIVE_RISK',
        message: message?.trim() || 'Mentor intervention required.',
        status: 'OPEN',
      },
    });

    return { ...alertRecord, dispatchedTo };
  }

  async getStudentAlerts(userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) return [];
    return this.prisma.mentorAlert.findMany({
      where: { studentId: student.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── AI-Analyzed Mentee Certificates & Projects Report (for Excel Export) ──
  async getMenteeAiReport(userId: string, role: string, facultyId?: string) {
    let targetFacultyId = facultyId;
    let mentorName = 'Department / Institution Cohort';

    if (!targetFacultyId && (role === 'FACULTY' || role === 'HOD')) {
      const fac = await this.prisma.faculty.findUnique({
        where: { userId },
        include: { user: { select: { name: true } } },
      });
      if (fac) {
        targetFacultyId = fac.id;
        mentorName = fac.user.name;
      }
    } else if (targetFacultyId) {
      const fac = await this.prisma.faculty.findUnique({
        where: { id: targetFacultyId },
        include: { user: { select: { name: true } } },
      });
      if (fac) mentorName = fac.user.name;
    }

    const students = await this.prisma.student.findMany({
      where: targetFacultyId ? { mentorId: targetFacultyId } : {},
      include: {
        user: { select: { name: true, email: true } },
        department: { select: { code: true } },
        section: { select: { name: true } },
        skillProfile: true,
        certifications: { orderBy: { createdAt: 'desc' } },
        projects: { orderBy: { createdAt: 'desc' } },
        achievements: { orderBy: { createdAt: 'desc' } },
        attendanceRecords: { select: { status: true } },
        marks: { where: { status: 'RELEASED' }, select: { internal: true } },
      },
      orderBy: { rollNo: 'asc' },
      take: 250,
    });

    const rows = students.map((s) => {
      const totalSess = s.attendanceRecords.length;
      const present = s.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
      const attendancePercent = totalSess > 0 ? Math.round((present / totalSess) * 100) : 100;

      const internalScores = s.marks.map((m) => m.internal || 0);
      const avgInternal =
        internalScores.length > 0
          ? Math.round(internalScores.reduce((a, b) => a + b, 0) / internalScores.length)
          : 25;

      const skills = [
        ...(s.skillProfile?.primarySkills || []),
        ...(s.skillProfile?.secondarySkills || []),
      ];
      const certsList = s.certifications.map((c) => `${c.title} (${c.issuingOrg})`).join('; ');
      const projectsList = s.projects
        .map((p) => `${p.title}${p.technologies?.length ? ` [${p.technologies.join(', ')}]` : ''}`)
        .join('; ');

      // AI Readiness Scoring & Narrative Analysis per student
      let readiness = 20;
      readiness += Math.min(25, s.projects.length * 10);
      readiness += Math.min(20, s.certifications.length * 8);
      readiness += Math.min(15, skills.length * 3);
      readiness += attendancePercent >= 75 ? 10 : 0;
      readiness += avgInternal >= 18 ? 10 : avgInternal >= 14 ? 5 : 0;
      readiness = Math.min(100, readiness);

      const strengths: string[] = [];
      const gaps: string[] = [];

      if (s.projects.length >= 2) strengths.push(`${s.projects.length} real-world projects`);
      else if (s.projects.length === 1) strengths.push('1 project built');
      else gaps.push('needs at least 2 portfolio projects');

      if (s.certifications.length >= 2) strengths.push(`${s.certifications.length} verified certifications`);
      else if (s.certifications.length === 1) strengths.push('1 certification');
      else gaps.push('needs industry certifications (NPTEL/AWS/Coursera)');

      if (attendancePercent < 75) gaps.push(`low attendance (${attendancePercent}%)`);
      if (avgInternal < 14) gaps.push(`weak internals (${avgInternal}/30)`);
      if (skills.length < 3) gaps.push('expand core technical stack');

      const tier = readiness >= 75 ? 'Placement-Ready' : readiness >= 50 ? 'Developing' : 'Needs Mentoring';
      const aiSummary = `[${tier}] ${strengths.length ? `Strengths: ${strengths.join(', ')}.` : 'Early-stage profile.'} ${gaps.length ? `Gaps: ${gaps.join('; ')}.` : 'Strong overall balance.'}`;

      let aiRecommendation = 'Maintain momentum and practice mock interviews in Code Arena.';
      if (attendancePercent < 75 || avgInternal < 14) {
        aiRecommendation = 'Immediate academic counseling: bring attendance >=75% and attend remedial internal prep.';
      } else if (s.projects.length === 0) {
        aiRecommendation = 'Build and deploy 1-2 full-stack or core branch projects with GitHub links.';
      } else if (s.certifications.length === 0) {
        aiRecommendation = 'Complete 1-2 verified certifications (NPTEL, AWS Cloud, or Python/Java) and upload proof.';
      }

      return {
        rollNo: s.rollNo,
        studentName: s.user.name,
        email: s.user.email,
        department: s.department.code,
        section: s.section.name,
        semester: s.currentSemester,
        attendancePercent,
        avgInternal,
        certificatesCount: s.certifications.length,
        certificates: certsList || 'None',
        projectsCount: s.projects.length,
        projects: projectsList || 'None',
        achievementsCount: s.achievements.length,
        skills: skills.join(', ') || 'None',
        aiReadinessScore: readiness,
        aiTier: tier,
        aiSummary,
        aiRecommendation,
      };
    });

    return {
      mentorName,
      totalMentees: rows.length,
      generatedAt: new Date().toISOString(),
      rows,
    };
  }

  async getMyAlerts(userId: string) {
    return this.prisma.mentorAlert.findMany({
      where: { mentorId: userId },
      include: {
        student: {
          include: {
            user: { select: { name: true, phone: true } },
            department: true,
            section: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveAlert(id: string, notes: string) {
    return this.prisma.mentorAlert.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedNotes: notes,
        resolvedAt: new Date(),
      },
    });
  }
}
