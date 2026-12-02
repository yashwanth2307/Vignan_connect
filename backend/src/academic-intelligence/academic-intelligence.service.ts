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
