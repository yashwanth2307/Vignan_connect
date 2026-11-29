import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface Citation {
  type: string;
  id: string;
  title: string;
  link: string;
}

@Injectable()
export class AiAssistantService {
  constructor(private prisma: PrismaService) {}

  async processQuery(userId: string, role: string, message: string, ipAddress?: string) {
    const q = message.toLowerCase().trim();
    const citations: Citation[] = [];
    let answer = '';
    let intent = 'GENERAL_QUERY';

    // ── 1. ATTENDANCE INTENT ──
    if (q.includes('attendance') || q.includes('absent') || q.includes('present') || q.includes('percentage')) {
      intent = 'ATTENDANCE_QUERY';
      if (role === 'STUDENT') {
        const student = await this.prisma.student.findUnique({
          where: { userId },
          include: {
            attendanceRecords: {
              include: { attendanceSession: { include: { courseOffering: { include: { subject: true } } } } },
            },
          },
        });

        if (student) {
          const records = student.attendanceRecords;
          const total = records.length;
          const present = records.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
          const percentage = total > 0 ? Math.round((present / total) * 100) : 100;

          answer = `Your overall institutional attendance is **${percentage}%** (${present} sessions attended out of ${total} total registered sessions).\n\n`;
          if (percentage < 75) {
            answer += `⚠️ **Notice**: Your attendance is currently below the mandatory 75% university threshold. Please consult your academic mentor.\n\n`;
          } else {
            answer += `✅ You are in good academic standing (above 75%).\n\n`;
          }

          citations.push({
            type: 'ATTENDANCE_RECORD',
            id: student.id,
            title: 'Official Attendance Register',
            link: '/dashboard/student/attendance',
          });
        } else {
          answer = `Could not locate student profile to calculate attendance.`;
        }
      } else {
        answer = `As faculty/staff, you can view section attendance registers and mark hours in your portal.`;
        citations.push({
          type: 'FACULTY_ATTENDANCE',
          id: 'faculty_att',
          title: 'Section Attendance Register',
          link: '/dashboard/faculty/attendance',
        });
      }
    }

    // ── 2. TIMETABLE & CLASS SCHEDULE INTENT ──
    else if (q.includes('timetable') || q.includes('schedule') || q.includes('today') || q.includes('class') || q.includes('period')) {
      intent = 'TIMETABLE_QUERY';
      if (role === 'STUDENT') {
        const student = await this.prisma.student.findUnique({
          where: { userId },
          include: {
            section: {
              include: {
                timetableSlots: {
                  include: {
                    courseOffering: {
                      include: {
                        subject: true,
                        faculty: { include: { user: { select: { name: true } } } },
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (student && student.section.timetableSlots.length > 0) {
          const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
          const today = days[new Date().getDay()];
          const todaySlots = student.section.timetableSlots.filter((s) => (s.dayOfWeek as string) === today);

          if (todaySlots.length > 0) {
            answer = `Here is your academic schedule for **${today}** in Section **${student.section.name}**:\n\n`;
            todaySlots.forEach((s) => {
              answer += `• **${s.startTime} - ${s.endTime}**: ${s.courseOffering.subject.title} (${s.courseOffering.subject.code}) by Prof. ${s.courseOffering.faculty.user.name}\n`;
            });
          } else {
            answer = `No scheduled classes found for today (${today}). You have ${student.section.timetableSlots.length} weekly timetable slots configured for your section.`;
          }

          citations.push({
            type: 'TIMETABLE_SCHEDULE',
            id: student.sectionId,
            title: `Weekly Timetable (Section ${student.section.name})`,
            link: '/dashboard/student/timetable',
          });
        } else {
          answer = `No active timetable slots found for your section.`;
        }
      } else if (role === 'FACULTY') {
        answer = `You can inspect and update your weekly assigned lecture timetable slots in your faculty timetable manager.`;
        citations.push({
          type: 'FACULTY_TIMETABLE',
          id: 'fac_tt',
          title: 'My Teaching Schedule',
          link: '/dashboard/faculty/timetable',
        });
      }
    }

    // ── 3. MARKS & EXAMINATION INTENT ──
    else if (q.includes('marks') || q.includes('exam') || q.includes('result') || q.includes('grade') || q.includes('hall ticket')) {
      intent = 'MARKS_QUERY';
      if (role === 'STUDENT') {
        const student = await this.prisma.student.findUnique({
          where: { userId },
          include: {
            marks: {
              where: { status: 'RELEASED' },
              include: { subject: true },
            },
            hallTickets: {
              include: { semester: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });

        if (student) {
          if (student.marks.length > 0) {
            answer = `Found **${student.marks.length}** officially released examination records for your roll number **${student.rollNo}**:\n\n`;
            student.marks.slice(0, 5).forEach((m) => {
              answer += `• **${m.subject.title}**: Internal: ${m.internal ?? 'N/A'}, External: ${m.external ?? 'N/A'}, Final: **${m.final ?? 'P'}**\n`;
            });
          } else {
            answer = `Your examination marks are currently undergoing standard verification and publication workflow.`;
          }

          if (student.hallTickets.length > 0) {
            answer += `\n🎫 **Hall Ticket**: Your hall ticket for **Semester ${student.hallTickets[0].semester.number}** is available for digital verification and printing.`;
            citations.push({
              type: 'HALL_TICKET',
              id: student.hallTickets[0].id,
              title: `Hall Ticket (Semester ${student.hallTickets[0].semester.number})`,
              link: '/dashboard/student/hall-tickets',
            });
          }

          citations.push({
            type: 'ACADEMIC_MARKS',
            id: student.id,
            title: 'Official Academic Results',
            link: '/dashboard/student/marks',
          });
        }
      } else {
        answer = `Examination cell officers and faculty can verify, enter, and release examination marks through the exam evaluation module.`;
        citations.push({
          type: 'EXAM_EVALUATION',
          id: 'exam_eval',
          title: 'Examination Evaluation Center',
          link: '/dashboard/exam-cell/evaluation',
        });
      }
    }

    // ── 4. ASSIGNMENTS INTENT ──
    else if (q.includes('assignment') || q.includes('homework') || q.includes('submission') || q.includes('deadline')) {
      intent = 'ASSIGNMENT_QUERY';
      if (role === 'STUDENT') {
        const student = await this.prisma.student.findUnique({
          where: { userId },
          include: {
            section: {
              include: {
                courseOfferings: {
                  include: {
                    assignments: {
                      where: { dueAt: { gte: new Date() } },
                      include: {
                        courseOffering: { include: { subject: true } },
                        submissions: { where: { studentId: userId } },
                      },
                      orderBy: { dueAt: 'asc' },
                    },
                  },
                },
              },
            },
          },
        });

        const upcomingAssignments = student?.section.courseOfferings.flatMap((co) => co.assignments) || [];

        if (upcomingAssignments.length > 0) {
          answer = `You have **${upcomingAssignments.length}** upcoming assignments with active deadlines:\n\n`;
          upcomingAssignments.slice(0, 5).forEach((a) => {
            const dueDateStr = new Date(a.dueAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            answer += `• **${a.title}** (${a.courseOffering.subject.title}) — Due by **${dueDateStr}**\n`;
          });
        } else {
          answer = `You have no pending assignment deadlines at this moment! All caught up.`;
        }

        citations.push({
          type: 'LMS_ASSIGNMENTS',
          id: 'assignments',
          title: 'Course LMS Portal',
          link: '/dashboard/lms',
        });
      } else {
        answer = `You can create assignments, set deadlines, and grade student submissions in the course LMS dashboard.`;
        citations.push({
          type: 'LMS_MANAGEMENT',
          id: 'lms_manage',
          title: 'Course LMS Management',
          link: '/dashboard/lms',
        });
      }
    }

    // ── 5. ANNOUNCEMENTS & CAMPUS NOTICES INTENT ──
    else if (q.includes('announcement') || q.includes('notice') || q.includes('event') || q.includes('circular') || q.includes('news')) {
      intent = 'ANNOUNCEMENT_QUERY';
      const announcements = await this.prisma.announcement.findMany({
        orderBy: { createdAt: 'desc' },
        take: 3,
        include: { createdBy: { select: { name: true } } },
      });

      if (announcements.length > 0) {
        answer = `Here are the latest official campus announcements:\n\n`;
        announcements.forEach((a) => {
          answer += `📢 **${a.title}**\n${a.message.slice(0, 150)}${a.message.length > 150 ? '...' : ''}\n\n`;
        });
      } else {
        answer = `No active campus announcements posted today.`;
      }

      citations.push({
        type: 'CAMPUS_ANNOUNCEMENTS',
        id: 'announcements',
        title: 'Institutional Notice Board',
        link: '/dashboard/admin/announcements',
      });
    }

    // ── DEFAULT / FALLBACK INTENT ──
    else {
      intent = 'GENERAL_CAMPUS_ASSIST';
      answer = `Hello! I am your **V-Connect 2.0 AI Campus Assistant**. I can answer authorized questions regarding:\n\n` +
        `• **Attendance**: Check your overall percentage and session status.\n` +
        `• **Timetable**: View today's lectures, room allocations, and faculty.\n` +
        `• **Marks & Exams**: View published internal and external grades or hall tickets.\n` +
        `• **LMS & Assignments**: Track active deadlines and course materials.\n` +
        `• **Campus Notices**: Get recent institutional circulars and updates.\n\n` +
        `Try asking: *"What is my attendance percentage?"* or *"Do I have any assignments due this week?"*`;

      citations.push({
        type: 'PORTAL_OVERVIEW',
        id: 'overview',
        title: 'V-Connect Overview',
        link: '/dashboard',
      });
    }

    // Log query in audit log
    await this.prisma.aiAuditLog.create({
      data: {
        userId,
        query: message,
        intent,
        recordsAccessedJson: JSON.stringify(citations.map((c) => ({ type: c.type, id: c.id }))),
        ipAddress: ipAddress || null,
      },
    });

    return {
      answer,
      citations,
      intent,
      timestamp: new Date().toISOString(),
    };
  }
}
