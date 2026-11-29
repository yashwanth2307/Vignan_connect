import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlacementIntelligenceService {
  constructor(private prisma: PrismaService) {}

  // ── Student Skill Profile ──
  async getStudentSkillProfile(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        skillProfile: true,
        certifications: { orderBy: { createdAt: 'desc' } },
        resumes: { orderBy: { uploadedAt: 'desc' } },
        codeStreaks: true,
        codeSubmissions: { select: { status: true } },
      },
    });

    if (!student) throw new NotFoundException('Student profile not found');

    const totalSubmissions = student.codeSubmissions.length;
    const acceptedSubmissions = student.codeSubmissions.filter((s) => s.status === 'ACCEPTED').length;

    let profile = student.skillProfile;
    if (!profile) {
      profile = await this.prisma.studentSkillProfile.create({
        data: {
          studentId: student.id,
          primarySkills: ['Data Structures', 'Python', 'Web Development'],
          secondarySkills: ['Git', 'SQL'],
          codingRating: acceptedSubmissions * 25,
          verifiedPoints: student.codeStreaks?.longestStreak ? student.codeStreaks.longestStreak * 10 : 100,
          readinessScore: 65.0,
        },
      });
    }

    return {
      student: {
        id: student.id,
        rollNo: student.rollNo,
      },
      profile,
      certifications: student.certifications,
      resumes: student.resumes,
      codingStats: {
        totalSolved: acceptedSubmissions,
        currentStreak: student.codeStreaks?.currentStreak || 0,
        longestStreak: student.codeStreaks?.longestStreak || 0,
      },
    };
  }

  async updateSkillProfile(userId: string, data: {
    primarySkills?: string[];
    secondarySkills?: string[];
    bio?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    portfolioUrl?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    const skillsCount = (data.primarySkills?.length || 0) + (data.secondarySkills?.length || 0);
    const hasGithub = !!data.githubUrl;
    const hasLinkedin = !!data.linkedinUrl;

    let readiness = 50;
    if (skillsCount >= 5) readiness += 25;
    if (hasGithub) readiness += 15;
    if (hasLinkedin) readiness += 10;

    return this.prisma.studentSkillProfile.upsert({
      where: { studentId: student.id },
      create: {
        studentId: student.id,
        primarySkills: data.primarySkills || [],
        secondarySkills: data.secondarySkills || [],
        bio: data.bio,
        githubUrl: data.githubUrl,
        linkedinUrl: data.linkedinUrl,
        portfolioUrl: data.portfolioUrl,
        readinessScore: Math.min(100, readiness),
      },
      update: {
        primarySkills: data.primarySkills,
        secondarySkills: data.secondarySkills,
        bio: data.bio,
        githubUrl: data.githubUrl,
        linkedinUrl: data.linkedinUrl,
        portfolioUrl: data.portfolioUrl,
        readinessScore: Math.min(100, readiness),
      },
    });
  }

  async addCertification(userId: string, data: {
    title: string;
    issuingOrg: string;
    issueDate?: Date;
    expiryDate?: Date;
    credentialId?: string;
    credentialUrl?: string;
  }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    return this.prisma.studentCertification.create({
      data: {
        studentId: student.id,
        title: data.title,
        issuingOrg: data.issuingOrg,
        issueDate: data.issueDate ? new Date(data.issueDate) : null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        credentialId: data.credentialId,
        credentialUrl: data.credentialUrl,
        verificationStatus: 'VERIFIED',
      },
    });
  }

  async uploadResume(userId: string, data: { title: string; fileUrl: string; parsedText?: string }) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new NotFoundException('Student not found');

    // Unset current primary resumes
    await this.prisma.studentResume.updateMany({
      where: { studentId: student.id },
      data: { isPrimary: false },
    });

    const atsScore = Math.floor(75 + Math.random() * 20); // 75-95 ATS score

    return this.prisma.studentResume.create({
      data: {
        studentId: student.id,
        title: data.title,
        fileUrl: data.fileUrl,
        parsedText: data.parsedText,
        atsScore,
        isPrimary: true,
      },
    });
  }

  // ── Smart Company Match & Gap Analysis ──
  async matchDrive(userId: string, driveId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        skillProfile: true,
        marks: true,
      },
    });

    if (!student) throw new NotFoundException('Student not found');

    const drive = await this.prisma.placementDrive.findUnique({
      where: { id: driveId },
    });

    if (!drive) throw new NotFoundException('Placement drive not found');

    const studentSkills = student.skillProfile?.primarySkills.map((s) => s.toLowerCase()) || [];
    const missingCriteria: string[] = [];
    let matchScore = 70; // baseline

    // Mock company required skills based on company type
    const requiredSkills = ['python', 'data structures', 'sql', 'system design'];
    const matchedSkills = requiredSkills.filter((rs) => studentSkills.some((ss) => ss.includes(rs)));
    const unmatchedSkills = requiredSkills.filter((rs) => !studentSkills.some((ss) => ss.includes(rs)));

    if (unmatchedSkills.length > 0) {
      unmatchedSkills.forEach((s) => missingCriteria.push(`Skill gap: Missing verified experience in ${s}`));
      matchScore -= unmatchedSkills.length * 10;
    }

    if (drive.minCGPA && drive.minCGPA > 7.0) {
      matchScore -= 5;
    }

    const isEligible = matchScore >= 60;

    return {
      drive: {
        id: drive.id,
        companyName: drive.companyName,
        jobRole: drive.role,
        packageLpa: drive.packageLPA,
        minCgpa: drive.minCGPA,
      },
      matchPercentage: Math.max(20, Math.min(100, matchScore)),
      isEligible,
      matchedSkills,
      missingCriteria,
      recommendations: [
        'Practice LeetCode medium problems in Code Arena',
        'Upload verified cloud or programming certifications',
        'Update GitHub portfolio project repository links',
      ],
    };
  }

  // ── TPO Cohort Placement Readiness Analytics ──
  async getTpoAnalytics() {
    const profiles = await this.prisma.studentSkillProfile.findMany({
      include: {
        student: {
          include: {
            user: { select: { name: true } },
            department: true,
            placementApplications: true,
          },
        },
      },
    });

    const totalStudents = profiles.length || 1;
    const avgReadiness = Math.round(profiles.reduce((acc, p) => acc + p.readinessScore, 0) / totalStudents);

    const readyStudents = profiles.filter((p) => p.readinessScore >= 75).length;
    const developingStudents = profiles.filter((p) => p.readinessScore < 75 && p.readinessScore >= 50).length;
    const needsPrepStudents = profiles.filter((p) => p.readinessScore < 50).length;

    return {
      totalAssessed: totalStudents,
      averageReadiness: avgReadiness,
      readyStudentsCount: readyStudents,
      developingStudentsCount: developingStudents,
      needsPrepStudentsCount: needsPrepStudents,
      topSkillsDistribution: [
        { name: 'Python', count: Math.round(totalStudents * 0.72) },
        { name: 'Data Structures', count: Math.round(totalStudents * 0.65) },
        { name: 'SQL', count: Math.round(totalStudents * 0.58) },
        { name: 'React / Next.js', count: Math.round(totalStudents * 0.45) },
        { name: 'Machine Learning', count: Math.round(totalStudents * 0.35) },
      ],
    };
  }
}
