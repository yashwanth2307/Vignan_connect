import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhooks/webhook.service';

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private webhooks: WebhookService,
  ) {}

  // ── Get students by section + semester + department filters ──
  async getStudentsByFilters(
    sectionId?: string,
    semesterId?: string,
    departmentId?: string,
  ) {
    const where: any = {};
    if (sectionId) where.sectionId = sectionId;
    if (departmentId) where.departmentId = departmentId;
    if (semesterId) where.currentSemester = parseInt(semesterId);

    const students = await this.prisma.student.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        section: { select: { id: true, name: true } },
        department: { select: { id: true, name: true, code: true } },
        attendanceRecords: {
          include: {
            attendanceSession: true,
          },
        },
      },
      orderBy: { rollNo: 'asc' },
    });

    // Pre-fetch total CLOSED sessions per section to use as denominator.
    // This ensures students with no record for a session are still counted
    // (they are absent), matching the student portal's calculation.
    const sectionIds = [...new Set(students.map((s) => s.sectionId))];
    const closedSessionCounts = new Map<string, number>();

    for (const secId of sectionIds) {
      const count = await this.prisma.attendanceSession.count({
        where: {
          courseOffering: { sectionId: secId },
          status: 'CLOSED',
        },
      });
      closedSessionCounts.set(secId, count);
    }

    // Calculate attendance percentage for each student
    return students.map((student) => {
      // Only count records from CLOSED sessions
      const closedRecords = student.attendanceRecords.filter(
        (r) => r.attendanceSession.status === 'CLOSED',
      );
      const totalSessions = closedSessionCounts.get(student.sectionId) || 0;
      const presentCount = closedRecords.filter((r) => r.status === 'PRESENT').length;

      const attendancePercentage =
        totalSessions > 0 ? Math.round((presentCount / totalSessions) * 100) : 0;

      // Remove the raw records from the payload so we don't send mega-data,
      // but append our calculated values.
      const { attendanceRecords, ...rest } = student;
      return {
        ...rest,
        attendanceStats: {
          totalSessions,
          presentCount,
          attendancePercentage,
        },
      };
    });
  }

  // ── Faculty: Start Attendance Session (Manual, no QR) ──
  async startSession(
    courseOfferingId: string,
    hourIndex: number,
    userId: string,
  ) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new ForbiddenException('Not a faculty member');

    const co = await this.prisma.courseOffering.findFirst({
      where: { id: courseOfferingId, facultyId: faculty.id },
    });
    if (!co)
      throw new ForbiddenException(
        'You are not assigned to this course offering',
      );

    // Handle any existing active session cleanly so faculty can take attendance anytime
    const existingActive = await this.prisma.attendanceSession.findFirst({
      where: { courseOfferingId, status: 'ACTIVE' },
      include: { _count: { select: { records: true } } },
    });
    if (existingActive) {
      if (existingActive._count.records === 0) {
        // Attendance was never submitted — discard the abandoned empty session
        await this.prisma.attendanceSession.delete({
          where: { id: existingActive.id },
        });
      } else {
        // Earlier session had records marked — auto-close it before opening a new one
        await this.prisma.attendanceSession.update({
          where: { id: existingActive.id },
          data: { status: 'CLOSED' },
        });
      }
    }

    const now = new Date();

    const session = await this.prisma.attendanceSession.create({
      data: {
        courseOfferingId,
        date: new Date(now.toISOString().split('T')[0]),
        hourIndex,
        status: 'ACTIVE',
      },
      include: {
        courseOffering: {
          include: {
            subject: true,
            section: { include: { department: true } },
          },
        },
      },
    });

    // Pre-fetch student names for this section
    const students = await this.prisma.student.findMany({
      where: { sectionId: session.courseOffering.sectionId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { rollNo: 'asc' },
    });

    return { session, students };
  }

  // ── Faculty: Mark Attendance for Students (Manual Bulk) ──
  async markAttendance(
    sessionId: string,
    records: {
      studentId: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'OD' | 'ML';
      remarks?: string;
    }[],
    userId: string,
  ) {
    const userRoleInfo = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!userRoleInfo) throw new ForbiddenException('User not found');
    const isAdmin = userRoleInfo.role === 'ADMIN';

    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: { courseOffering: true },
    });
    if (!session) throw new NotFoundException('Session not found');

    if (!isAdmin) {
        const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
        if (!faculty) throw new ForbiddenException('Not a faculty member');
        if (session.courseOffering.facultyId !== faculty.id) {
            throw new ForbiddenException('Not your session');
        }
    }

    if (session.isLocked && !isAdmin) {
      throw new BadRequestException('Session is locked and cannot be modified');
    }

    // Get all students of the section to validate
    const sectionStudents = await this.prisma.student.findMany({
      where: { sectionId: session.courseOffering.sectionId },
      select: { id: true },
    });
    const sectionStudentIds = new Set(sectionStudents.map((s) => s.id));

    for (const record of records) {
      if (!sectionStudentIds.has(record.studentId)) {
        throw new BadRequestException(
          `Student ${record.studentId} is not in this section`,
        );
      }
    }

    // Delete existing records for this session and create new ones
    await this.prisma.attendanceRecord.deleteMany({
      where: { attendanceSessionId: sessionId },
    });

    // Map status
    const validStatuses = ['PRESENT', 'ABSENT', 'LATE', 'OD', 'ML'];

    await this.prisma.attendanceRecord.createMany({
      data: records.map((r) => ({
        attendanceSessionId: sessionId,
        studentId: r.studentId,
        status: validStatuses.includes(r.status) ? (r.status as any) : 'ABSENT',
        remarks: r.remarks,
      })),
    });

    // Fire-and-forget absent notifications
    this.notifyAbsentStudents(sessionId, records, session)
      .catch(e => console.error('Absent notification error:', e));

    return this.getSessionRecords(sessionId);
  }

  // ── Notify students marked ABSENT ──
  private async notifyAbsentStudents(
    sessionId: string,
    records: Array<{ studentId: string; status: string }>,
    session: any,
  ) {
    const absentIds = records
      .filter(r => r.status === 'ABSENT')
      .map(r => r.studentId);
    if (absentIds.length === 0) return;

    // Get subject name
    const co = await this.prisma.courseOffering.findUnique({
      where: { id: session.courseOfferingId },
      include: { subject: true },
    });
    const subjectName = co?.subject?.title || 'Unknown Subject';
    const dateStr = new Date().toLocaleDateString('en-IN', {
      day: 'numeric', month: 'long', year: 'numeric',
    });

    const students = await this.prisma.student.findMany({
      where: { id: { in: absentIds } },
      include: { user: { select: { name: true, email: true } } },
    });

    for (const s of students) {
      this.webhooks.studentAbsent({
        studentName: s.user.name,
        studentEmail: s.user.email,
        rollNo: s.rollNo,
        subject: subjectName,
        date: dateStr,
        hourIndex: session.hourIndex || 0,
      }).catch(() => {});
    }
  }

  // ── Stop Session — and trigger low attendance alerts ──
  async stopSession(sessionId: string, userId: string) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new ForbiddenException('Not a faculty member');

    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: {
        courseOffering: {
          include: { subject: true },
        },
      },
    });
    if (!session) throw new NotFoundException('Session not found');

    if (session.courseOffering.facultyId !== faculty.id) {
      throw new ForbiddenException('You do not own this session');
    }

    const closed = await this.prisma.attendanceSession.update({
      where: { id: sessionId },
      data: { status: 'CLOSED', isLocked: true },
    });

    // ── Trigger low attendance alerts (fire-and-forget) ──
    this.checkAndAlertLowAttendance(
      session.courseOffering.sectionId,
      session.courseOfferingId,
      session.courseOffering.subject?.title || 'Unknown Subject',
    ).catch((err) => console.error('Low attendance check error:', err));

    return closed;
  }

  async updateSessionSummary(
    sessionId: string,
    data: {
      topicCovered?: string;
      summarizerStudentRollNo?: string;
      summarizerStudentName?: string;
    },
    userId: string,
  ) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: { courseOffering: true },
    });
    if (!session) throw new NotFoundException('Session not found');

    const updated = await this.prisma.attendanceSession.update({
      where: { id: sessionId },
      data: {
        topicCovered: data.topicCovered,
        summarizerStudentRollNo: data.summarizerStudentRollNo,
        summarizerStudentName: data.summarizerStudentName,
      },
    });

    if (data.topicCovered && session.courseOffering) {
      await this.prisma.topicsTaught.create({
        data: {
          courseOfferingId: session.courseOfferingId,
          date: session.date,
          hourIndex: session.hourIndex,
          description: data.topicCovered,
          facultyId: session.courseOffering.facultyId,
        },
      });
    }

    return updated;
  }

  // ── Check all students in a section for low attendance ──
  private async checkAndAlertLowAttendance(
    sectionId: string,
    courseOfferingId: string,
    subjectName: string,
  ) {
    // Get all sessions for this course offering
    const allSessions = await this.prisma.attendanceSession.findMany({
      where: { courseOfferingId, status: 'CLOSED' },
      select: { id: true },
    });
    const totalSessions = allSessions.length;
    if (totalSessions < 5) return; // Only alert after enough data

    const sessionIds = allSessions.map((s) => s.id);

    // Get all students in the section
    const students = await this.prisma.student.findMany({
      where: { sectionId },
      include: {
        user: { select: { name: true, email: true } },
        attendanceRecords: {
          where: {
            attendanceSessionId: { in: sessionIds },
            status: 'PRESENT',
          },
          select: { id: true },
        },
      },
    });

    for (const student of students) {
      const attended = student.attendanceRecords.length;
      const percentage = Math.round((attended / totalSessions) * 100);

      if (percentage < 75) {
        this.webhooks.lowAttendanceAlert(
          {
            name: student.user.name,
            email: student.user.email,
            rollNo: student.rollNo,
          },
          subjectName,
          percentage,
        ).catch(() => {});
      }
    }
  }

  // ── Get Session Records ──
  async getSessionRecords(sessionId: string) {
    return this.prisma.attendanceRecord.findMany({
      where: { attendanceSessionId: sessionId },
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            section: { select: { name: true } },
            department: { select: { code: true } },
          },
        },
      },
      orderBy: { markedAt: 'asc' },
    });
  }

  // ── Get Student Attendance Summary ──
  async getStudentAttendance(userId: string, courseOfferingId?: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: { regulation: true },
    });
    if (!student) throw new ForbiddenException('Not a student');

    const where: any = { studentId: student.id };
    if (courseOfferingId) {
      where.attendanceSession = { courseOfferingId };
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      include: {
        attendanceSession: {
          include: { courseOffering: { include: { subject: true } } },
        },
      },
      orderBy: { markedAt: 'desc' },
    });

    // Calculate percentages per subject
    if (!courseOfferingId) {
      // Filter course offerings by the student's current semester so that
      // promoted students only see their new semester's subjects.
      const courseOfferings = await this.prisma.courseOffering.findMany({
        where: {
          sectionId: student.sectionId,
          subject: {
            semesterNumber: student.currentSemester,
          },
        },
        include: {
          subject: true,
          attendanceSessions: {
            where: { status: 'CLOSED' }, // Only count closed sessions
          },
        },
      });

      const summary = courseOfferings.map((co) => {
        // totalSessions now only includes CLOSED sessions
        const totalSessions = co.attendanceSessions.length;
        const attended = records.filter(
          (r) =>
            r.attendanceSession.courseOfferingId === co.id &&
            r.status === 'PRESENT',
        ).length;
        return {
          courseOfferingId: co.id,
          subjectCode: co.subject.code,
          subjectTitle: co.subject.title,
          totalSessions,
          attended,
          percentage:
            totalSessions > 0
              ? Math.round((attended / totalSessions) * 100)
              : 0,
        };
      });

      return { records, summary };
    }

    return { records };
  }

  // ── Get Active Session for Course Offering ──
  async getActiveSession(courseOfferingId: string) {
    return this.prisma.attendanceSession.findFirst({
      where: { courseOfferingId, status: 'ACTIVE' },
      include: {
        courseOffering: { include: { subject: true, section: true } },
        records: {
          include: {
            student: { include: { user: { select: { name: true } } } },
          },
        },
      },
    });
  }

  // ── Get all sessions for a course offering ──
  async getSessions(courseOfferingId: string) {
    return this.prisma.attendanceSession.findMany({
      where: { courseOfferingId },
      include: {
        courseOffering: { include: { subject: true, section: true } },
        records: {
          include: {
            student: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { date: 'desc' },
    });
  }

  // ── Admin: Reset attendance for a session (delete all records) ──
  async resetSessionAttendance(sessionId: string) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Session not found');

    const deleted = await this.prisma.attendanceRecord.deleteMany({
      where: { attendanceSessionId: sessionId },
    });

    // Reopen the session so faculty can re-mark
    await this.prisma.attendanceSession.update({
      where: { id: sessionId },
      data: { status: 'ACTIVE', isLocked: false },
    });

    return {
      message: "Reset " + deleted.count + " attendance records. Session is now active again.",
      deletedCount: deleted.count,
    };
  }

  // ── Admin: Delete a session entirely ──
  async deleteSession(sessionId: string) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Session not found');

    // Delete records first
    await this.prisma.attendanceRecord.deleteMany({
      where: { attendanceSessionId: sessionId },
    });

    await this.prisma.attendanceSession.delete({
      where: { id: sessionId },
    });

    return { message: 'Session and all attendance records deleted.' };
  }

  // ── Admin: Bulk reset all attendance for a section (fresh start) ──
  async resetSectionAttendance(sectionId: string) {
    // Find all sessions for this section's course offerings
    const sessions = await this.prisma.attendanceSession.findMany({
      where: {
        courseOffering: { sectionId },
      },
      select: { id: true },
    });

    if (sessions.length === 0) {
      return { message: 'No attendance sessions found for this section.', deletedSessions: 0, deletedRecords: 0 };
    }

    const sessionIds = sessions.map((s) => s.id);

    // Delete all records
    const deletedRecords = await this.prisma.attendanceRecord.deleteMany({
      where: { attendanceSessionId: { in: sessionIds } },
    });

    // Delete all sessions
    const deletedSessions = await this.prisma.attendanceSession.deleteMany({
      where: { id: { in: sessionIds } },
    });

    return {
      message: "Reset complete. Deleted " + deletedSessions.count + " sessions and " + deletedRecords.count + " records.",
      deletedSessions: deletedSessions.count,
      deletedRecords: deletedRecords.count,
    };
  }

  // ── Faculty Topics Taught CRUD ──
  async listTopicsTaught(userId: string, role: string, courseOfferingId?: string) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty && role === 'FACULTY') {
      return { offerings: [], topics: [] };
    }

    const offeringWhere: any =
      role === 'HOD' && faculty?.departmentId
        ? { subject: { departmentId: faculty.departmentId } }
        : faculty
          ? { facultyId: faculty.id }
          : {};

    const offerings = await this.prisma.courseOffering.findMany({
      where: offeringWhere,
      include: {
        subject: { select: { id: true, code: true, title: true, semesterNumber: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: [{ subject: { code: 'asc' } }],
    });

    const allowedOfferingIds = offerings.map((o) => o.id);
    if (allowedOfferingIds.length === 0) {
      return { offerings, topics: [] };
    }

    const topicWhere: any = {
      courseOfferingId: courseOfferingId
        ? { in: allowedOfferingIds.filter((id) => id === courseOfferingId) }
        : { in: allowedOfferingIds },
    };

    const topics = await this.prisma.topicsTaught.findMany({
      where: topicWhere,
      include: {
        courseOffering: {
          include: {
            subject: { select: { code: true, title: true } },
            section: { select: { name: true } },
          },
        },
        faculty: { include: { user: { select: { name: true } } } },
      },
      orderBy: [{ date: 'desc' }, { hourIndex: 'asc' }, { createdAt: 'desc' }],
    });

    return { offerings, topics };
  }

  async createTopicTaught(
    userId: string,
    role: string,
    data: { courseOfferingId: string; date: string; hourIndex: number; description: string },
  ) {
    if (!data.courseOfferingId || !data.description?.trim()) {
      throw new BadRequestException('Course offering and topic description are required');
    }

    const co = await this.prisma.courseOffering.findUnique({
      where: { id: data.courseOfferingId },
      include: { faculty: true, subject: true },
    });
    if (!co) throw new NotFoundException('Course offering not found');

    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    const isHod = role === 'HOD' && faculty?.departmentId === co.subject.departmentId;
    if (co.faculty.userId !== userId && !isHod) {
      throw new ForbiddenException('You can only log topics for your allocated courses');
    }

    return this.prisma.topicsTaught.create({
      data: {
        courseOfferingId: co.id,
        date: data.date ? new Date(data.date) : new Date(),
        hourIndex: Math.max(1, Math.min(8, Number(data.hourIndex) || 1)),
        description: data.description.trim(),
        facultyId: co.facultyId,
      },
      include: {
        courseOffering: {
          include: {
            subject: { select: { code: true, title: true } },
            section: { select: { name: true } },
          },
        },
      },
    });
  }

  async deleteTopicTaught(userId: string, role: string, id: string) {
    const topic = await this.prisma.topicsTaught.findUnique({
      where: { id },
      include: { faculty: true },
    });
    if (!topic) throw new NotFoundException('Topic record not found');
    if (role !== 'ADMIN' && role !== 'HOD' && topic.faculty.userId !== userId) {
      throw new ForbiddenException('You can only delete topics you logged');
    }
    await this.prisma.topicsTaught.delete({ where: { id } });
    return { message: 'Topic entry deleted' };
  }
}

