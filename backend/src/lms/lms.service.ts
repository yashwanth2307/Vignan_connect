import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LmsService {
  constructor(private prisma: PrismaService) {}

  // ── Courses Listing ──
  async getCourses(userId: string, role: string) {
    if (role === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        include: {
          section: true,
          department: true,
        },
      });

      if (!student) throw new NotFoundException('Student profile not found');

      // Fetch course offerings for the student's section
      const offerings = await this.prisma.courseOffering.findMany({
        where: { sectionId: student.sectionId },
        include: {
          subject: true,
          faculty: { include: { user: { select: { name: true, email: true } } } },
          enrollments: { where: { studentId: student.id } },
          _count: { select: { materials: true, assignments: true, quizzes: true } },
        },
      });

      return offerings.map((co) => ({
        id: co.id,
        subjectCode: co.subject.code,
        subjectTitle: co.subject.title,
        credits: co.subject.credits,
        facultyName: co.faculty.user.name,
        materialsCount: co._count.materials,
        assignmentsCount: co._count.assignments,
        quizzesCount: co._count.quizzes,
        enrollment: co.enrollments[0] || null,
      }));
    }

    if (role === 'FACULTY' || role === 'HOD') {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId },
      });

      const whereClause = role === 'HOD' && faculty?.departmentId
        ? { subject: { departmentId: faculty.departmentId } }
        : faculty ? { facultyId: faculty.id } : {};

      const offerings = await this.prisma.courseOffering.findMany({
        where: whereClause,
        include: {
          subject: true,
          section: true,
          faculty: { include: { user: { select: { name: true } } } },
          _count: { select: { enrollments: true, materials: true, assignments: true, quizzes: true } },
        },
      });

      return offerings.map((co) => ({
        id: co.id,
        subjectCode: co.subject.code,
        subjectTitle: co.subject.title,
        sectionName: co.section.name,
        facultyName: co.faculty.user.name,
        studentsCount: co._count.enrollments,
        materialsCount: co._count.materials,
        assignmentsCount: co._count.assignments,
        quizzesCount: co._count.quizzes,
      }));
    }

    // Admin view: all offerings
    const offerings = await this.prisma.courseOffering.findMany({
      include: {
        subject: true,
        section: true,
        faculty: { include: { user: { select: { name: true } } } },
        _count: { select: { enrollments: true, materials: true, assignments: true, quizzes: true } },
      },
      take: 100,
    });

    return offerings.map((co) => ({
      id: co.id,
      subjectCode: co.subject.code,
      subjectTitle: co.subject.title,
      sectionName: co.section.name,
      facultyName: co.faculty.user.name,
      studentsCount: co._count.enrollments,
      materialsCount: co._count.materials,
      assignmentsCount: co._count.assignments,
      quizzesCount: co._count.quizzes,
    }));
  }

  async getFacultyCourseOptions(userId: string) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty profile not found');

    const [subjects, sections] = await Promise.all([
      this.prisma.subject.findMany({
        where: { departmentId: faculty.departmentId, isActive: true },
        orderBy: [{ semesterNumber: 'asc' }, { code: 'asc' }],
      }),
      this.prisma.section.findMany({
        where: { departmentId: faculty.departmentId },
        orderBy: { name: 'asc' },
      }),
    ]);
    return { subjects, sections };
  }

  async createFacultyCourse(userId: string, data: { subjectId: string; sectionId: string }) {
    if (!data.subjectId || !data.sectionId) {
      throw new BadRequestException('Subject and section are required');
    }
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty profile not found');

    const [subject, section] = await Promise.all([
      this.prisma.subject.findUnique({ where: { id: data.subjectId } }),
      this.prisma.section.findUnique({ where: { id: data.sectionId } }),
    ]);
    if (!subject || !section) throw new NotFoundException('Subject or section not found');

    const existing = await this.prisma.courseOffering.findFirst({
      where: {
        subjectId: subject.id,
        sectionId: section.id,
        facultyId: faculty.id,
      },
    });
    if (existing) return existing;

    let semester = await this.prisma.semester.findFirst({
      where: {
        number: subject.semesterNumber || 1,
        departmentId: section.departmentId,
        regulationId: subject.regulationId,
      },
    });
    if (!semester) {
      semester = await this.prisma.semester.create({
        data: {
          number: subject.semesterNumber || 1,
          departmentId: section.departmentId,
          regulationId: subject.regulationId,
        },
      });
    }

    return this.prisma.courseOffering.create({
      data: {
        subjectId: subject.id,
        sectionId: section.id,
        facultyId: faculty.id,
        semesterId: semester.id,
      },
      include: { subject: true, section: true },
    });
  }

  // ── Course Details (Section-Isolated for Students) ──
  async getCourseDetails(courseOfferingId: string, userId?: string, role?: string) {
    const co = await this.prisma.courseOffering.findUnique({
      where: { id: courseOfferingId },
      include: {
        subject: true,
        section: true,
        faculty: { include: { user: { select: { name: true, email: true } } } },
        materials: { orderBy: { createdAt: 'desc' } },
        assignments: {
          include: { _count: { select: { submissions: true } } },
          orderBy: { dueAt: 'asc' },
        },
        quizzes: {
          include: {
            questions: true,
            _count: { select: { attempts: true } },
          },
          orderBy: { startsAt: 'desc' },
        },
        questionBanks: {
          include: { questions: true },
        },
      },
    });

    if (!co) throw new NotFoundException('Course offering not found');

    if (role === 'STUDENT' && userId) {
      const student = await this.prisma.student.findUnique({ where: { userId } });
      if (!student || student.sectionId !== co.sectionId) {
        throw new ForbiddenException(
          'Access restricted: you can only access courses and materials allocated to your section',
        );
      }
      // Show only materials uploaded by the faculty allocated to this section's offering
      co.materials = co.materials.filter(
        (m) => !m.createdById || m.createdById === co.faculty.userId,
      );
    }

    return co;
  }

  // ── Self Enrollment ──
  async enroll(userId: string, courseOfferingId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student profile not found');

    const co = await this.prisma.courseOffering.findUnique({ where: { id: courseOfferingId } });
    if (!co || co.sectionId !== student.sectionId) {
      throw new ForbiddenException('You can only enroll in courses allocated to your own section');
    }

    const existing = await this.prisma.courseEnrollment.findUnique({
      where: {
        courseOfferingId_studentId: {
          courseOfferingId,
          studentId: student.id,
        },
      },
    });

    if (existing) return existing;

    return this.prisma.courseEnrollment.create({
      data: {
        courseOfferingId,
        studentId: student.id,
        status: 'ACTIVE',
        progressPercent: 0,
      },
    });
  }

  // ── Materials (Strict Section Faculty Ownership) ──
  async createMaterial(userId: string, courseOfferingId: string, data: { title: string; fileUrl: string }) {
    const co = await this.prisma.courseOffering.findUnique({
      where: { id: courseOfferingId },
      include: { faculty: true, subject: true },
    });
    if (!co) throw new NotFoundException('Course offering not found');

    const uploader = await this.prisma.faculty.findUnique({ where: { userId } });
    const uploaderUser = await this.prisma.user.findUnique({ where: { id: userId } });
    const isDeptHod =
      uploaderUser?.role === 'HOD' && uploader?.departmentId === co.subject.departmentId;

    if (co.faculty.userId !== userId && !isDeptHod) {
      throw new ForbiddenException(
        'Only the faculty allocated to this section course offering can upload study materials',
      );
    }

    return this.prisma.material.create({
      data: {
        courseOfferingId,
        title: data.title,
        fileUrl: data.fileUrl,
        createdById: userId,
      },
    });
  }

  // ── Question Banks ──
  async createQuestionBank(userId: string, data: { courseOfferingId?: string; title: string; description?: string; category?: string; tags?: string[] }) {
    return this.prisma.questionBank.create({
      data: {
        courseOfferingId: data.courseOfferingId,
        title: data.title,
        description: data.description,
        category: data.category || 'General',
        tags: data.tags || [],
        createdById: userId,
      },
    });
  }

  async addQuestionToBank(questionBankId: string, data: {
    prompt: string;
    codeSnippet?: string;
    questionType?: string;
    options: Array<{ id: string; text: string; isCorrect: boolean; explanation?: string }>;
    points?: number;
    explanation?: string;
  }) {
    return this.prisma.quizQuestion.create({
      data: {
        questionBankId,
        prompt: data.prompt,
        codeSnippet: data.codeSnippet,
        questionType: data.questionType || 'MULTIPLE_CHOICE',
        optionsJson: JSON.stringify(data.options),
        points: data.points || 1.0,
        explanation: data.explanation,
      },
    });
  }

  // ── Quizzes ──
  async createQuiz(courseOfferingId: string, data: {
    title: string;
    durationMin: number;
    startsAt: Date;
    endsAt: Date;
    questionIds?: string[];
  }) {
    const quiz = await this.prisma.quiz.create({
      data: {
        courseOfferingId,
        title: data.title,
        durationMin: data.durationMin,
        startsAt: new Date(data.startsAt),
        endsAt: new Date(data.endsAt),
      },
    });

    if (data.questionIds && data.questionIds.length > 0) {
      await this.prisma.quizQuestion.updateMany({
        where: { id: { in: data.questionIds } },
        data: { quizId: quiz.id },
      });
    }

    return quiz;
  }

  // ── Objective Auto-Evaluation ──
  async attemptQuiz(userId: string, quizId: string, answers: Array<{ questionId: string; selectedOption: string }>) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student profile not found');

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true, courseOffering: true },
    });

    if (!quiz) throw new NotFoundException('Quiz not found');
    if (quiz.courseOffering.sectionId !== student.sectionId) {
      throw new ForbiddenException(
        'You can only attempt quizzes for courses allocated to your section.',
      );
    }

    let totalScore = 0;
    const evaluatedResponses: any[] = [];

    for (const q of quiz.questions) {
      const studentAnswer = answers.find((a) => a.questionId === q.id);
      let isCorrect = false;
      let earnedScore = 0;

      if (studentAnswer && q.optionsJson) {
        try {
          const options = JSON.parse(q.optionsJson);
          const correctOption = options.find((o: any) => o.isCorrect);
          if (correctOption && correctOption.id === studentAnswer.selectedOption) {
            isCorrect = true;
            earnedScore = q.points;
            totalScore += earnedScore;
          }
        } catch { /* ignore parsing errors */ }
      }

      evaluatedResponses.push({
        questionId: q.id,
        selectedOption: studentAnswer?.selectedOption || null,
        isCorrect,
        score: earnedScore,
      });
    }

    // Save attempt and responses transactionally
    const attempt = await this.prisma.quizAttempt.upsert({
      where: {
        quizId_studentId: {
          quizId,
          studentId: student.id,
        },
      },
      create: {
        quizId,
        studentId: student.id,
        score: totalScore,
      },
      update: {
        score: totalScore,
        submittedAt: new Date(),
      },
    });

    for (const res of evaluatedResponses) {
      await this.prisma.quizQuestionResponse.upsert({
        where: {
          quizAttemptId_questionId: {
            quizAttemptId: attempt.id,
            questionId: res.questionId,
          },
        },
        create: {
          quizAttemptId: attempt.id,
          questionId: res.questionId,
          selectedOption: res.selectedOption,
          isCorrect: res.isCorrect,
          score: res.score,
        },
        update: {
          selectedOption: res.selectedOption,
          isCorrect: res.isCorrect,
          score: res.score,
          evaluatedAt: new Date(),
        },
      });
    }

    return {
      attemptId: attempt.id,
      score: totalScore,
      maxScore: quiz.questions.reduce((acc, q) => acc + q.points, 0),
      responses: evaluatedResponses,
    };
  }

  // ── Rubric-based Assignment Grading ──
  async gradeSubmission(graderId: string, submissionId: string, data: {
    score: number;
    maxScore?: number;
    feedback?: string;
    rubrics?: Record<string, number>;
  }) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      include: { assignment: true },
    });

    if (!submission) throw new NotFoundException('Submission not found');

    const gradeRecord = await this.prisma.submissionGrade.upsert({
      where: { submissionId },
      create: {
        submissionId,
        graderId,
        score: data.score,
        maxScore: data.maxScore || 100.0,
        feedback: data.feedback,
        rubricsJson: JSON.stringify(data.rubrics || {}),
      },
      update: {
        score: data.score,
        maxScore: data.maxScore || 100.0,
        feedback: data.feedback,
        rubricsJson: JSON.stringify(data.rubrics || {}),
        gradedAt: new Date(),
      },
    });

    await this.prisma.submission.update({
      where: { id: submissionId },
      data: {
        grade: `${data.score}/${data.maxScore || 100}`,
        remarks: data.feedback,
        status: 'GRADED',
      },
    });

    return gradeRecord;
  }

  // ── Course Learning Analytics ──
  async getCourseAnalytics(courseOfferingId: string) {
    const [enrollments, assignments, quizzes] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where: { courseOfferingId },
        include: { student: { include: { user: { select: { name: true } } } } },
      }),
      this.prisma.assignment.findMany({
        where: { courseOfferingId },
        include: { submissions: true },
      }),
      this.prisma.quiz.findMany({
        where: { courseOfferingId },
        include: { attempts: true },
      }),
    ]);

    const totalStudents = enrollments.length;
    const avgProgress = totalStudents > 0
      ? enrollments.reduce((acc, e) => acc + e.progressPercent, 0) / totalStudents
      : 0;

    const assignmentStats = assignments.map((a) => ({
      title: a.title,
      totalSubmissions: a.submissions.length,
      submissionRate: totalStudents > 0 ? (a.submissions.length / totalStudents) * 100 : 0,
    }));

    const quizStats = quizzes.map((q) => {
      const attempts = q.attempts.filter((att) => att.score !== null);
      const avgScore = attempts.length > 0
        ? attempts.reduce((acc, att) => acc + (att.score || 0), 0) / attempts.length
        : 0;
      return {
        title: q.title,
        totalAttempts: attempts.length,
        averageScore: Math.round(avgScore * 10) / 10,
      };
    });

    return {
      totalStudents,
      averageProgress: Math.round(avgProgress),
      assignmentStats,
      quizStats,
    };
  }
}
