import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AcademicIntelligenceService {
  constructor(private prisma: PrismaService) {}

  // ── Executive Risk Summary across Batches ──
  async getRiskSummary() {
    const students = await this.prisma.student.findMany({
      include: {
        user: { select: { name: true, email: true } },
        department: true,
        section: true,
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

  // ── Mentor Alert Creation & Resolution ──
  async createMentorAlert(studentId: string, mentorId: string, alertType: string, message: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, userId: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const alertRecord = await this.prisma.mentorAlert.create({
      data: {
        studentId,
        mentorId,
        alertType: alertType || 'COMPREHENSIVE_RISK',
        message: message?.trim() || 'Mentor intervention required.',
        status: 'OPEN',
      },
    });

    return alertRecord;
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
