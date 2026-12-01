import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhooks/webhook.service';
import { PdfIntegrityService } from './pdf-integrity.service';
import * as path from 'path';

@Injectable()
export class GroupsService {
  constructor(
    private prisma: PrismaService,
    private webhooks: WebhookService,
    private pdfIntegrity: PdfIntegrityService,
  ) {}

  // ── Group CRUD ──

  async createGroup(
    dto: {
      name: string;
      description?: string;
      courseOfferingId?: string;
    },
    userId: string,
  ) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty)
      throw new ForbiddenException('Only faculty can create groups');

    return this.prisma.group.create({
      data: {
        name: dto.name,
        description: dto.description,
        facultyId: faculty.id,
        courseOfferingId: dto.courseOfferingId,
      },
      include: {
        faculty: { include: { user: { select: { name: true, email: true } } } },
        _count: { select: { members: true } },
      },
    });
  }

  async getMyGroups(userId: string, role: string) {
    if (role === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
      });
      if (!student) throw new NotFoundException('Student profile not found');

      return this.prisma.group.findMany({
        where: {
          isActive: true,
          members: { some: { studentId: student.id } },
        },
        include: {
          faculty: { include: { user: { select: { name: true } } } },
          courseOffering: { include: { subject: true } },
          _count: {
            select: { members: true, messages: true, assignments: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });
    }

    // Faculty / HOD
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty profile not found');

    return this.prisma.group.findMany({
      where: { facultyId: faculty.id },
      include: {
        courseOffering: { include: { subject: true, section: true } },
        _count: {
          select: { members: true, messages: true, assignments: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getGroupById(groupId: string) {
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        faculty: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        courseOffering: { include: { subject: true, section: true } },
        members: {
          include: {
            student: {
              include: { user: { select: { name: true, email: true } } },
            },
          },
          orderBy: { joinedAt: 'desc' },
        },
        _count: { select: { messages: true, assignments: true } },
      },
    });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  async updateGroup(
    groupId: string,
    dto: { name?: string; description?: string; isActive?: boolean },
    userId: string,
  ) {
    await this.verifyGroupOwner(groupId, userId);
    return this.prisma.group.update({
      where: { id: groupId },
      data: dto,
    });
  }

  async deleteGroup(groupId: string, userId: string) {
    await this.verifyGroupOwner(groupId, userId);
    return this.prisma.group.delete({ where: { id: groupId } });
  }

  // ── Members ──

  async addMembers(groupId: string, studentIds: string[], userId: string) {
    await this.verifyGroupOwner(groupId, userId);

    const results: any[] = [];
    const errors: any[] = [];

    for (const studentId of studentIds) {
      try {
        const student = await this.prisma.student.findUnique({
          where: { id: studentId },
        });
        if (!student) {
          errors.push({ studentId, error: 'Student not found' });
          continue;
        }
        await this.prisma.groupMember.create({
          data: { groupId, studentId },
        });
        results.push({ studentId, status: 'added' });
      } catch (err: any) {
        if (err.code === 'P2002') {
          errors.push({ studentId, error: 'Already a member' });
        } else {
          errors.push({ studentId, error: err.message });
        }
      }
    }

    return { added: results.length, failed: errors.length, results, errors };
  }

  async addSectionToGroup(groupId: string, sectionId: string, userId: string) {
    await this.verifyGroupOwner(groupId, userId);

    const students = await this.prisma.student.findMany({
      where: { sectionId },
      select: { id: true },
    });

    const studentIds = students.map((s) => s.id);
    return this.addMembers(groupId, studentIds, userId);
  }

  async removeMember(groupId: string, studentId: string, userId: string) {
    await this.verifyGroupOwner(groupId, userId);
    return this.prisma.groupMember.delete({
      where: { groupId_studentId: { groupId, studentId } },
    });
  }

  // ── Messages ──

  async sendMessage(groupId: string, content: string, userId: string) {
    // Verify user is a member or the group's faculty
    await this.verifyGroupAccess(groupId, userId);

    return this.prisma.groupMessage.create({
      data: { groupId, senderId: userId, content },
      include: {
        sender: { select: { id: true, name: true, role: true } },
      },
    });
  }

  async getMessages(
    groupId: string,
    userId: string,
    cursor?: string,
    limit = 50,
  ) {
    await this.verifyGroupAccess(groupId, userId);

    return this.prisma.groupMessage.findMany({
      where: { groupId },
      include: {
        sender: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
  }

  // ── Assignments ──

  async createAssignment(
    groupId: string,
    dto: {
      title: string;
      description: string;
      dueAt: string;
      maxPoints?: number;
    },
    userId: string,
  ) {
    await this.verifyGroupOwner(groupId, userId);

    const assignment = await this.prisma.groupAssignment.create({
      data: {
        groupId,
        title: dto.title,
        description: dto.description,
        dueAt: new Date(dto.dueAt),
        maxPoints: dto.maxPoints || 10,
      },
      include: {
        _count: { select: { submissions: true } },
      },
    });

    // Get group + faculty name for notification
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { faculty: { include: { user: { select: { name: true } } } } },
    });
    // Fire-and-forget notification
    this.webhooks.assignmentPosted(
      assignment, group, group?.faculty?.user?.name || 'Faculty',
    ).catch(e => console.error('Assignment notification error:', e));

    return assignment;
  }

  async getGroupAssignments(groupId: string, userId: string) {
    await this.verifyGroupAccess(groupId, userId);

    return this.prisma.groupAssignment.findMany({
      where: { groupId },
      include: {
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAssignmentDetail(assignmentId: string, userId: string) {
    const assignment = await this.prisma.groupAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        group: {
          include: {
            faculty: true,
            _count: { select: { members: true } },
          },
        },
        submissions: {
          include: {
            student: {
              select: {
                id: true,
                rollNo: true,
                user: { select: { name: true, email: true } },
              },
            },
          },
          orderBy: [{ needsReview: 'desc' }, { submittedAt: 'desc' }],
        },
        _count: { select: { submissions: true } },
      },
    });

    if (!assignment) throw new NotFoundException('Assignment not found');
    await this.verifyGroupAccess(assignment.groupId, userId);
    return assignment;
  }

  // ── Submissions ──

  async submitAssignment(
    assignmentId: string,
    dto: {
      content?: string;
      fileUrl?: string;
    },
    userId: string,
    file?: Express.Multer.File,
  ) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new ForbiddenException('Only students can submit');

    const assignment = await this.prisma.groupAssignment.findUnique({
      where: { id: assignmentId },
      include: { group: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    // Check if student is a group member
    const isMember = await this.prisma.groupMember.findUnique({
      where: {
        groupId_studentId: {
          groupId: assignment.groupId,
          studentId: student.id,
        },
      },
    });
    if (!isMember)
      throw new ForbiddenException('You are not a member of this group');

    // Check due date
    if (new Date() > assignment.dueAt) {
      throw new BadRequestException(
        'Assignment submission deadline has passed',
      );
    }

    // Strictly enforce PDF submission (.pdf file upload or verified .pdf link)
    const rawUrl = (dto.fileUrl || '').trim();
    if (!file && (!rawUrl || !rawUrl.toLowerCase().split('?')[0].endsWith('.pdf'))) {
      throw new BadRequestException(
        'Assignments must be submitted in PDF (.pdf) format.',
      );
    }

    let resolvedFileUrl = rawUrl;
    let fileHash: string | null = null;
    let extractedText = '';
    let pdfFingerprintJson: string | null = null;

    if (file) {
      const diskPath = file.path || path.join(process.cwd(), 'uploads', 'assignments', file.filename);
      try {
        const pdfInfo = this.pdfIntegrity.extractPdfInfo({
          filePath: diskPath,
          originalName: file.originalname,
        });
        fileHash = pdfInfo.fileHash;
        extractedText = pdfInfo.extractedText;
        pdfFingerprintJson = pdfInfo.fingerprintJson;
        resolvedFileUrl = `/uploads/assignments/${file.filename}`;
      } catch (err) {
        try {
          const fs = require('fs');
          if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
        } catch { /* ignore cleanup */ }
        throw err;
      }
    }

    const noteContent =
      (dto.content || '').trim() ||
      (extractedText
        ? extractedText.slice(0, 500)
        : `Submitted PDF: ${file?.originalname || 'assignment.pdf'}`);

    // Create or update submission
    const existing = await this.prisma.groupSubmission.findUnique({
      where: {
        assignmentId_studentId: { assignmentId, studentId: student.id },
      },
    });

    const saved = existing
      ? await this.prisma.groupSubmission.update({
          where: { id: existing.id },
          data: {
            content: noteContent,
            fileUrl: resolvedFileUrl,
            fileHash,
            extractedText,
            pdfFingerprint: pdfFingerprintJson,
            status: 'SUBMITTED',
            submittedAt: new Date(),
            similarityScore: null,
            aiGeneratedScore: null,
            handwritingScore: null,
            integrityStatus: 'PENDING',
            integritySummary: null,
            needsReview: false,
            similarToId: null,
          },
        })
      : await this.prisma.groupSubmission.create({
          data: {
            assignmentId,
            studentId: student.id,
            content: noteContent,
            fileUrl: resolvedFileUrl,
            fileHash,
            extractedText,
            pdfFingerprint: pdfFingerprintJson,
          },
        });

    // Automatically run AI-generated, duplicate, and same-handwriting scan & mark suspicious submissions for review
    await this.evaluateAndPersistIntegrity(assignmentId);

    return this.prisma.groupSubmission.findUnique({
      where: { id: saved.id },
      include: { assignment: true },
    });
  }

  async getMySubmission(assignmentId: string, userId: string) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.groupSubmission.findUnique({
      where: {
        assignmentId_studentId: { assignmentId, studentId: student.id },
      },
      include: {
        assignment: true,
      },
    });
  }

  // ── AI, Handwriting & Plagiarism Detection ──

  async runPlagiarismCheck(assignmentId: string, userId: string) {
    const assignment = await this.prisma.groupAssignment.findUnique({
      where: { id: assignmentId },
      include: { group: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    // Verify faculty ownership
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty || assignment.group.facultyId !== faculty.id) {
      throw new ForbiddenException(
        'Only the group faculty can run plagiarism checks',
      );
    }

    const evaluation = await this.evaluateAndPersistIntegrity(assignmentId);
    if (evaluation.totalSubmissions === 0) {
      return {
        message: 'No submissions available yet to analyze',
        totalSubmissions: 0,
        flagged: 0,
        flaggedForReview: 0,
        clean: 0,
        results: [],
      };
    }

    return evaluation;
  }

  private async evaluateAndPersistIntegrity(assignmentId: string) {
    const submissions = await this.prisma.groupSubmission.findMany({
      where: { assignmentId },
      include: {
        student: {
          select: {
            id: true,
            rollNo: true,
            user: { select: { name: true } },
          },
        },
      },
    });

    if (submissions.length === 0) {
      return {
        totalSubmissions: 0,
        flagged: 0,
        flaggedForReview: 0,
        clean: 0,
        results: [],
      };
    }

    const evaluated = await this.pdfIntegrity.evaluateCohort(
      submissions.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        studentName: s.student.user.name,
        studentRollNumber: s.student.rollNo,
        fileUrl: s.fileUrl,
        fileHash: s.fileHash,
        extractedText: s.extractedText,
        content: s.content,
        pdfFingerprint: s.pdfFingerprint,
        aiGeneratedScore: null,
        status: s.status,
      })),
    );

    for (const item of evaluated) {
      const existing = submissions.find((s) => s.id === item.submissionId);
      const keepVerified = existing?.status === 'VERIFIED';

      await this.prisma.groupSubmission.update({
        where: { id: item.submissionId },
        data: {
          aiGeneratedScore: item.aiGeneratedScore,
          handwritingScore: item.handwritingScore,
          similarityScore: item.similarityScore,
          similarToId: item.similarToId,
          needsReview: keepVerified ? false : item.needsReview,
          integrityStatus: keepVerified ? 'REVIEW_APPROVED' : item.integrityStatus,
          integritySummary: item.integritySummary,
          status: keepVerified ? 'VERIFIED' : item.status,
        },
      });
    }

    return {
      totalSubmissions: evaluated.length,
      flagged: evaluated.filter((r) => r.needsReview || r.status === 'FLAGGED').length,
      flaggedForReview: evaluated.filter((r) => r.needsReview).length,
      clean: evaluated.filter((r) => !r.needsReview && r.status !== 'FLAGGED').length,
      results: evaluated.sort(
        (a, b) =>
          Math.max(b.similarityScore, b.aiGeneratedScore, b.handwritingScore) -
          Math.max(a.similarityScore, a.aiGeneratedScore, a.handwritingScore),
      ),
    };
  }

  // ── Faculty Review & V-Points ──

  async reviewSubmission(
    submissionId: string,
    dto: {
      status: 'VERIFIED' | 'FLAGGED';
      vPointsAwarded?: number;
      facultyRemarks?: string;
    },
    userId: string,
  ) {
    const submission = await this.prisma.groupSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: { include: { group: true } },
        student: true,
      },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty || submission.assignment.group.facultyId !== faculty.id) {
      throw new ForbiddenException(
        'Only the group faculty can review submissions',
      );
    }

    const vPoints =
      dto.status === 'VERIFIED'
        ? dto.vPointsAwarded || submission.assignment.maxPoints
        : 0;

    // Update submission
    const updated = await this.prisma.groupSubmission.update({
      where: { id: submissionId },
      data: {
        status: dto.status,
        needsReview: dto.status === 'FLAGGED',
        integrityStatus: dto.status === 'VERIFIED' ? 'REVIEW_APPROVED' : submission.integrityStatus || 'FLAGGED_MANUAL',
        vPointsAwarded: vPoints,
        facultyRemarks: dto.facultyRemarks,
        reviewedAt: new Date(),
      },
      include: {
        student: { include: { user: { select: { name: true, email: true } } } },
      },
    });

    // Award V-Points to student's points ledger if verified
    if (dto.status === 'VERIFIED' && vPoints > 0) {
      await this.prisma.pointsLedger.create({
        data: {
          studentId: submission.studentId,
          points: vPoints,
          reason: `Assignment verified: ${submission.assignment.title}`,
        },
      });
    }

    // Fire-and-forget review notification
    this.webhooks.assignmentReviewed({
      studentName: updated.student.user.name,
      studentEmail: updated.student.user.email,
      assignmentTitle: submission.assignment.title,
      status: dto.status,
      vPointsAwarded: vPoints,
      facultyRemarks: dto.facultyRemarks,
    }).catch(e => console.error('Review notification error:', e));

    return updated;
  }

  async getSubmissionStats(assignmentId: string) {
    const submissions = await this.prisma.groupSubmission.findMany({
      where: { assignmentId },
      include: {
        student: { include: { user: { select: { name: true } } } },
      },
    });

    const totalMembers = await this.prisma.groupAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        group: { include: { _count: { select: { members: true } } } },
      },
    });

    return {
      totalMembers: totalMembers?.group._count.members || 0,
      submitted: submissions.length,
      pending: (totalMembers?.group._count.members || 0) - submissions.length,
      verified: submissions.filter((s) => s.status === 'VERIFIED').length,
      flagged: submissions.filter((s) => s.status === 'FLAGGED').length,
      flaggedForReview: submissions.filter((s) => s.needsReview).length,
      reviewed: submissions.filter((s) => s.status === 'REVIEWED').length,
      totalVPointsAwarded: submissions.reduce(
        (sum, s) => sum + s.vPointsAwarded,
        0,
      ),
    };
  }

  // ── Helpers ──

  private async verifyGroupOwner(groupId: string, userId: string) {
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
    });
    if (!group) throw new NotFoundException('Group not found');

    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty || group.facultyId !== faculty.id) {
      throw new ForbiddenException(
        'Only the group owner can perform this action',
      );
    }

    return group;
  }

  private async verifyGroupAccess(groupId: string, userId: string) {
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { faculty: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    // Faculty who owns the group
    if (group.faculty.userId === userId) return group;

    // Student who is a member
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (student) {
      const membership = await this.prisma.groupMember.findUnique({
        where: { groupId_studentId: { groupId, studentId: student.id } },
      });
      if (membership) return group;
    }

    // Admin can access any group
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.role === 'ADMIN') return group;

    throw new ForbiddenException('You do not have access to this group');
  }
}
