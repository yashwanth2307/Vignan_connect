import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AccreditationService {
  constructor(private prisma: PrismaService) {}

  // ── Frameworks & Criteria ──
  async getFrameworks() {
    const frameworks = await this.prisma.accreditationFramework.findMany({
      include: {
        criteria: {
          include: {
            _count: { select: { evidences: true } },
          },
        },
      },
      orderBy: { year: 'desc' },
    });

    if (frameworks.length === 0) {
      // Seed researched NAAC (Criteria 1-7) & NBA frameworks if empty
      const naac = await this.prisma.accreditationFramework.create({
        data: {
          code: 'NAAC_CYCLE_2',
          name: 'NAAC Institutional Accreditation (7 Criteria)',
          description:
            'National Assessment & Accreditation Council (NAAC) evaluates overall institutional quality across 7 weighted criteria for autonomous colleges.',
          year: 2026,
          criteria: {
            create: [
              {
                code: 'C1 (1.1.1)',
                title: 'Curricular Aspects — Syllabus Revision, CBCS & Electives',
                description:
                  'Measures curriculum design, industry relevance, Outcome-Based Education (OBE) mapping, and student/employer feedback.',
                weightage: 15,
                orderIndex: 1,
              },
              {
                code: 'C2 (2.3.1)',
                title: 'Teaching-Learning & Evaluation — LMS, ICT & Student-Faculty Ratio',
                description:
                  'Tracks active LMS usage, continuous internal assessments, pass percentages, and mentor-mentee support for slow learners.',
                weightage: 25,
                orderIndex: 2,
              },
              {
                code: 'C3 (3.4.3)',
                title: 'Research, Innovations & Extension — Scopus/SCI Papers, Patents & FDPs',
                description:
                  'Directly fed by Faculty & HOD publications, patents, research grants, and faculty certifications. Key driver for NAAC & NIRF RP score.',
                weightage: 20,
                orderIndex: 3,
              },
              {
                code: 'C4 (4.1.1)',
                title: 'Infrastructure & Learning Resources — Library, Labs & Digital Campus',
                description:
                  'Evaluates physical/digital library holdings, lab equipment, Wi-Fi/ERP infrastructure, and IT maintenance.',
                weightage: 10,
                orderIndex: 4,
              },
              {
                code: 'C5 (5.2.1)',
                title: 'Student Support & Progression — Placements, Internships & Clubs',
                description:
                  'Measures campus placement percentage, internships, higher-education progression, scholarships, and club/hackathon achievements.',
                weightage: 15,
                orderIndex: 5,
              },
              {
                code: 'C6 (6.3.3)',
                title: 'Governance, Leadership & Management — Faculty FDPs & Appraisals',
                description:
                  'Tracks faculty development programs (FDPs), professional certifications, e-governance workflows, and internal quality audits (IQAC).',
                weightage: 10,
                orderIndex: 6,
              },
              {
                code: 'C7 (7.1.1)',
                title: 'Institutional Values & Best Practices — Inclusivity & Green Campus',
                description:
                  'Captures institutional best practices, green initiatives, code of ethics, and community outreach.',
                weightage: 5,
                orderIndex: 7,
              },
            ],
          },
        },
        include: { criteria: true },
      });
      const nba = await this.prisma.accreditationFramework.create({
        data: {
          code: 'NBA_OBE_2026',
          name: 'NBA Program Accreditation (Outcome-Based Education)',
          description:
            'National Board of Accreditation (NBA) evaluates individual B.Tech/M.Tech engineering programs on CO-PO attainment, FSR, and faculty research.',
          year: 2026,
          criteria: {
            create: [
              {
                code: 'NBA-C3',
                title: 'Course Outcomes (CO) & Program Outcomes (PO) Attainment',
                description: 'Direct & indirect attainment via internal exams, quizzes, and semester results.',
                weightage: 35,
                orderIndex: 1,
              },
              {
                code: 'NBA-C5',
                title: 'Faculty Information & Contributions (FSR, PhD, Publications, Patents)',
                description: 'Evaluates Student-Faculty Ratio (15:1 target), faculty retention, and Scopus/SCI research output.',
                weightage: 35,
                orderIndex: 2,
              },
              {
                code: 'NBA-C4',
                title: 'Students Performance — Placement, Internships & Success Rate',
                description: 'Measures on-time graduation rate, campus placements, and industry internships.',
                weightage: 30,
                orderIndex: 3,
              },
            ],
          },
        },
        include: { criteria: true },
      });
      return [naac, nba];
    }

    return frameworks;
  }

  async createFramework(data: {
    code: string;
    name: string;
    description?: string;
    year: number;
    criteria: Array<{ code: string; title: string; weightage?: number; orderIndex?: number }>;
  }) {
    return this.prisma.accreditationFramework.create({
      data: {
        code: data.code,
        name: data.name,
        description: data.description,
        year: data.year,
        criteria: {
          create: data.criteria.map((c, i) => ({
            code: c.code,
            title: c.title,
            weightage: c.weightage || 0,
            orderIndex: c.orderIndex || i + 1,
          })),
        },
      },
      include: { criteria: true },
    });
  }

  // ── Evidence Upload & Repository ──
  async uploadEvidence(userId: string, criteriaId: string, data: {
    title: string;
    description?: string;
    documentUrl: string;
    academicYear: string;
    departmentId?: string;
    metricValue?: number;
  }) {
    return this.prisma.accreditationEvidence.create({
      data: {
        criteriaId,
        title: data.title,
        description: data.description,
        documentUrl: data.documentUrl,
        academicYear: data.academicYear,
        departmentId: data.departmentId,
        metricValue: data.metricValue,
        uploadedById: userId,
        status: 'VERIFIED',
      },
    });
  }

  // ── Faculty & HOD Publications, Research & Certificates ──
  async getPublications(departmentId?: string, mineUserId?: string) {
    const where: any = {};
    if (departmentId) where.faculty = { departmentId };
    if (mineUserId) {
      const fac = await this.prisma.faculty.findUnique({ where: { userId: mineUserId } });
      if (!fac) return [];
      where.facultyId = fac.id;
    }

    return this.prisma.facultyPublication.findMany({
      where,
      include: {
        faculty: {
          include: {
            user: { select: { name: true, email: true, role: true } },
            department: true,
          },
        },
      },
      orderBy: [{ publicationDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async addPublication(userId: string, data: {
    title: string;
    journalOrConfName: string;
    publicationType?: string;
    doiOrUrl?: string;
    indexedIn?: string;
    publicationDate?: Date;
    citationCount?: number;
    documentUrl?: string;
  }) {
    const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
    if (!faculty) throw new NotFoundException('Faculty/HOD profile not found');

    return this.prisma.facultyPublication.create({
      data: {
        facultyId: faculty.id,
        title: data.title,
        journalOrConfName: data.journalOrConfName,
        publicationType: data.publicationType || 'JOURNAL',
        doiOrUrl: data.doiOrUrl,
        indexedIn: data.indexedIn || 'SCOPUS',
        publicationDate: data.publicationDate ? new Date(data.publicationDate) : new Date(),
        citationCount: Number(data.citationCount) || 0,
        documentUrl: data.documentUrl,
      },
      include: {
        faculty: {
          include: {
            user: { select: { name: true, role: true } },
            department: true,
          },
        },
      },
    });
  }

  async deletePublication(id: string, userId: string, role: string) {
    const pub = await this.prisma.facultyPublication.findUnique({
      where: { id },
      include: { faculty: true },
    });
    if (!pub) throw new NotFoundException('Publication record not found');
    if (role !== 'ADMIN' && role !== 'HOD' && pub.faculty.userId !== userId) {
      throw new NotFoundException('You can only delete your own publications');
    }
    await this.prisma.facultyPublication.delete({ where: { id } });
    return { message: 'Publication removed' };
  }

  // ── Executive Metrics Summary (NAAC/NBA/NIRF Ready) ──
  async getMetricsSummary(departmentId?: string) {
    const pubWhere: any = departmentId ? { faculty: { departmentId } } : {};
    const [
      allPublications,
      totalFaculty,
      totalStudents,
      placedStudents,
      evidencesCount,
    ] = await Promise.all([
      this.prisma.facultyPublication.findMany({
        where: pubWhere,
        include: { faculty: { include: { department: true } } },
      }),
      this.prisma.faculty.count({ where: departmentId ? { departmentId } : {} }),
      this.prisma.student.count({ where: departmentId ? { departmentId } : {} }),
      this.prisma.placementApplication.count({ where: { status: 'OFFERED' } }),
      this.prisma.accreditationEvidence.count(),
    ]);

    const totalPublications = allPublications.length;
    const scopusCount = allPublications.filter((p) => p.indexedIn === 'SCOPUS').length;
    const sciCount = allPublications.filter((p) => p.indexedIn === 'SCI' || p.indexedIn === 'WEB_OF_SCIENCE').length;
    const patentsCount = allPublications.filter((p) => p.publicationType === 'PATENT').length;
    const certificatesCount = allPublications.filter(
      (p) => p.publicationType === 'CERTIFICATE' || p.publicationType === 'FDP' || p.publicationType === 'WORKSHOP',
    ).length;
    const totalCitations = allPublications.reduce((sum, p) => sum + (p.citationCount || 0), 0);

    const deptMap = new Map<string, { code: string; name: string; total: number; scopus: number; patents: number; certificates: number }>();
    for (const p of allPublications) {
      const d = p.faculty?.department;
      if (!d) continue;
      if (!deptMap.has(d.id)) {
        deptMap.set(d.id, { code: d.code, name: d.name, total: 0, scopus: 0, patents: 0, certificates: 0 });
      }
      const entry = deptMap.get(d.id)!;
      entry.total += 1;
      if (p.indexedIn === 'SCOPUS') entry.scopus += 1;
      if (p.publicationType === 'PATENT') entry.patents += 1;
      if (p.publicationType === 'CERTIFICATE' || p.publicationType === 'FDP') entry.certificates += 1;
    }

    const studentFacultyRatio = totalFaculty > 0 ? Math.round((totalStudents / totalFaculty) * 10) / 10 : 0;
    const placementRate = totalStudents > 0 ? Math.min(100, Math.round((placedStudents / Math.max(1, totalStudents / 4)) * 100)) : 0;
    const readinessScore = Math.min(
      100,
      Math.round(
        Math.min(35, totalPublications * 3) +
          Math.min(25, evidencesCount * 5) +
          Math.min(20, placementRate * 0.2) +
          (totalFaculty > 0 && studentFacultyRatio <= 20 ? 20 : 10),
      ),
    );

    return {
      academicYear: '2026-2027',
      totalPublications,
      scopusCount,
      sciCount,
      patentsCount,
      certificatesCount,
      totalCitations,
      totalFaculty,
      totalStudents,
      evidencesCount,
      studentFacultyRatio: totalFaculty > 0 ? `${studentFacultyRatio}:1` : 'N/A',
      placementRate,
      nirfReadinessIndex: `${readinessScore} / 100`,
      naacCycleGrade: readinessScore >= 80 ? 'A+' : readinessScore >= 65 ? 'A' : 'B++',
      byDepartment: Array.from(deptMap.values()),
    };
  }
}
