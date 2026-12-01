import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PdfIntegrityService } from '../groups/pdf-integrity.service';
import * as path from 'path';

@Injectable()
export class AssignmentsService {
  constructor(
    private prisma: PrismaService,
    private pdfIntegrity: PdfIntegrityService,
  ) {}

  // Faculty: Create assignment
  async create(data: {
    courseOfferingId: string;
    title: string;
    description?: string;
    dueAt: string;
    createdById: string;
  }) {
    return this.prisma.assignment.create({
      data: {
        courseOfferingId: data.courseOfferingId,
        title: data.title,
        description: data.description,
        dueAt: new Date(data.dueAt),
        createdById: data.createdById,
      },
      include: { courseOffering: { include: { subject: true, section: true } } },
    });
  }

  // List assignments by course offering
  async findByCourseOffering(courseOfferingId: string) {
    return this.prisma.assignment.findMany({
      where: { courseOfferingId },
      include: {
        submissions: {
          include: { student: { include: { user: { select: { name: true, email: true } } } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Student: Get my assignments for current semester/section
  async getStudentAssignments(userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new ForbiddenException('Not a student');

    const assignments = await this.prisma.assignment.findMany({
      where: {
        courseOffering: {
          sectionId: student.sectionId,
          subject: { semesterNumber: student.currentSemester },
        },
      },
      include: {
        courseOffering: { include: { subject: true } },
        submissions: {
          where: { studentId: student.id },
        },
      },
      orderBy: { dueAt: 'asc' },
    });

    return assignments.map((a) => {
      const mySubmission = a.submissions[0] || null;
      return {
        ...a,
        mySubmission,
      };
    });
  }

  // Student: Submit or Resubmit assignment (PDF format + AI/handwriting integrity check)
  async submitAssignment(
    assignmentId: string,
    fileUrl: string,
    userId: string,
  ) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new ForbiddenException('Not a student');

    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    let fileHash: string | null = null;
    let pdfFingerprintJson: string | null = null;
    let extractedText = '';

    if (fileUrl.startsWith('/uploads/')) {
      const diskPath = path.join(process.cwd(), fileUrl.replace(/^\//, ''));
      const pdfInfo = this.pdfIntegrity.extractPdfInfo({ filePath: diskPath });
      fileHash = pdfInfo.fileHash;
      pdfFingerprintJson = pdfInfo.fingerprintJson;
      extractedText = pdfInfo.extractedText;
    }

    const existing = await this.prisma.submission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: student.id,
        },
      },
    });

    const saved = existing
      ? await this.prisma.submission.update({
          where: { id: existing.id },
          data: {
            fileUrl,
            fileHash,
            pdfFingerprint: pdfFingerprintJson,
            submittedAt: new Date(),
            isFlagged: false,
            needsReview: false,
            status: 'RESUBMITTED',
          },
        })
      : await this.prisma.submission.create({
          data: {
            assignmentId,
            studentId: student.id,
            fileUrl,
            fileHash,
            pdfFingerprint: pdfFingerprintJson,
            status: 'SUBMITTED',
          },
        });

    // Evaluate AI & same-handwriting/duplicate integrity across cohort
    const allSubs = await this.prisma.submission.findMany({
      where: { assignmentId },
      include: { student: { select: { id: true, rollNo: true, user: { select: { name: true } } } } },
    });

    const cohort = await this.pdfIntegrity.evaluateCohort(
      allSubs.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        studentName: s.student.user.name,
        studentRollNumber: s.student.rollNo,
        fileUrl: s.fileUrl,
        fileHash: s.fileHash,
        extractedText: s.id === saved.id ? extractedText : '',
        content: '',
        pdfFingerprint: s.pdfFingerprint,
        status: s.status,
      })),
    );

    for (const item of cohort) {
      await this.prisma.submission.update({
        where: { id: item.submissionId },
        data: {
          aiGeneratedScore: item.aiGeneratedScore,
          handwritingScore: item.handwritingScore,
          similarityScore: item.similarityScore,
          integrityStatus: item.integrityStatus,
          integritySummary: item.integritySummary,
          needsReview: item.needsReview,
          isFlagged: item.needsReview,
        },
      });
    }

    return this.prisma.submission.findUnique({ where: { id: saved.id } });
  }

  // Faculty: Flag submission for resubmission with remarks
  async flagSubmission(
    submissionId: string,
    remarks: string,
    userId: string,
  ) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    return this.prisma.submission.update({
      where: { id: submissionId },
      data: {
        isFlagged: true,
        remarks,
        status: 'RESUBMISSION_REQUESTED',
      },
    });
  }

  // Faculty: Grade submission
  async gradeSubmission(
    submissionId: string,
    grade: string,
    userId: string,
  ) {
    return this.prisma.submission.update({
      where: { id: submissionId },
      data: {
        grade,
        status: 'GRADED',
        isFlagged: false,
      },
    });
  }
}
