import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhooks/webhook.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ExamService {
  constructor(
    private prisma: PrismaService,
    private webhooks: WebhookService,
  ) {}

  // ── Semesters ──
  async listSemesters(departmentId?: string) {
    const where: any = {};
    if (departmentId) where.departmentId = departmentId;
    return this.prisma.semester.findMany({
      where,
      include: { regulation: true, department: true },
      orderBy: [{ departmentId: 'asc' }, { number: 'asc' }],
    });
  }

  // ── Create Exam Session ──
  async createExamSession(data: {
    subjectId: string;
    date: string;
    slot: string;
    semesterId: string;
  }) {
    const session = await this.prisma.examSession.create({
      data: {
        subjectId: data.subjectId,
        date: new Date(data.date),
        slot: data.slot,
        semesterId: data.semesterId,
      },
      include: { subject: true, semester: true },
    });

    // Fire-and-forget exam notification
    this.webhooks.examScheduled(session)
      .catch(e => console.error('Exam notification error:', e));

    return session;
  }

  async listExamSessions(semesterId?: string) {
    const where = semesterId ? { semesterId } : {};
    return this.prisma.examSession.findMany({
      where,
      include: { subject: true, semester: true },
      orderBy: { date: 'asc' },
    });
  }

  // ── Generate Barcodes for Answer Scripts ──
  async generateAnswerScripts(examSessionId: string) {
    const examSession = await this.prisma.examSession.findUnique({
      where: { id: examSessionId },
      include: { subject: true, semester: true },
    });
    if (!examSession) throw new NotFoundException('Exam session not found');

    const courseOfferings = await this.prisma.courseOffering.findMany({
      where: {
        subjectId: examSession.subjectId,
        semesterId: examSession.semesterId,
      },
      include: { section: { include: { students: true } } },
    });

    let students = courseOfferings.flatMap((co) => co.section.students);
    if (students.length === 0) {
      students = await this.prisma.student.findMany({
        where: {
          departmentId: examSession.semester.departmentId,
          currentSemester: examSession.semester.number,
        },
        orderBy: { rollNo: 'asc' },
      });
    }
    const scripts: any[] = [];

    for (const student of students) {
      const existing = await this.prisma.answerScript.findFirst({
        where: { examSessionId, studentId: student.id },
      });
      if (!existing) {
        const barcode = `AS-${uuidv4().substring(0, 8).toUpperCase()}`;
        const script = await this.prisma.answerScript.create({
          data: { examSessionId, studentId: student.id, barcodeValue: barcode },
        });
        scripts.push(script);
      }
    }

    return { generated: scripts.length, scripts };
  }

  async listSessionScripts(examSessionId: string) {
    return this.prisma.answerScript.findMany({
      where: { examSessionId },
      include: {
        student: { include: { user: { select: { name: true, email: true } } } },
        evaluationTask: {
          include: {
            assignedFaculty: { include: { user: { select: { name: true, email: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async attachScriptScan(scriptId: string, fileUrl?: string) {
    const script = await this.prisma.answerScript.findUnique({ where: { id: scriptId } });
    if (!script) throw new NotFoundException('Answer script not found');
    return this.prisma.answerScript.update({
      where: { id: scriptId },
      data: {
        fileUrl: fileUrl || script.fileUrl || `/uploads/scripts/${script.barcodeValue}.pdf`,
        uploadedAt: new Date(),
      },
    });
  }

  // ── Distribute Scripts to Faculty for Evaluation ──
  async distributeScripts(examSessionId: string, preferredFacultyId?: string) {
    const scripts = await this.prisma.answerScript.findMany({
      where: { examSessionId, evaluationTask: null },
      include: { student: true },
    });

    if (scripts.length === 0)
      throw new BadRequestException('No unallocated scripts to distribute');

    const examSession = await this.prisma.examSession.findUnique({
      where: { id: examSessionId },
      include: { semester: true },
    });

    const faculty = await this.prisma.faculty.findMany({
      include: {
        courseOfferings: { where: { subjectId: examSession!.subjectId } },
      },
    });

    if (faculty.length === 0)
      throw new BadRequestException('No faculty available for evaluation');

    // Prefer faculty who teach this subject or preferredFacultyId if passed
    const preferred = preferredFacultyId ? faculty.find((f) => f.id === preferredFacultyId || f.userId === preferredFacultyId) : null;

    const tasks: any[] = [];
    for (let i = 0; i < scripts.length; i++) {
      const script = scripts[i];
      let assignedFaculty = preferred || faculty[i % faculty.length];
      if (!preferred) {
        const subjectFaculty = faculty.find((f) => f.courseOfferings.length > 0);
        if (subjectFaculty) assignedFaculty = subjectFaculty;
      }

      const task = await this.prisma.evaluationTask.create({
        data: {
          answerScriptId: script.id,
          assignedFacultyId: assignedFaculty.id,
          status: 'ASSIGNED',
        },
      });
      tasks.push(task);
    }

    return { distributed: tasks.length, tasks };
  }

  // ── Faculty: Get My Evaluation Tasks ──
  async getMyEvaluationTasks(userId: string) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) return [];
    const tasks = await this.prisma.evaluationTask.findMany({
      where: { assignedFacultyId: faculty.id },
      include: {
        answerScript: {
          include: {
            examSession: { include: { subject: true, semester: true } },
            student: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Attach existing marks so Faculty sees what was already entered
    return Promise.all(
      tasks.map(async (t) => {
        const existingMarks = await this.prisma.marks.findUnique({
          where: {
            studentId_subjectId_semesterId: {
              studentId: t.answerScript.studentId,
              subjectId: t.answerScript.examSession.subjectId,
              semesterId: t.answerScript.examSession.semesterId,
            },
          },
        });
        return { ...t, marksRecord: existingMarks };
      }),
    );
  }

  // ── Faculty: Submit Evaluated Marks for Allocated Script ──
  async submitEvaluationTask(
    taskId: string,
    body: { marksObtained: number; remarks?: string },
    userId: string,
  ) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new ForbiddenException('Not a faculty member');

    const task = await this.prisma.evaluationTask.findUnique({
      where: { id: taskId },
      include: {
        answerScript: { include: { examSession: true } },
      },
    });
    if (!task) throw new NotFoundException('Evaluation task not found');
    if (task.assignedFacultyId !== faculty.id) {
      throw new ForbiddenException('This paper is not allocated to you');
    }

    const score = Math.max(0, Math.min(100, Number(body.marksObtained) || 0));
    const existing = await this.prisma.marks.findUnique({
      where: {
        studentId_subjectId_semesterId: {
          studentId: task.answerScript.studentId,
          subjectId: task.answerScript.examSession.subjectId,
          semesterId: task.answerScript.examSession.semesterId,
        },
      },
    });

    const internal = existing?.internal ?? Math.min(30, Math.round(score * 0.3));
    const finalScore = Math.min(100, (existing?.internal ?? 0) + score <= 100 ? score : score);

    const marks = await this.prisma.marks.upsert({
      where: {
        studentId_subjectId_semesterId: {
          studentId: task.answerScript.studentId,
          subjectId: task.answerScript.examSession.subjectId,
          semesterId: task.answerScript.examSession.semesterId,
        },
      },
      update: {
        external: score,
        final: finalScore,
        status: 'SUBMITTED',
      },
      create: {
        studentId: task.answerScript.studentId,
        subjectId: task.answerScript.examSession.subjectId,
        semesterId: task.answerScript.examSession.semesterId,
        internal,
        external: score,
        final: finalScore,
        status: 'SUBMITTED',
      },
    });

    const updatedTask = await this.prisma.evaluationTask.update({
      where: { id: taskId },
      data: {
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
    });

    return { task: updatedTask, marks };
  }

  // ── Submit individual marks ──
  async submitMarks(data: {
    studentId: string;
    subjectId: string;
    semesterId: string;
    mid1?: number;
    mid2?: number;
    external?: number;
    internal?: number;
  }) {
    return this.prisma.marks.upsert({
      where: {
        studentId_subjectId_semesterId: {
          studentId: data.studentId,
          subjectId: data.subjectId,
          semesterId: data.semesterId,
        },
      },
      update: {
        mid1: data.mid1,
        mid2: data.mid2,
        external: data.external,
        internal: data.internal,
        status: 'SUBMITTED',
      },
      create: {
        studentId: data.studentId,
        subjectId: data.subjectId,
        semesterId: data.semesterId,
        mid1: data.mid1,
        mid2: data.mid2,
        external: data.external,
        internal: data.internal,
        status: 'SUBMITTED',
      },
    });
  }

  // ── Bulk Upload Marks (Faculty) ──
  async bulkUploadMarks(
    entries: Array<{
      studentId: string;
      subjectId: string;
      semesterId: string;
      mid1?: number;
      mid2?: number;
      external?: number;
      internal?: number;
    }>,
  ) {
    let created = 0,
      updated = 0,
      failed = 0;
    const errors: any[] = [];

    for (const entry of entries) {
      try {
        await this.prisma.marks.upsert({
          where: {
            studentId_subjectId_semesterId: {
              studentId: entry.studentId,
              subjectId: entry.subjectId,
              semesterId: entry.semesterId,
            },
          },
          update: {
            mid1: entry.mid1,
            mid2: entry.mid2,
            external: entry.external,
            internal: entry.internal,
            status: 'SUBMITTED',
          },
          create: {
            studentId: entry.studentId,
            subjectId: entry.subjectId,
            semesterId: entry.semesterId,
            mid1: entry.mid1,
            mid2: entry.mid2,
            external: entry.external,
            internal: entry.internal,
            status: 'SUBMITTED',
          },
        });
        created++;
      } catch (e: any) {
        failed++;
        errors.push({ studentId: entry.studentId, error: e.message });
      }
    }
    return { total: entries.length, created, failed, errors };
  }

  // ── Exam Cell Configuration & Official Signatures ──
  async getExamConfig() {
    try {
      const config = await this.prisma.examCellConfig.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: 'desc' },
      });
      if (config) return config;
    } catch {
      // Fallback safely to institutional defaults if config table is not yet seeded
    }

    return {
      id: 'default-config',
      academicYear: '2024-2025',
      controllerName: 'Dr. P. Radhika',
      controllerDesignation: 'Controller of Examinations',
      controllerSignatureUrl: null,
      institutionSealUrl: null,
      institutionName: 'Vignan Institute of Technology and Science',
      institutionCode: 'VGNT',
      autonomousNotice:
        '(An Autonomous Institution - Accredited by NAAC with A+ Grade, Approved by AICTE, Affiliated to JNTUH)',
      examCenter:
        'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad',
      isActive: true,
    };
  }

  async updateExamConfig(data: {
    academicYear?: string;
    controllerName?: string;
    controllerDesignation?: string;
    controllerSignatureUrl?: string;
    institutionSealUrl?: string;
    institutionName?: string;
    institutionCode?: string;
    autonomousNotice?: string;
    examCenter?: string;
    updatedBy?: string;
  }) {
    const active = await this.prisma.examCellConfig.findFirst({
      where: { isActive: true },
    });

    if (active) {
      return this.prisma.examCellConfig.update({
        where: { id: active.id },
        data: {
          ...data,
          updatedAt: new Date(),
        },
      });
    }

    return this.prisma.examCellConfig.create({
      data: {
        academicYear: data.academicYear || '2024-2025',
        controllerName: data.controllerName || 'Dr. P. Radhika',
        controllerDesignation:
          data.controllerDesignation || 'Controller of Examinations',
        controllerSignatureUrl: data.controllerSignatureUrl,
        institutionSealUrl: data.institutionSealUrl,
        institutionName:
          data.institutionName || 'Vignan Institute of Technology and Science',
        institutionCode: data.institutionCode || 'VGNT',
        autonomousNotice:
          data.autonomousNotice ||
          '(An Autonomous Institution - Accredited by NAAC with A+ Grade, Approved by AICTE, Affiliated to JNTUH)',
        examCenter:
          data.examCenter ||
          'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad',
        updatedBy: data.updatedBy,
        isActive: true,
      },
    });
  }

  // ── Hall Ticket Generation (Exam Cell) ──
  async generateHallTickets(semesterId: string, sectionId?: string) {
    const semester = await this.prisma.semester.findUnique({
      where: { id: semesterId },
      include: {
        department: true,
        regulation: true,
        examSessions: { include: { subject: true } },
      },
    });
    if (!semester) throw new NotFoundException('Semester not found');

    if (!semester.examSessions || semester.examSessions.length === 0) {
      throw new BadRequestException(
        `Cannot generate hall tickets for Semester ${semester.number}: no exam sessions or subject exam dates have been scheduled yet.`,
      );
    }

    const config = await this.getExamConfig();
    if (!config.institutionName || !config.examCenter) {
      throw new BadRequestException(
        'Cannot publish hall tickets: institutional Exam Cell configuration (institutionName / examCenter) is incomplete.',
      );
    }

    const students = await this.prisma.student.findMany({
      where: {
        currentSemester: semester.number,
        departmentId: semester.departmentId,
        ...(sectionId ? { sectionId } : {}),
      },
      include: { user: true, section: true, department: true, regulation: true },
    });

    if (students.length === 0) {
      throw new BadRequestException('No eligible students found in this semester/section for hall ticket generation.');
    }

    let generated = 0;
    const skippedIncomplete: Array<{ rollNo: string; reason: string }> = [];
    const tickets: any[] = [];

    for (const student of students) {
      if (!student.rollNo || !student.user?.name || !student.departmentId || !student.regulationId) {
        skippedIncomplete.push({
          rollNo: student.rollNo || student.id,
          reason: 'Missing required roll number, name, department, or regulation record',
        });
        continue;
      }
      const yearPart = (config.academicYear || '2026').replace(/[^0-9]/g, '').slice(0, 4);
      const ticketNumber = `HT-${yearPart}-${student.rollNo}`;
      const regCode = student.regulation?.code || semester.regulation?.code || 'R22';

      const qrCodeData = JSON.stringify({
        ticketNo: ticketNumber,
        rollNo: student.rollNo,
        name: student.user.name,
        semester: semester.number,
        regulation: regCode,
        dept: student.department.code,
        center: config.examCenter,
      });

      const existing = await this.prisma.hallTicket.findFirst({
        where: { studentId: student.id, semesterId },
      });

      if (!existing) {
        const ticket = await this.prisma.hallTicket.create({
          data: {
            studentId: student.id,
            semesterId,
            ticketNumber,
            examCenter: config.examCenter,
            qrCodeData,
            status: 'PUBLISHED',
            fileUrl: `/hall-tickets/${student.rollNo}-sem${semester.number}.pdf`,
          },
        });
        tickets.push(ticket);
        generated++;
      } else {
        const updated = await this.prisma.hallTicket.update({
          where: { id: existing.id },
          data: {
            ticketNumber: existing.ticketNumber || ticketNumber,
            examCenter: existing.examCenter || config.examCenter,
            qrCodeData: existing.qrCodeData || qrCodeData,
            status: 'PUBLISHED',
          },
        });
        tickets.push(updated);
      }
    }

    return {
      message: `Generated ${generated} hall tickets for Semester ${semester.number}${skippedIncomplete.length > 0 ? ` (${skippedIncomplete.length} skipped due to incomplete records)` : ''}`,
      generated,
      total: students.length,
      skippedIncomplete,
      tickets,
    };
  }

  // ── Get Hall Tickets (Student) ──
  async getStudentHallTickets(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        department: true,
        regulation: true,
        section: true,
      },
    });
    if (!student) return [];

    const config = await this.getExamConfig();

    const tickets = await this.prisma.hallTicket.findMany({
      where: { studentId: student.id },
      include: {
        semester: {
          include: {
            regulation: true,
            department: true,
            examSessions: {
              include: { subject: true },
              orderBy: { date: 'asc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Enrich each ticket with student details, exam config, admin-added semester subjects, and exam branch timetable
    const enrichedTickets = await Promise.all(
      tickets.map(async (t) => {
        const sessionBySubjectId = new Map<string, any>();
        for (const es of t.semester.examSessions) {
          sessionBySubjectId.set(es.subjectId, es);
        }

        const adminSubjects = await this.prisma.subject.findMany({
          where: {
            departmentId: student.departmentId,
            semesterNumber: t.semester.number,
          },
          orderBy: { code: 'asc' },
        });

        const regFilteredSubjects = adminSubjects.filter(
          (s) => !s.regulationId || s.regulationId === student.regulationId,
        );
        const baseSubjects =
          regFilteredSubjects.length > 0 ? regFilteredSubjects : adminSubjects;

        const mergedMap = new Map<string, any>();
        for (const sub of baseSubjects) {
          const es = sessionBySubjectId.get(sub.id);
          const slot = es?.slot || 'FN';
          mergedMap.set(sub.id, {
            sNo: 0,
            subjectCode: sub.code,
            subjectName: sub.title,
            date: es?.date || null,
            slot,
            timeString:
              slot === 'FN' ? '09:30 AM - 12:30 PM' : '02:00 PM - 05:00 PM',
          });
        }

        for (const es of t.semester.examSessions) {
          if (!mergedMap.has(es.subjectId)) {
            const slot = es.slot || 'FN';
            mergedMap.set(es.subjectId, {
              sNo: 0,
              subjectCode: es.subject.code,
              subjectName: es.subject.title,
              date: es.date,
              slot,
              timeString:
                slot === 'FN' ? '09:30 AM - 12:30 PM' : '02:00 PM - 05:00 PM',
            });
          }
        }

        const subjects = Array.from(mergedMap.values())
          .sort((a, b) => {
            if (a.date && b.date) return new Date(a.date).getTime() - new Date(b.date).getTime();
            if (a.date) return -1;
            if (b.date) return 1;
            return String(a.subjectCode).localeCompare(String(b.subjectCode));
          })
          .map((item, idx) => ({ ...item, sNo: idx + 1 }));

        return {
          ...t,
          student: {
            id: student.id,
            rollNo: student.rollNo,
            currentYear: student.currentYear,
            currentSemester: student.currentSemester,
            user: student.user,
            department: student.department,
            regulation: student.regulation,
            section: student.section,
            fatherName: student.fatherName,
            photoUrl: student.photoUrl,
          },
          examConfig: config,
          subjects,
        };
      }),
    );

    return enrichedTickets;
  }

  async getHallTicketById(id: string, requesterUserId?: string, requesterRole?: string) {
    const ticket = await this.prisma.hallTicket.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
            regulation: true,
            section: true,
          },
        },
        semester: {
          include: {
            regulation: true,
            department: true,
            examSessions: {
              include: { subject: true },
              orderBy: { date: 'asc' },
            },
          },
        },
      },
    });
    if (!ticket) throw new NotFoundException('Hall ticket not found');
    if (requesterRole === 'STUDENT' && ticket.student.userId !== requesterUserId) {
      throw new ForbiddenException('You can only access your own hall ticket');
    }

    const config = await this.getExamConfig();
    let subjects = ticket.semester.examSessions.map((es, idx) => ({
      sNo: idx + 1,
      subjectCode: es.subject.code,
      subjectName: es.subject.title,
      date: es.date,
      slot: es.slot,
      timeString:
        es.slot === 'FN' ? '09:30 AM - 12:30 PM' : '02:00 PM - 05:00 PM',
    }));

    if (subjects.length === 0) {
      const semSubjects = await this.prisma.subject.findMany({
        where: {
          departmentId: ticket.student.departmentId,
          semesterNumber: ticket.semester.number,
        },
        orderBy: { code: 'asc' },
      });
      subjects = semSubjects.map((s, idx) => ({
        sNo: idx + 1,
        subjectCode: s.code,
        subjectName: s.title,
        date: new Date(),
        slot: 'FN',
        timeString: '09:30 AM - 12:30 PM',
      }));
    }

    return {
      ...ticket,
      examConfig: config,
      subjects,
    };
  }

  // ── Verify & Lock Marks ──
  async verifyMarks(marksId: string, examCellUserId: string) {
    return this.prisma.marks.update({
      where: { id: marksId },
      data: { status: 'VERIFIED', verifiedByExamCellId: examCellUserId },
    });
  }

  async lockMarks(marksId: string) {
    return this.prisma.marks.update({
      where: { id: marksId },
      data: { status: 'LOCKED' },
    });
  }

  async releaseResults(semesterId: string) {
    // Release marks from any non-draft state (SUBMITTED, VERIFIED, or LOCKED)
    const result = await this.prisma.marks.updateMany({
      where: {
        semesterId,
        status: { in: ['SUBMITTED', 'VERIFIED', 'LOCKED'] },
      },
      data: { status: 'RELEASED' },
    });

    // Fire-and-forget results notification
    this.webhooks.resultsReleased(semesterId)
      .catch(e => console.error('Results notification error:', e));

    return result;
  }

  // ── Student: Get My Marks ──
  async getStudentMarks(userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) return [];
    return this.prisma.marks.findMany({
      where: { studentId: student.id, status: 'RELEASED' },
      include: { subject: true, semester: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAllMarks(semesterId?: string, status?: string) {
    const where: any = {};
    if (semesterId) where.semesterId = semesterId;
    if (status) where.status = status;
    return this.prisma.marks.findMany({
      where,
      include: {
        student: {
          include: { user: { select: { name: true } }, section: true },
        },
        subject: true,
        semester: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Download Marks Report (CSV format data) ──
  async getMarksReport(filters: {
    semesterId?: string;
    sectionId?: string;
    departmentId?: string;
    batchStartYear?: number;
    batchEndYear?: number;
  }) {
    const where: any = {};
    if (filters.semesterId) where.semesterId = filters.semesterId;

    const studentWhere: any = {};
    if (filters.sectionId) studentWhere.sectionId = filters.sectionId;
    if (filters.departmentId) studentWhere.departmentId = filters.departmentId;
    if (filters.batchStartYear)
      studentWhere.batchStartYear = filters.batchStartYear;
    if (filters.batchEndYear) studentWhere.batchEndYear = filters.batchEndYear;

    if (Object.keys(studentWhere).length > 0) where.student = studentWhere;

    const marks = await this.prisma.marks.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            section: true,
            department: true,
          },
        },
        subject: true,
        semester: true,
      },
      orderBy: [{ student: { rollNo: 'asc' } }, { subject: { code: 'asc' } }],
    });

    return marks.map((m) => ({
      rollNo: m.student.rollNo,
      name: m.student.user.name,
      section: m.student.section.name,
      department: m.student.department.code,
      subject: m.subject.code,
      subjectTitle: m.subject.title,
      semester: m.semester.number,
      mid1: m.mid1,
      mid2: m.mid2,
      internal: m.internal,
      external: m.external,
      final: m.final,
      status: m.status,
    }));
  }

  // ── Attendance Report (CSV format data) ──
  async getAttendanceReport(filters: {
    semesterId?: string;
    sectionId?: string;
    departmentId?: string;
    batchStartYear?: number;
    batchEndYear?: number;
  }) {
    const studentWhere: any = {};
    if (filters.sectionId) studentWhere.sectionId = filters.sectionId;
    if (filters.departmentId) studentWhere.departmentId = filters.departmentId;
    if (filters.batchStartYear)
      studentWhere.batchStartYear = filters.batchStartYear;
    if (filters.batchEndYear) studentWhere.batchEndYear = filters.batchEndYear;

    const students = await this.prisma.student.findMany({
      where: studentWhere,
      include: {
        user: { select: { name: true } },
        section: true,
        department: true,
        attendanceRecords: {
          include: {
            attendanceSession: {
              include: {
                courseOffering: { include: { subject: true, semester: true } },
              },
            },
          },
        },
      },
      orderBy: { rollNo: 'asc' },
    });

    const report: any[] = [];
    for (const student of students) {
      // Group by subject
      const subjectMap = new Map<
        string,
        {
          total: number;
          present: number;
          absent: number;
          late: number;
          od: number;
          ml: number;
        }
      >();

      for (const rec of (student as any).attendanceRecords) {
        const sub = rec.attendanceSession?.courseOffering?.subject;
        const sem = rec.attendanceSession?.courseOffering?.semester;
        if (!sub) continue;
        if (filters.semesterId && sem?.id !== filters.semesterId) continue;

        const key = sub.code;
        if (!subjectMap.has(key)) {
          subjectMap.set(key, {
            total: 0,
            present: 0,
            absent: 0,
            late: 0,
            od: 0,
            ml: 0,
          });
        }
        const entry = subjectMap.get(key)!;
        entry.total++;
        if (rec.status === 'PRESENT') entry.present++;
        else if (rec.status === 'ABSENT') entry.absent++;
        else if (rec.status === 'LATE') entry.late++;
        else if (rec.status === 'OD') entry.od++;
        else if (rec.status === 'ML') entry.ml++;
      }

      const s = student as any;
      for (const [subCode, data] of subjectMap.entries()) {
        const percentage =
          data.total > 0
            ? Math.round(
                ((data.present + data.late + data.od) / data.total) * 100,
              )
            : 0;
        report.push({
          rollNo: s.rollNo,
          name: s.user?.name,
          section: s.section?.name,
          department: s.department?.code,
          subject: subCode,
          totalClasses: data.total,
          present: data.present,
          absent: data.absent,
          late: data.late,
          od: data.od,
          ml: data.ml,
          percentage,
        });
      }
    }

    return report;
  }
}
