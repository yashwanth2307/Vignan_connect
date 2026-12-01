import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class PrincipalService {
  private readonly logger = new Logger(PrincipalService.name);

  constructor(private prisma: PrismaService) {}

  private async safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (err: any) {
      this.logger.warn(`Principal query fallback: ${err?.message || err}`);
      return fallback;
    }
  }

  async getInstitutionOverview() {
    const [
      departments,
      students,
      facultyList,
      subjectsCount,
      offeringsCount,
      attendanceRecords,
      releasedMarks,
      drives,
      applications,
      feeDues,
      feePayments,
      books,
      borrows,
      admissions,
      achievements,
      experiences,
      approvalsPending,
    ] = await Promise.all([
      this.safe(() => this.prisma.department.findMany({ include: { _count: { select: { students: true, faculty: true, subjects: true } } } }), []),
      this.safe(() => this.prisma.student.findMany({
        include: {
          user: { select: { name: true, email: true, isActive: true } },
          department: true,
          section: true,
        },
      }), []),
      this.safe(() => this.prisma.faculty.findMany({
        include: {
          user: { select: { name: true, email: true, role: true, isActive: true } },
          department: true,
          _count: { select: { courseOfferings: true } },
        },
      }), []),
      this.safe(() => this.prisma.subject.count(), 0),
      this.safe(() => this.prisma.courseOffering.count(), 0),
      this.safe(() => this.prisma.attendanceRecord.findMany({
        select: { studentId: true, status: true },
      }), []),
      this.safe(() => this.prisma.marks.findMany({
        where: { status: 'RELEASED' },
        include: {
          student: { select: { departmentId: true, currentSemester: true } },
          subject: { select: { id: true, code: true, title: true } },
          semester: { select: { number: true } },
        },
      }), []),
      this.safe(() => this.prisma.placementDrive.findMany({ orderBy: { driveDate: 'desc' } }), []),
      this.safe(() => this.prisma.placementApplication.findMany({
        include: { drive: { select: { companyName: true, packageLPA: true } } },
      }), []),
      this.safe(() => this.prisma.feeDues.findMany(), []),
      this.safe(() => this.prisma.feePayment.findMany({ where: { status: 'SUCCESS' } }), []),
      this.safe(() => this.prisma.book.findMany(), []),
      this.safe(() => this.prisma.bookBorrow.findMany({ where: { status: { in: ['BORROWED', 'OVERDUE'] } } }), []),
      this.safe(() => this.prisma.admissionApplication.findMany(), []),
      this.safe(() => this.prisma.studentAchievement.count(), 0),
      this.safe(() => this.prisma.studentExperience.count({ where: { experienceType: 'INTERNSHIP' } }), 0),
      this.safe(() => this.prisma.principalApproval.count({ where: { status: 'PENDING' } }), 0),
    ]);

    // Attendance calculations per student & per department
    const studentAttMap: Record<string, { present: number; total: number }> = {};
    for (const r of attendanceRecords) {
      if (!studentAttMap[r.studentId]) studentAttMap[r.studentId] = { present: 0, total: 0 };
      studentAttMap[r.studentId].total++;
      if (r.status === 'PRESENT' || r.status === 'OD') studentAttMap[r.studentId].present++;
    }

    let totalPresent = 0;
    let totalAttRecords = 0;
    const shortageStudents: any[] = [];

    for (const st of students) {
      const rec = studentAttMap[st.id];
      if (rec && rec.total > 0) {
        totalPresent += rec.present;
        totalAttRecords += rec.total;
        const pct = Math.round((rec.present / rec.total) * 100);
        if (pct < 75) {
          shortageStudents.push({
            id: st.id,
            rollNo: st.rollNo,
            name: st.user?.name,
            department: st.department?.code,
            semester: st.currentSemester,
            attendancePct: pct,
          });
        }
      }
    }
    const overallAttendancePct = totalAttRecords > 0 ? Math.round((totalPresent / totalAttRecords) * 100) : 100;

    // Academic performance & subject failure analysis
    const subjectStatsMap: Record<string, { code: string; title: string; total: number; failed: number; sum: number }> = {};
    const semesterStatsMap: Record<number, { semester: number; total: number; passed: number; sum: number }> = {};

    for (const m of releasedMarks) {
      const score = m.final ?? ((m.internal || 0) + (m.external || 0));
      const failed = score < 40 || (m.external !== null && m.external < 26);

      if (!subjectStatsMap[m.subject.id]) {
        subjectStatsMap[m.subject.id] = { code: m.subject.code, title: m.subject.title, total: 0, failed: 0, sum: 0 };
      }
      subjectStatsMap[m.subject.id].total++;
      subjectStatsMap[m.subject.id].sum += score;
      if (failed) subjectStatsMap[m.subject.id].failed++;

      const semNum = m.semester?.number || m.student?.currentSemester || 1;
      if (!semesterStatsMap[semNum]) {
        semesterStatsMap[semNum] = { semester: semNum, total: 0, passed: 0, sum: 0 };
      }
      semesterStatsMap[semNum].total++;
      semesterStatsMap[semNum].sum += score;
      if (!failed) semesterStatsMap[semNum].passed++;
    }

    const subjectFailureAnalysis = Object.values(subjectStatsMap)
      .map((s) => ({
        ...s,
        avgScore: s.total > 0 ? Math.round(s.sum / s.total) : 0,
        failureRate: s.total > 0 ? Math.round((s.failed / s.total) * 100) : 0,
      }))
      .sort((a, b) => b.failureRate - a.failureRate)
      .slice(0, 10);

    const semesterComparison = Object.values(semesterStatsMap)
      .map((s) => ({
        semester: `Sem ${s.semester}`,
        averageScore: s.total > 0 ? Math.round(s.sum / s.total) : 0,
        passRate: s.total > 0 ? Math.round((s.passed / s.total) * 100) : 0,
        recordsCount: s.total,
      }))
      .sort((a, b) => parseInt(a.semester.slice(4)) - parseInt(b.semester.slice(4)));

    // Department breakdown
    const departmentBreakdown = departments.map((dept) => {
      const deptStudents = students.filter((s) => s.departmentId === dept.id);
      let dPresent = 0;
      let dTotal = 0;
      for (const st of deptStudents) {
        const r = studentAttMap[st.id];
        if (r) {
          dPresent += r.present;
          dTotal += r.total;
        }
      }
      const deptMarks = releasedMarks.filter((m) => m.student?.departmentId === dept.id);
      const deptAvg = deptMarks.length > 0
        ? Math.round(deptMarks.reduce((a, m) => a + (m.final ?? ((m.internal || 0) + (m.external || 0))), 0) / deptMarks.length)
        : null;
      const deptPassed = deptMarks.filter((m) => (m.final ?? ((m.internal || 0) + (m.external || 0))) >= 40).length;
      const hod = facultyList.find((f) => f.departmentId === dept.id && f.user?.role === 'HOD');

      return {
        id: dept.id,
        code: dept.code,
        name: dept.name,
        studentCount: dept._count.students,
        facultyCount: dept._count.faculty,
        subjectsCount: dept._count.subjects,
        hodName: hod?.user?.name || 'Not Assigned',
        attendancePct: dTotal > 0 ? Math.round((dPresent / dTotal) * 100) : 100,
        avgScore: deptAvg,
        passRate: deptMarks.length > 0 ? Math.round((deptPassed / deptMarks.length) * 100) : null,
      };
    });

    // Placements stats (verified from PlacementApplication)
    const selectedApps = applications.filter((a) => a.status === 'SELECTED');
    const uniquePlacedStudentIds = new Set(selectedApps.map((a) => a.studentId));
    const eligibleStudentsCount = students.filter((s) => s.currentYear >= 3).length;
    const placedPackages = selectedApps.map((a) => a.drive?.packageLPA || 0).filter((p) => p > 0).sort((a, b) => a - b);
    const highestPackageLPA = placedPackages.length > 0 ? Math.max(...placedPackages) : 0;
    const averagePackageLPA = placedPackages.length > 0
      ? Number((placedPackages.reduce((a, b) => a + b, 0) / placedPackages.length).toFixed(2))
      : 0;
    const medianPackageLPA = placedPackages.length > 0
      ? placedPackages[Math.floor(placedPackages.length / 2)]
      : 0;

    const companyRecruitmentMap: Record<string, { company: string; applicants: number; selected: number; packageLPA: number }> = {};
    for (const d of drives) {
      const dApps = applications.filter((a) => a.driveId === d.id);
      companyRecruitmentMap[d.companyName] = {
        company: d.companyName,
        applicants: dApps.length,
        selected: dApps.filter((a) => a.status === 'SELECTED').length,
        packageLPA: d.packageLPA,
      };
    }

    // Finance stats
    const totalFeeCollected = feePayments.reduce((acc, p) => acc + p.amountPaid, 0);
    const totalFeeOutstanding = feeDues.reduce((acc, d) => acc + d.balanceDue, 0);

    // Library stats
    const totalBooks = books.reduce((acc, b) => acc + b.totalCopies, 0);
    const availableBooks = books.reduce((acc, b) => acc + b.availableCopies, 0);
    const overdueBooks = borrows.filter((b) => b.dueDate && new Date(b.dueDate) < new Date()).length;

    // Admissions stats
    const admissionsStats = {
      total: admissions.length,
      submitted: admissions.filter((a) => a.status === 'SUBMITTED').length,
      approved: admissions.filter((a) => a.status === 'APPROVED').length,
      onboarded: admissions.filter((a) => a.status === 'ONBOARDED').length,
      rejected: admissions.filter((a) => a.status === 'REJECTED').length,
    };

    const academicAtRiskCount = shortageStudents.length;

    return {
      institution: {
        totalStudents: students.length,
        totalFaculty: facultyList.length,
        totalDepartments: departments.length,
        totalSubjects: subjectsCount,
        totalActiveCourses: offeringsCount,
        overallAttendancePct,
        academicAtRiskCount,
        institutionalAchievements: achievements,
        internshipsCount: experiences,
        approvalsPending,
      },
      departments: departmentBreakdown,
      academicMonitoring: {
        semesterComparison,
        subjectFailureAnalysis,
        shortageStudents: shortageStudents.slice(0, 25),
        facultySummary: facultyList.slice(0, 30).map((f) => ({
          id: f.id,
          name: f.user?.name,
          email: f.user?.email,
          role: f.user?.role,
          department: f.department?.code,
          empId: f.empId,
          assignedCourses: f._count.courseOfferings,
          isActive: f.user?.isActive,
        })),
      },
      placementMonitoring: {
        activeDrivesCount: drives.filter((d) => d.isActive).length,
        totalDrives: drives.length,
        totalApplications: applications.length,
        placedStudentsCount: uniquePlacedStudentIds.size,
        eligibleStudentsCount,
        seekingPlacementCount: Math.max(0, eligibleStudentsCount - uniquePlacedStudentIds.size),
        placementPercentage: eligibleStudentsCount > 0 ? Math.round((uniquePlacedStudentIds.size / eligibleStudentsCount) * 100) : 0,
        highestPackageLPA,
        averagePackageLPA,
        medianPackageLPA,
        companyRecruitment: Object.values(companyRecruitmentMap),
      },
      administration: {
        feeCollected: totalFeeCollected,
        feeOutstanding: totalFeeOutstanding,
        totalBooks,
        availableBooks,
        issuedBooks: borrows.length,
        overdueBooks,
        admissions: admissionsStats,
      },
    };
  }

  // ── Principal Approval Workflows ──
  async getApprovals(status?: string, category?: string) {
    const where: any = {};
    if (status && status !== 'ALL') where.status = status;
    if (category && category !== 'ALL') where.category = category;
    return this.prisma.principalApproval.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async createApprovalRequest(
    userId: string,
    userRole: string,
    data: {
      title: string;
      category?: string;
      description: string;
      payloadJson?: string;
      departmentId?: string;
    },
  ) {
    if (!data.title?.trim() || !data.description?.trim()) {
      throw new BadRequestException('Title and description are required');
    }
    const requester = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, role: true },
    });

    const created = await this.prisma.principalApproval.create({
      data: {
        title: data.title.trim(),
        category: data.category || 'ADMINISTRATIVE_REQUEST',
        description: data.description.trim(),
        payloadJson: data.payloadJson || '{}',
        requestedById: userId,
        requestedByName: requester?.name || 'Campus Officer',
        requestedByRole: userRole,
        departmentId: data.departmentId || null,
        status: 'PENDING',
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: 'SUBMIT_PRINCIPAL_APPROVAL',
        entityType: 'PRINCIPAL_APPROVAL',
        entityId: created.id,
        metaJson: JSON.stringify({ title: created.title, category: created.category }),
      },
    }).catch(() => null);

    return created;
  }

  async decideApproval(
    principalUserId: string,
    id: string,
    data: { decision: 'APPROVED' | 'REJECTED' | 'RETURNED'; comments?: string },
  ) {
    const valid = ['APPROVED', 'REJECTED', 'RETURNED'];
    if (!valid.includes(data.decision)) {
      throw new BadRequestException('Decision must be APPROVED, REJECTED, or RETURNED');
    }

    const existing = await this.prisma.principalApproval.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Approval request not found');

    const updated = await this.prisma.principalApproval.update({
      where: { id },
      data: {
        status: data.decision,
        principalComments: data.comments || null,
        reviewedById: principalUserId,
        reviewedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorUserId: principalUserId,
        action: `PRINCIPAL_${data.decision}`,
        entityType: 'PRINCIPAL_APPROVAL',
        entityId: id,
        metaJson: JSON.stringify({
          title: existing.title,
          previousStatus: existing.status,
          newStatus: data.decision,
          comments: data.comments || '',
        }),
      },
    }).catch(() => null);

    return updated;
  }

  async getAuditLogs(limit = 60) {
    return this.prisma.auditLog.findMany({
      include: {
        actorUser: {
          select: { id: true, name: true, email: true, role: true, responsibilityLabel: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
