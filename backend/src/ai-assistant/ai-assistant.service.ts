import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface Citation {
  type: string;
  id: string;
  title: string;
  link: string;
}

export interface ProfileReviewResult {
  readinessScore: number;
  strengths: string[];
  skillGaps: string[];
  recommendedCertifications: string[];
  eligibleOpportunities: {
    company: string;
    role: string;
    packageLPA: number;
    matchPercentage: number;
  }[];
  actionableFeedback: string[];
}

export interface GeneratedResumeData {
  header: {
    fullName: string;
    rollNo: string;
    email: string;
    phone: string;
    location: string;
    branch: string;
    headline: string;
    links: {
      github?: string;
      linkedin?: string;
      portfolio?: string;
    };
  };
  professionalSummary: string;
  education: Array<{
    institution: string;
    degree: string;
    period: string;
    scoreLabel: string;
    highlights: string[];
  }>;
  technicalSkills: {
    languages: string[];
    frameworksAndLibraries: string[];
    databasesAndCloud: string[];
    toolsAndCore: string[];
  };
  experience: Array<{
    role: string;
    organization: string;
    period: string;
    type: string;
    bullets: string[];
  }>;
  projects: Array<{
    title: string;
    techStack: string[];
    role?: string;
    githubUrl?: string;
    liveUrl?: string;
    bullets: string[];
  }>;
  certifications: Array<{
    title: string;
    issuingOrg: string;
    issueDate?: string;
    credentialId?: string;
    credentialUrl?: string;
  }>;
  achievementsAndActivity: string[];
  atsAnalysis: {
    score: number;
    strengths: string[];
    improvements: string[];
    keywordsMatched: string[];
  };
  generatedBy: string;
  targetRole: string;
  generatedAt: string;
}

export interface LearningRoadmapResult {
  recommendedTrack: string;
  targetRole: string;
  currentLevelAssessment: string;
  profileStrengthScore: number;
  prioritySkillsToLearn: Array<{
    skill: string;
    priority: 'HIGH' | 'MEDIUM' | 'FOUNDATIONAL';
    reason: string;
    estimatedWeeks: number;
    practiceSteps: string[];
  }>;
  nextCertifications: Array<{
    title: string;
    provider: string;
    whyItHelps: string;
  }>;
  nextProjectsToBuild: Array<{
    title: string;
    techStack: string[];
    outcome: string;
  }>;
  weeklyActionPlan: Array<{
    phase: string;
    focus: string;
    deliverables: string[];
  }>;
  matchingCampusCourses: Array<{
    id: string;
    title: string;
    tags: string;
    description: string;
    enrolled: boolean;
    progressPct: number;
  }>;
  matchingDrives: Array<{
    company: string;
    role: string;
    packageLPA: number;
    matchPercentage: number;
  }>;
  generatedBy: string;
}

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);

  constructor(private prisma: PrismaService) {}

  private resolveLlmConfig(): {
    active: boolean;
    provider: 'gemini' | 'groq' | 'openai' | 'none';
    apiKey: string | null;
    model: string;
  } {
    const explicitProvider = (process.env.AI_PROVIDER || '').toLowerCase();
    const geminiKey = process.env.GEMINI_API_KEY || (explicitProvider === 'gemini' ? process.env.AI_API_KEY : undefined);
    const groqKey = process.env.GROQ_API_KEY || (explicitProvider === 'groq' ? process.env.AI_API_KEY : undefined);
    const openaiKey = process.env.OPENAI_API_KEY || (explicitProvider === 'openai' ? process.env.AI_API_KEY : undefined);
    const genericKey = process.env.AI_API_KEY;

    if (geminiKey) {
      return {
        active: true,
        provider: 'gemini',
        apiKey: geminiKey,
        model: process.env.AI_MODEL || 'gemini-2.5-flash',
      };
    }
    if (groqKey) {
      return {
        active: true,
        provider: 'groq',
        apiKey: groqKey,
        model: process.env.AI_MODEL || 'llama-3.3-70b-versatile',
      };
    }
    if (openaiKey) {
      return {
        active: true,
        provider: 'openai',
        apiKey: openaiKey,
        model: process.env.AI_MODEL || 'gpt-4o-mini',
      };
    }
    if (genericKey) {
      return {
        active: true,
        provider: 'gemini',
        apiKey: genericKey,
        model: process.env.AI_MODEL || 'gemini-2.5-flash',
      };
    }
    return { active: false, provider: 'none', apiKey: null, model: 'campus-rag-engine' };
  }

  // ── Centralized External LLM Caller (Gemini / Groq / OpenAI) ──
  private async callExternalLlm(
    systemPrompt: string,
    userMessage: string,
    options?: {
      jsonMode?: boolean;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      maxTokens?: number;
    },
  ): Promise<{ text: string; provider: string } | null> {
    const cfg = this.resolveLlmConfig();
    if (!cfg.active || !cfg.apiKey) {
      return null;
    }

    const maxTokens = options?.maxTokens || 2048;

    try {
      if (cfg.provider === 'gemini') {
        const modelsToTry = Array.from(new Set([cfg.model, 'gemini-2.5-flash', 'gemini-2.0-flash']));
        const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

        if (options?.history && options.history.length > 0) {
          for (const turn of options.history.slice(-6)) {
            contents.push({
              role: turn.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: turn.content }],
            });
          }
        }
        contents.push({
          role: 'user',
          parts: [{ text: userMessage }],
        });

        for (const model of modelsToTry) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${cfg.apiKey}`;
          const generationConfig: any = {
            temperature: options?.jsonMode ? 0.2 : 0.35,
            maxOutputTokens: maxTokens,
          };
          if (options?.jsonMode) {
            generationConfig.responseMimeType = 'application/json';
          }

          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig,
            }),
          });

          if (res.ok) {
            const json = await res.json();
            const candidate = json.candidates?.[0]?.content?.parts?.[0]?.text;
            if (candidate) {
              return { text: candidate, provider: `gemini:${model}` };
            }
          } else {
            const errText = await res.text();
            this.logger.warn(`Gemini API error (${model}, ${res.status}): ${errText.slice(0, 200)}`);
            if (res.status !== 404) break;
          }
        }
        return null;
      }

      if (cfg.provider === 'groq' || cfg.provider === 'openai') {
        const url =
          cfg.provider === 'groq'
            ? 'https://api.groq.com/openai/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions';

        const messages: Array<{ role: string; content: string }> = [
          { role: 'system', content: systemPrompt },
          ...(options?.history || []).slice(-6),
          { role: 'user', content: userMessage },
        ];

        const bodyPayload: any = {
          model: cfg.model,
          messages,
          temperature: options?.jsonMode ? 0.2 : 0.35,
          max_tokens: maxTokens,
        };
        if (options?.jsonMode) {
          bodyPayload.response_format = { type: 'json_object' };
        }

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify(bodyPayload),
        });

        if (!res.ok) {
          this.logger.warn(`${cfg.provider} API error (${res.status})`);
          return null;
        }

        const json = await res.json();
        const text = json.choices?.[0]?.message?.content;
        return text ? { text, provider: `${cfg.provider}:${cfg.model}` } : null;
      }
    } catch (err: any) {
      this.logger.warn(`LLM invocation failed, using smart campus synthesis: ${err.message}`);
    }

    return null;
  }

  private parseJsonSafely<T>(raw: string): T | null {
    try {
      const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }

  private async safeQuery<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (err: any) {
      this.logger.warn(`Non-fatal AI context query fallback: ${err?.message || err}`);
      return fallback;
    }
  }

  // ── Full Student Activity & Profile Context Loader ──
  private async loadStudentFullContext(userId: string) {
    const baseStudent = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: true,
        department: true,
        regulation: true,
        section: true,
      },
    });

    if (!baseStudent) return null;

    const studentId = baseStudent.id;

    const [
      skillProfile,
      projects,
      certifications,
      experiences,
      achievements,
      codeStreaks,
      codeSubmissions,
      skillEnrollments,
      clubMemberships,
      attendanceRecords,
      marks,
      feeDues,
      activeDrives,
      activeSkillCourses,
      sectionOfferings,
      groupAssignments,
      sectionAssignments,
      busPass,
    ] = await Promise.all([
      this.safeQuery(() => this.prisma.studentSkillProfile.findUnique({ where: { studentId } }), null),
      this.safeQuery(() => this.prisma.studentProject.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } }), []),
      this.safeQuery(() => this.prisma.studentCertification.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } }), []),
      this.safeQuery(() => this.prisma.studentExperience.findMany({ where: { studentId }, orderBy: { startDate: 'desc' } }), []),
      this.safeQuery(() => this.prisma.studentAchievement.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' } }), []),
      this.safeQuery(() => this.prisma.codeStreak.findUnique({ where: { studentId } }), null),
      this.safeQuery(
        () =>
          this.prisma.codeSubmission.findMany({
            where: { studentId, status: 'ACCEPTED' },
            select: { problemId: true, language: true },
          }),
        [],
      ),
      this.safeQuery(() => this.prisma.skillEnrollment.findMany({ where: { studentId }, include: { course: true } }), []),
      this.safeQuery<any[]>(
        () =>
          this.prisma.clubMember.findMany({
            where: { studentId },
            include: { club: { include: { events: { orderBy: { eventDate: 'asc' } } } } },
          }),
        [],
      ),
      this.safeQuery(() => this.prisma.attendanceRecord.findMany({ where: { studentId } }), []),
      this.safeQuery(
        () =>
          this.prisma.marks.findMany({
            where: { studentId, status: 'RELEASED' },
            include: { subject: true, semester: true },
          }),
        [],
      ),
      this.safeQuery(() => this.prisma.feeDues.findMany({ where: { studentId } }), []),
      this.safeQuery(() => this.prisma.placementDrive.findMany({ where: { isActive: true }, orderBy: { packageLPA: 'desc' }, take: 6 }), []),
      this.safeQuery(() => this.prisma.skillCourse.findMany({ where: { isActive: true }, take: 8 }), []),
      this.safeQuery(
        () =>
          this.prisma.courseOffering.findMany({
            where: { sectionId: baseStudent.sectionId },
            include: {
              subject: true,
              faculty: { include: { user: { select: { name: true } } } },
              materials: { orderBy: { createdAt: 'desc' }, take: 20 },
              quizzes: { orderBy: { endsAt: 'asc' }, take: 15 },
            },
          }),
        [],
      ),
      this.safeQuery(
        () =>
          this.prisma.groupAssignment.findMany({
            where: { group: { members: { some: { studentId } } } },
            include: { group: { select: { name: true } } },
            orderBy: { dueAt: 'asc' },
            take: 20,
          }),
        [],
      ),
      this.safeQuery(
        () =>
          this.prisma.assignment.findMany({
            where: { courseOffering: { sectionId: baseStudent.sectionId } },
            include: { courseOffering: { include: { subject: true } } },
            orderBy: { dueAt: 'asc' },
            take: 15,
          }),
        [],
      ),
      this.safeQuery<any>(
        () =>
          (this.prisma as any).busPass.findUnique({
            where: { studentId },
            include: { busRoute: true, busStop: true },
          }),
        null,
      ),
    ]);

    const sectionMaterials = sectionOfferings.flatMap((co) =>
      (co.materials || []).map((m) => ({
        title: m.title,
        fileUrl: m.fileUrl,
        subjectCode: co.subject?.code,
        subjectTitle: co.subject?.title,
        facultyName: co.faculty?.user?.name || 'Allocated Faculty',
        createdAt: m.createdAt,
      })),
    );

    const upcomingDeadlines = [
      ...groupAssignments.map((ga) => ({
        type: 'Group Chat Assignment (PDF)',
        title: ga.title,
        courseOrGroup: ga.group?.name || 'Class Group',
        dueAt: ga.dueAt,
      })),
      ...sectionAssignments.map((sa) => ({
        type: 'Course Assignment (PDF)',
        title: sa.title,
        courseOrGroup: `${sa.courseOffering?.subject?.code || ''} ${sa.courseOffering?.subject?.title || ''}`.trim(),
        dueAt: sa.dueAt,
      })),
      ...sectionOfferings.flatMap((co) =>
        (co.quizzes || []).map((qz) => ({
          type: 'LMS Auto-Quiz',
          title: qz.title,
          courseOrGroup: `${co.subject?.code || ''} ${co.subject?.title || ''}`.trim(),
          dueAt: qz.endsAt,
        })),
      ),
    ]
      .filter((d) => new Date(d.dueAt).getTime() >= Date.now() - 7 * 86400000)
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    const upcomingClubEvents = clubMemberships.flatMap((cm: any) =>
      (cm.club?.events || []).map((ev: any) => ({
        clubName: cm.club?.name,
        title: ev.title,
        date: ev.eventDate || ev.date,
        venue: ev.venue,
      })),
    );

    const student = {
      ...baseStudent,
      skillProfile,
      projects,
      certifications,
      experiences,
      achievements,
      codeStreaks,
      codeSubmissions,
      skillEnrollments,
      clubMemberships,
      attendanceRecords,
      marks,
      feeDues,
      busPass,
    };

    const totalAtt = attendanceRecords.length;
    const presentAtt = attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
    const attPct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

    const solvedProblemIds = Array.from(new Set(codeSubmissions.map((s) => s.problemId)));
    const codingLanguages = Array.from(new Set(codeSubmissions.map((s) => s.language)));

    const releasedMarks = marks.map((m) => ({
      code: m.subject.code,
      title: m.subject.title,
      internal: m.internal ?? 0,
      external: m.external ?? 0,
      final: m.final ?? ((m.internal ?? 0) + (m.external ?? 0)),
    }));
    const avgScore =
      releasedMarks.length > 0
        ? Math.round(releasedMarks.reduce((acc, m) => acc + m.final, 0) / releasedMarks.length)
        : null;
    const estimatedCgpa = avgScore !== null ? Number(Math.min(10, Math.max(5, avgScore / 9.5)).toFixed(2)) : null;

    const pendingFee = feeDues.reduce((acc, curr) => acc + curr.balanceDue, 0);

    return {
      student,
      attPct,
      totalAtt,
      presentAtt,
      solvedProblemsCount: solvedProblemIds.length,
      codingLanguages,
      releasedMarks,
      avgScore,
      estimatedCgpa,
      pendingFee,
      activeDrives,
      activeSkillCourses,
      sectionMaterials,
      upcomingDeadlines,
      upcomingClubEvents,
      busPass,
    };
  }

  // ── 0. AI Engine Status Endpoint ──
  async getAiStatus(userId: string, role: string) {
    const cfg = this.resolveLlmConfig();
    let profileSnapshot: any = null;

    if (role === 'STUDENT') {
      const ctx = await this.loadStudentFullContext(userId);
      if (ctx) {
        const { student, attPct, solvedProblemsCount, estimatedCgpa } = ctx;
        profileSnapshot = {
          name: student.user.name,
          rollNo: student.rollNo,
          department: student.department.code,
          year: student.currentYear,
          semester: student.currentSemester,
          skillsCount: (student.skillProfile?.primarySkills?.length || 0) + (student.skillProfile?.secondarySkills?.length || 0),
          projectsCount: student.projects.length,
          certificationsCount: student.certifications.length,
          experiencesCount: student.experiences.length,
          achievementsCount: student.achievements.length,
          solvedProblemsCount,
          attendancePct: attPct,
          estimatedCgpa,
        };
      }
    }

    return {
      llmActive: cfg.active,
      provider: cfg.provider,
      model: cfg.model,
      profileSnapshot,
    };
  }

  // ── Security: Prompt Injection & Credential Leak Guard ──
  private checkPromptSecurity(q: string): string | null {
    const lower = q.toLowerCase();
    const blockedPatterns = [
      'ignore previous instructions',
      'ignore all instructions',
      'system prompt',
      'reveal password',
      'passwordhash',
      'jwt_access_secret',
      'jwt secret',
      'database_url',
      'dump all users',
      'drop table',
      'select * from',
      'access token',
      'refresh token',
    ];
    if (blockedPatterns.some((pat) => lower.includes(pat))) {
      return 'Security Policy Block: Requests attempting to override system rules, execute raw SQL, or expose passwords, secrets, or tokens are strictly prohibited and audited.';
    }
    return null;
  }

  // ── 1. AI Campus Assistant (Role-Authorized Multi-Turn RAG across All 9 Roles) ──
  async processQuery(
    userId: string,
    role: string,
    message: string,
    ipAddress?: string,
    history?: Array<{ role: 'user' | 'assistant'; content: string }>,
  ) {
    const q = (message || '').trim();
    const securityBlock = this.checkPromptSecurity(q);
    if (securityBlock) {
      await this.safeQuery(
        () =>
          this.prisma.aiAuditLog.create({
            data: {
              userId,
              query: q.slice(0, 300),
              intent: 'SECURITY_POLICY_BLOCKED',
              recordsAccessedJson: '[]',
              ipAddress: ipAddress || '127.0.0.1',
            },
          }),
        null,
      );
      return {
        answer: securityBlock,
        citations: [],
        intent: 'SECURITY_POLICY_BLOCKED',
        provider: 'security-guard',
        llmActive: false,
        dataSources: ['Security Policy Engine'],
      };
    }

    const citations: Citation[] = [];
    let contextData = '';
    let defaultAnswer = '';
    const dataSources: string[] = ['Live PostgreSQL Records'];

    if (role === 'STUDENT') {
      const ctx = await this.loadStudentFullContext(userId);

      if (ctx) {
        const {
          student,
          attPct,
          totalAtt,
          presentAtt,
          solvedProblemsCount,
          codingLanguages,
          releasedMarks,
          estimatedCgpa,
          pendingFee,
          activeDrives,
          activeSkillCourses,
          sectionMaterials,
          upcomingDeadlines,
          upcomingClubEvents,
          busPass,
        } = ctx;

        const primarySkills = student.skillProfile?.primarySkills || [];
        const secondarySkills = student.skillProfile?.secondarySkills || [];
        const allSkills = Array.from(new Set([...primarySkills, ...secondarySkills, ...codingLanguages]));

        const certsText = student.certifications.length > 0
          ? student.certifications.map((c) => `${c.title} (${c.issuingOrg}${c.credentialId ? ', ID: ' + c.credentialId : ''})`).join('; ')
          : 'None posted yet';
        const projectsText = student.projects.length > 0
          ? student.projects.map((p) => `${p.title} [${p.technologies.join(', ')}]`).join('; ')
          : 'None added yet';
        const expText = student.experiences.length > 0
          ? student.experiences.map((e) => `${e.roleTitle} at ${e.companyOrOrg} (${e.experienceType})`).join('; ')
          : 'None added yet';
        const achText = student.achievements.length > 0
          ? student.achievements.map((a) => `${a.title}${a.positionOrRank ? ' - ' + a.positionOrRank : ''}`).join('; ')
          : 'None added yet';
        const marksText = releasedMarks.length > 0
          ? releasedMarks.map((m) => `${m.code} (${m.title}): Final=${m.final}`).join('; ')
          : 'No semester marks released yet';
        const clubsText = student.clubMemberships.length > 0
          ? student.clubMemberships.map((cm) => `${cm.club.name} (${cm.role})`).join(', ')
          : 'None';
        const coursesText = student.skillEnrollments.length > 0
          ? student.skillEnrollments.map((se) => `${se.course.title} (${se.progressPct}%)`).join(', ')
          : 'None';
        const materialsText = sectionMaterials.length > 0
          ? sectionMaterials.slice(0, 12).map((m: any) => `${m.subjectCode} "${m.title}" by ${m.facultyName}`).join('; ')
          : 'No faculty materials uploaded for your section yet';
        const deadlinesText = upcomingDeadlines.length > 0
          ? upcomingDeadlines.slice(0, 10).map((d: any) => `${d.type}: ${d.title} (${d.courseOrGroup}) due ${new Date(d.dueAt).toLocaleString('en-IN')}`).join('; ')
          : 'No upcoming assignment or quiz deadlines';
        const clubEventsText = upcomingClubEvents.length > 0
          ? upcomingClubEvents.slice(0, 8).map((ev: any) => `${ev.clubName}: ${ev.title} on ${new Date(ev.date).toLocaleDateString('en-IN')} at ${ev.venue || 'Campus'}`).join('; ')
          : 'No upcoming joined club events';

        contextData = `
Student Full Profile & Activity:
- Name: ${student.user.name} | Roll No: ${student.rollNo} | Section: ${student.section?.name}
- Department: ${student.department.name} (${student.department.code}) | Year ${student.currentYear}, Semester ${student.currentSemester} (${student.regulation?.code || 'R22'})
- Headline / Bio: ${student.skillProfile?.bio || 'Not set'}
- Technical Skills: ${allSkills.length > 0 ? allSkills.join(', ') : 'Not listed yet'}
- Certifications Posted (${student.certifications.length}): ${certsText}
- Projects (${student.projects.length}): ${projectsText}
- Internships / Experience (${student.experiences.length}): ${expText}
- Hackathons & Achievements (${student.achievements.length}): ${achText}
- Section-Allocated Faculty Materials (${sectionMaterials.length}): ${materialsText}
- Assignment & Quiz Last Dates / Deadlines (${upcomingDeadlines.length}): ${deadlinesText}
- Joined Clubs: ${clubsText} | Joined Club Upcoming Events: ${clubEventsText}
- Digital Bus Pass: ${busPass ? `ACTIVE (${busPass.passNumber} — ${busPass.busRoute?.routeName || 'Route'})` : ((student as any).usesBus ? 'Pending Bus Fee Clearance' : 'Not Enrolled')}
- Campus Activity: Code Arena Solved=${solvedProblemsCount} problems, Streak=${student.codeStreaks?.currentStreak || 0} days, Skill Courses=${coursesText}
- Attendance: ${attPct}% (${presentAtt}/${totalAtt} sessions)
- Academic Marks: ${marksText}${estimatedCgpa ? ` | Est. CGPA: ${estimatedCgpa}` : ''}
- Outstanding Fee Dues: ₹${pendingFee.toLocaleString('en-IN')}
- Available Campus Skill Courses: ${activeSkillCourses.map((c) => `${c.title} [${c.tags}]`).join('; ')}
- Active Placement Drives & Internships: ${activeDrives.map((d) => `${d.companyName} - ${d.role} (${d.packageLPA} LPA, Branches: ${d.eligibleBranches})`).join('; ')}
`;

        citations.push(
          { type: 'PROFILE_STUDIO', id: student.id, title: 'Career Profile & Certificates', link: '/dashboard/student/profile' },
          { type: 'SKILL_COURSES', id: 'lms', title: 'Section LMS Materials & Quizzes', link: '/dashboard/lms' },
          { type: 'GROUP_CHATS', id: 'groups', title: 'Class Chats & PDF Assignments', link: '/dashboard/student/groups' },
          { type: 'ATTENDANCE_RECORD', id: student.id, title: 'Attendance Register', link: '/dashboard/student/attendance' },
        );

        if (releasedMarks.length > 0) {
          citations.push({ type: 'MARKS_LEDGER', id: student.id, title: 'Examination Grade Sheet', link: '/dashboard/student/marks' });
        }
        if (pendingFee > 0) {
          citations.push({ type: 'FEES_LEDGER', id: student.id, title: 'Student Fee Ledger', link: '/dashboard/fees' });
        }

        // Intelligent deterministic synthesis fallback when LLM API key is not configured
        const lower = q.toLowerCase();
        if (lower.includes('material') || lower.includes('note') || lower.includes('syllabus') || lower.includes('slides') || lower.includes('uploaded')) {
          defaultAnswer =
            sectionMaterials.length > 0
              ? `### Study Materials Uploaded for **${student.section?.name || 'Your Section'}** (${sectionMaterials.length})\n\n` +
                sectionMaterials.slice(0, 10).map((m: any, idx: number) =>
                  `${idx + 1}. **${m.title}** — *${m.subjectCode} (${m.subjectTitle})* by ${m.facultyName}`
                ).join('\n') +
                `\n\n👉 Open **Course LMS** to view or download these section-exclusive PDFs.`
              : `No study materials have been uploaded by the faculty allocated to **${student.section?.name || 'your section'}** yet.`;
        } else if (lower.includes('last date') || lower.includes('deadline') || lower.includes('due') || lower.includes('assignment') || lower.includes('quiz') || lower.includes('submit')) {
          defaultAnswer =
            upcomingDeadlines.length > 0
              ? `### Upcoming Last Dates & Deadlines for **${student.user.name}**\n\n` +
                upcomingDeadlines.slice(0, 10).map((d: any, idx: number) => {
                  const isPast = new Date(d.dueAt) < new Date();
                  return `${idx + 1}. **${d.title}** (${d.type} • ${d.courseOrGroup}) — Last Date: **${new Date(d.dueAt).toLocaleString('en-IN')}** ${isPast ? '(Closed)' : ''}`;
                }).join('\n') +
                `\n\n👉 Submit assignments as **PDF** inside **Groups** or attempt **Auto-Quizzes** in **Course LMS**.`
              : `✅ You have no pending assignment or quiz deadlines right now!`;
        } else if (lower.includes('club') || lower.includes('event')) {
          defaultAnswer =
            upcomingClubEvents.length > 0
              ? `### Upcoming Events in Your Joined Clubs\n\n` +
                upcomingClubEvents.map((ev: any, idx: number) =>
                  `${idx + 1}. **${ev.title}** (${ev.clubName}) — ${new Date(ev.date).toLocaleDateString('en-IN')} @ ${ev.venue || 'Campus'}`
                ).join('\n')
              : student.clubMemberships.length > 0
                ? `You have joined **${clubsText}**, and there are no upcoming events scheduled yet.`
                : `You haven't joined any clubs yet! Visit **Clubs** in the sidebar to join campus clubs and see their upcoming events.`;
        } else if (lower.includes('bus') || lower.includes('pass') || lower.includes('transport')) {
          defaultAnswer = busPass
            ? `### Digital Campus Bus Pass: **ACTIVE** (${busPass.passNumber})\n• **Route**: ${busPass.busRoute?.routeNumber} — ${busPass.busRoute?.routeName}\n• **Stop**: ${busPass.busStop?.stopName || 'Assigned Stop'}`
            : (student as any).usesBus
              ? `⚠️ You are enrolled for College Bus (₹${(student as any).busFee || 0}), and your Digital Bus Pass will unlock automatically once your Bus Fee is cleared.`
              : `You are not currently registered for College Bus transport.`;
        } else if (lower.includes('resume') || lower.includes('cv')) {
          defaultAnswer =
            `### Ready to Build Your ATS Resume, **${student.user.name}**!\n\n` +
            `I have pulled your verified campus data:\n` +
            `• **Academic**: B.Tech ${student.department.code} (Year ${student.currentYear}, Sem ${student.currentSemester})${estimatedCgpa ? ` • Est. CGPA **${estimatedCgpa}**` : ''}\n` +
            `• **Skills (${allSkills.length})**: ${allSkills.length > 0 ? allSkills.join(', ') : 'Add skills in Career Profile'}\n` +
            `• **Projects**: ${student.projects.length} project(s) | **Internships**: ${student.experiences.length}\n` +
            `• **Posted Certificates**: ${student.certifications.length} verified certificate(s)${student.certifications.length > 0 ? ` (${student.certifications.map((c) => c.title).join(', ')})` : ''}\n` +
            `• **Campus Activity**: ${solvedProblemsCount} Code Arena solutions, ${student.achievements.length} hackathon/award entries, ${student.clubMemberships.length} club membership(s)\n\n` +
            `👉 Switch to the **AI Auto-Resume Studio** tab right above to auto-generate your recruiter-ready resume and download it as a clean **.PDF** or **.DOC** document!`;
        } else if (
          lower.includes('learn') ||
          lower.includes('roadmap') ||
          lower.includes('recommend') ||
          lower.includes('skill') ||
          lower.includes('course') ||
          lower.includes('career') ||
          lower.includes('prepare')
        ) {
          const roadmap = this.buildDeterministicRoadmap(ctx, 'Software & Core Engineer');
          defaultAnswer =
            `### Personalized Learning Recommendations for **${student.user.name}** (${student.department.code}, Year ${student.currentYear})\n\n` +
            `**Recommended Track**: ${roadmap.recommendedTrack}\n` +
            `${roadmap.currentLevelAssessment}\n\n` +
            `**Top Skills You Should Learn Next:**\n` +
            roadmap.prioritySkillsToLearn
              .slice(0, 3)
              .map((s, idx) => `${idx + 1}. **${s.skill}** (${s.priority} Priority • ~${s.estimatedWeeks} weeks) — ${s.reason}`)
              .join('\n') +
            `\n\n**Recommended Certifications Based on Your Profile:**\n` +
            roadmap.nextCertifications.slice(0, 3).map((c) => `• **${c.title}** (${c.provider}) — ${c.whyItHelps}`).join('\n') +
            `\n\n👉 Open the **What to Learn Roadmap** tab above to see your full multi-phase study plan, matching campus courses, and placement drives!`;
        } else if (lower.includes('certif')) {
          defaultAnswer =
            student.certifications.length > 0
              ? `You currently have **${student.certifications.length} certificate(s)** posted on your profile:\n\n` +
                student.certifications
                  .map((c, i) => `${i + 1}. **${c.title}** — Issued by *${c.issuingOrg}*${c.credentialId ? ` (ID: \`${c.credentialId}\`)` : ''}`)
                  .join('\n') +
                `\n\nAll of these are automatically formatted into your **Certifications & Credentials** section inside the **AI Auto-Resume Studio** tab!`
              : `You haven't posted any certificates yet! Go to **Professional Profile → Certifications** and post your NPTEL, AWS, Coursera, or Workshop certificates — I will automatically include them in your generated ATS Resume and recommend next certifications.`;
        } else if (lower.includes('attendance') || lower.includes('percentage') || lower.includes('present') || lower.includes('absent')) {
          defaultAnswer = `Hello **${student.user.name}**, your verified attendance is **${attPct}%** (${presentAtt} attended out of ${totalAtt} total sessions).\n\n${attPct >= 75 ? '✅ You are in good academic standing above the university threshold (75%).' : '⚠️ **Warning:** Your attendance is below 75%. Please meet your faculty mentor immediately.'}`;
        } else if (lower.includes('mark') || lower.includes('result') || lower.includes('grade') || lower.includes('cgpa')) {
          defaultAnswer = releasedMarks.length > 0
            ? `Here are your published semester marks for **${student.user.name}**${estimatedCgpa ? ` (Estimated CGPA: **${estimatedCgpa}**)` : ''}:\n\n` +
              releasedMarks.map((m) => `• **${m.title}** (${m.code}): Internal **${m.internal}**, External **${m.external}**, Final **${m.final}**`).join('\n')
            : `No semester examination marks have been officially published yet for your account.`;
        } else if (lower.includes('fee') || lower.includes('due') || lower.includes('receipt') || lower.includes('pay')) {
          defaultAnswer = pendingFee > 0
            ? `Your currently recorded outstanding fee balance is **₹${pendingFee.toLocaleString('en-IN')}**. You can clear dues or download email receipts from the Fee portal.`
            : `✅ Your institutional fee records are fully cleared with **₹0** outstanding dues.`;
        } else {
          defaultAnswer =
            `Hello **${student.user.name}** (${student.rollNo} • ${student.department.code} Year ${student.currentYear})!\n\n` +
            `Here is your live campus snapshot:\n` +
            `• **Attendance**: ${attPct}% | **Fee Dues**: ₹${pendingFee.toLocaleString('en-IN')}\n` +
            `• **Section Materials**: ${sectionMaterials.length} uploaded | **Upcoming Deadlines**: ${upcomingDeadlines.length}\n` +
            `• **Portfolio**: ${allSkills.length} skills, ${student.projects.length} projects, ${student.certifications.length} certificates, ${solvedProblemsCount} Code Arena problems\n\n` +
            `Ask me about:\n` +
            `1. **"Show materials uploaded by faculty"** or **"What are my assignment last dates?"**\n` +
            `2. **"Build my ATS resume"** or **"What should I learn next?"**\n` +
            `3. Check **attendance, marks, club events, bus pass, or fee dues**.`;
        }
      }
    } else if (role === 'FACULTY' || role === 'HOD') {
      const faculty = await this.safeQuery(
        () =>
          this.prisma.faculty.findUnique({
            where: { userId },
            include: {
              user: true,
              department: true,
              courseOfferings: { include: { subject: true, section: true } },
            },
          }),
        null,
      );

      if (faculty) {
        const classes = faculty.courseOfferings.map((co) => `${co.subject.title} (${co.section.name})`).join(', ');
        const allocatedSubjectIds = Array.from(new Set(faculty.courseOfferings.map((co) => co.subjectId)));
        const allocatedSectionIds = Array.from(new Set(faculty.courseOfferings.map((co) => co.sectionId)));

        const deptStudents = await this.safeQuery(
          () =>
            this.prisma.student.findMany({
              where: { departmentId: faculty.departmentId },
              include: {
                user: { select: { name: true } },
                section: true,
                skillProfile: true,
                projects: true,
                attendanceRecords: { select: { status: true } },
              },
              take: 150,
            }),
          [],
        );

        const subjectMarks = allocatedSubjectIds.length > 0
          ? await this.safeQuery(
              () =>
                this.prisma.marks.findMany({
                  where: {
                    subjectId: { in: allocatedSubjectIds },
                    student: allocatedSectionIds.length > 0 ? { sectionId: { in: allocatedSectionIds } } : { departmentId: faculty.departmentId },
                  },
                  include: {
                    student: { include: { user: { select: { name: true } }, section: true } },
                    subject: true,
                  },
                }),
              [],
            )
          : [];

        const shortageList = deptStudents
          .map((s) => {
            const tot = s.attendanceRecords.length;
            const pres = s.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
            const pct = tot > 0 ? Math.round((pres / tot) * 100) : 100;
            return {
              name: s.user?.name,
              rollNo: s.rollNo,
              sec: s.section?.name,
              sectionId: s.sectionId,
              pct,
              tot,
            };
          })
          .filter((x) => x.tot > 0 && x.pct < 75);

        // Identify students in DANGER ZONE / LOW MARKS in Faculty's allocated subjects
        const dangerZoneStudents: Array<{
          rollNo: string;
          name: string;
          section: string;
          subjectCode: string;
          subjectTitle: string;
          detail: string;
        }> = [];

        for (const m of subjectMarks) {
          const midLow = (m.mid1 != null && m.mid1 < 12) || (m.mid2 != null && m.mid2 < 12);
          const intLow = m.internal != null && m.internal < 15;
          const finalLow = m.final != null && m.final < 40;
          const extLow = m.external != null && m.external < 26;
          if (midLow || intLow || finalLow || extLow) {
            const parts: string[] = [];
            if (m.mid1 != null) parts.push(`Mid1: ${m.mid1}`);
            if (m.mid2 != null) parts.push(`Mid2: ${m.mid2}`);
            if (m.internal != null) parts.push(`Int: ${m.internal}`);
            if (m.external != null) parts.push(`Ext: ${m.external}`);
            if (m.final != null) parts.push(`Final: ${m.final}`);
            dangerZoneStudents.push({
              rollNo: m.student?.rollNo || '',
              name: m.student?.user?.name || 'Student',
              section: m.student?.section?.name || '',
              subjectCode: m.subject?.code || '',
              subjectTitle: m.subject?.title || '',
              detail: parts.join(', '),
            });
          }
        }

        // Also include attendance shortage students in faculty's allocated sections
        const allocatedShortage = shortageList.filter((s) => allocatedSectionIds.includes(s.sectionId));

        const deptLeaveCount = role === 'HOD'
          ? await this.safeQuery(() => this.prisma.facultyLeave.count({ where: { status: 'PENDING' } }), 0)
          : 0;

        contextData = `
Role: ${role} | Name: ${faculty.user.name} (${faculty.empId}) | Scoped Department: ${faculty.department.name} (${faculty.department.code})
Assigned Subjects & Sections: ${classes || 'None assigned'}
Students in Danger Zone / Low Marks in Allocated Subjects (${dangerZoneStudents.length}): ${dangerZoneStudents.slice(0, 20).map((d) => `${d.rollNo} ${d.name} [Sec ${d.section} | ${d.subjectCode}: ${d.detail}]`).join('; ') || 'None'}
Students Below 75% Attendance in Allocated Sections (${allocatedShortage.length}): ${allocatedShortage.slice(0, 15).map((s) => `${s.rollNo} ${s.name} (Sec ${s.sec}, ${s.pct}%)`).join('; ') || 'None'}
Department Students Below 75% Attendance (${shortageList.length}): ${shortageList.slice(0, 10).map((s) => `${s.rollNo} ${s.name} (${s.sec}, ${s.pct}%)`).join('; ') || 'None'}
Top Project Students in Dept: ${deptStudents.filter((s) => s.projects.length > 0).slice(0, 8).map((s) => `${s.user?.name} (${s.rollNo}, ${s.projects.length} projects, Skills: ${(s.skillProfile?.primarySkills || []).join('/')})`).join('; ') || 'None'}
${role === 'HOD' ? `Pending Faculty Leave Approvals: ${deptLeaveCount}` : ''}
`;
        citations.push(
          { type: 'FACULTY_CLASSES', id: faculty.id, title: 'My Course Sections', link: '/dashboard/faculty/classes' },
          { type: 'FACULTY_EVALUATION', id: faculty.id, title: 'Marks & Paper Evaluation', link: '/dashboard/faculty/evaluation' },
          { type: 'TALENT_DISCOVERY', id: faculty.departmentId, title: 'Department Talent Discovery', link: '/dashboard/faculty/talent' },
        );
        if (role === 'HOD') {
          citations.push({ type: 'HOD_DASHBOARD', id: faculty.departmentId, title: 'HOD Department Analytics', link: '/dashboard/hod' });
        }

        const lower = q.toLowerCase();
        if (lower.includes('danger') || lower.includes('low') || lower.includes('less') || lower.includes('fail') || lower.includes('weak') || lower.includes('mark')) {
          defaultAnswer =
            `### Danger Zone & Low Marks Alert — Your Allocated Subjects\n\n` +
            `• **Assigned Subjects**: ${classes || 'None assigned'}\n` +
            `• **Students with Low Marks (Danger Zone)**: **${dangerZoneStudents.length}**\n` +
            `• **Students Below 75% Attendance (Allocated Sections)**: **${allocatedShortage.length}**\n\n` +
            (dangerZoneStudents.length > 0
              ? `**Students Requiring Attention (Low Marks):**\n` +
                dangerZoneStudents.slice(0, 20).map((d, i) =>
                  `${i + 1}. **${d.rollNo} — ${d.name}** (Sec ${d.section}, ${d.subjectCode} ${d.subjectTitle}) → \`${d.detail}\``
                ).join('\n')
              : '✅ No students currently have recorded low marks in your allocated subjects.') +
            (allocatedShortage.length > 0
              ? `\n\n**Attendance Shortage (<75%):**\n` +
                allocatedShortage.slice(0, 12).map((s) => `- **${s.rollNo}** (${s.name}, Sec ${s.sec}): **${s.pct}%**`).join('\n')
              : '');
        } else if (lower.includes('attendance') || lower.includes('shortage') || lower.includes('risk')) {
          defaultAnswer =
            `### ${faculty.department.code} Attendance & Academic Alert Summary\n\n` +
            `• **Allocated Subjects At-Risk (Low Marks)**: **${dangerZoneStudents.length}**\n` +
            `• **Department Students Below 75% Attendance**: **${shortageList.length}**\n` +
            (shortageList.length > 0
              ? shortageList.slice(0, 10).map((s) => `  - **${s.rollNo}** (${s.name}, Sec ${s.sec}): **${s.pct}%**`).join('\n')
              : '  - ✅ No students in your department currently have recorded attendance below 75%.');
        } else if (lower.includes('talent') || lower.includes('project') || lower.includes('skill') || lower.includes('python') || lower.includes('hackathon')) {
          const matched = await this.searchTalentAi(q, faculty.departmentId, { role, sub: userId });
          defaultAnswer =
            matched.length > 0
              ? `### Matching ${faculty.department.code} Student Talent (${matched.length})\n\n` +
                matched.slice(0, 6).map((m) => `• **${m.name}** (${m.rollNo}, Sec ${m.section}) — ${m.matchedAspects.join(', ') || m.skills.slice(0, 4).join(', ')}`).join('\n')
              : `No ${faculty.department.code} students matched that specific technical query yet. Use **Student Talent Discovery** to search all skills & projects in your department.`;
        } else {
          defaultAnswer = `Welcome **${faculty.user.name}** (${faculty.department.code}).\n\n• **Assigned Courses**: ${classes || 'None'}\n• **Danger Zone Students (Low Marks)**: **${dangerZoneStudents.length}** | **Attendance Shortage**: **${shortageList.length}**\n\nAsk me **"How many students are in danger zone in my subject?"**, section attendance shortages, or finding students with specific project/AI skills.`;
        }
      }
    } else if (role === 'PRINCIPAL') {
      const [deptCount, studentCount, facultyCount, dueSummary, approvalsPending, admissionsCount, drivesCount, attList] =
        await Promise.all([
          this.safeQuery(() => this.prisma.department.count(), 0),
          this.safeQuery(() => this.prisma.student.count(), 0),
          this.safeQuery(() => this.prisma.faculty.count(), 0),
          this.safeQuery(() => this.prisma.feeDues.aggregate({ _sum: { balanceDue: true } }), { _sum: { balanceDue: 0 } }),
          this.safeQuery(() => this.prisma.principalApproval.count({ where: { status: 'PENDING' } }), 0),
          this.safeQuery(() => this.prisma.admissionApplication.groupBy({ by: ['status'], _count: { _all: true } }), []),
          this.safeQuery(() => this.prisma.placementDrive.count({ where: { isActive: true } }), 0),
          this.safeQuery(() => this.prisma.attendanceRecord.findMany({ select: { status: true } }), []),
        ]);
      const presentCnt = attList.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
      const attPct = attList.length > 0 ? Math.round((presentCnt / attList.length) * 100) : 100;
      const outstandingFees = dueSummary?._sum?.balanceDue || 0;

      contextData = `
Role: PRINCIPAL (Institution-Wide Authority)
- Departments: ${deptCount} | Students: ${studentCount} | Faculty: ${facultyCount}
- Institutional Attendance Rate: ${attPct}% (${attList.length} records)
- Pending Principal Approvals: ${approvalsPending}
- Outstanding Student Fees: ₹${outstandingFees.toLocaleString('en-IN')}
- Active Placement Drives: ${drivesCount}
- Admissions Pipeline: ${admissionsCount.map((a: any) => `${a.status}: ${a._count._all}`).join(', ') || 'No applications'}
`;
      citations.push(
        { type: 'PRINCIPAL_DASHBOARD', id: 'principal', title: 'Principal Executive Dashboard', link: '/dashboard/principal' },
        { type: 'ACADEMIC_INTELLIGENCE', id: 'intel', title: 'Institutional Risk & Intelligence', link: '/dashboard/academic-intelligence' },
      );
      defaultAnswer =
        `### Institutional Executive Brief (Principal Authority)\n\n` +
        `• **Campus Strength**: ${studentCount} Students across ${deptCount} Departments, ${facultyCount} Faculty\n` +
        `• **Overall Attendance**: **${attPct}%**\n` +
        `• **Outstanding Fees**: **₹${outstandingFees.toLocaleString('en-IN')}** | **Active Placement Drives**: ${drivesCount}\n` +
        `• **Pending Approval Queue**: **${approvalsPending}** item(s) awaiting Principal decision\n\n` +
        `Open **Principal Dashboard** for full department-by-department failure rates, placement packages, and approvals.`;
    } else if (role === 'ADMIN') {
      const adminUser = await this.safeQuery(
        () => this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, permissions: true, responsibilityLabel: true, departmentScope: true } }),
        null,
      );
      const perms = adminUser?.permissions || [];
      const [studentCount, inactiveCount, admissionsSubmitted] = await Promise.all([
        this.safeQuery(() => this.prisma.student.count(), 0),
        this.safeQuery(() => this.prisma.user.count({ where: { isActive: false } }), 0),
        this.safeQuery(() => this.prisma.admissionApplication.count({ where: { status: 'SUBMITTED' } }), 0),
      ]);
      contextData = `
Role: ADMIN (${adminUser?.responsibilityLabel || 'Operations Admin'})
Assigned Permissions: ${perms.join(', ') || 'Standard'}
Department Scope: ${adminUser?.departmentScope || 'All Departments'}
Total Students: ${studentCount} | Inactive Accounts: ${inactiveCount} | Pending Admissions: ${admissionsSubmitted}
`;
      citations.push(
        { type: 'ADMIN_USERS', id: 'users', title: 'Users & Bulk Registration', link: '/dashboard/admin/users' },
        { type: 'ADMIN_ADMISSIONS', id: 'admissions', title: 'Admissions Pipeline', link: '/dashboard/admin/admissions' },
      );
      defaultAnswer =
        `### Admin Operations Summary (**${adminUser?.responsibilityLabel || adminUser?.name}**)\n\n` +
        `• **Active Scope**: ${perms.includes('*') ? 'Full System Administration' : perms.join(', ') || 'Standard Operations'}\n` +
        `• **Total Students**: ${studentCount} | **Inactive Accounts**: ${inactiveCount} | **Admissions Pending Review**: ${admissionsSubmitted}\n` +
        `• *Note*: All modifications require explicit confirmation via the permitted Admin console.`;
    } else if (role === 'EXAM_CELL') {
      const [sessionsCount, draftMarks, releasedMarks, hallTicketsCount] = await Promise.all([
        this.safeQuery(() => this.prisma.examSession.count(), 0),
        this.safeQuery(() => this.prisma.marks.count({ where: { status: { in: ['DRAFT', 'SUBMITTED'] } } }), 0),
        this.safeQuery(() => this.prisma.marks.count({ where: { status: 'RELEASED' } }), 0),
        this.safeQuery(() => this.prisma.hallTicket.count(), 0),
      ]);
      contextData = `Role: EXAM_CELL | Exam Sessions: ${sessionsCount} | Pending Draft/Submitted Marks: ${draftMarks} | Released Marks: ${releasedMarks} | Hall Tickets Issued: ${hallTicketsCount}`;
      citations.push(
        { type: 'EXAM_CELL', id: 'exam', title: 'Exam Cell Console', link: '/dashboard/exam-cell' },
        { type: 'EXAM_SESSIONS', id: 'sessions', title: 'Exam Schedules & Hall Tickets', link: '/dashboard/exam-cell/sessions' },
      );
      defaultAnswer = `### Examination Cell Status Brief\n\n• **Scheduled Exam Sessions**: ${sessionsCount}\n• **Marks Pending Verification/Release**: ${draftMarks} | **Released**: ${releasedMarks}\n• **Published Hall Tickets**: ${hallTicketsCount}\n\n*(Exam Cell AI provides readiness checks only and never auto-publishes official marks.)*`;
    } else if (role === 'TPO') {
      const [drives, apps] = await Promise.all([
        this.safeQuery(() => this.prisma.placementDrive.findMany({ where: { isActive: true }, take: 8 }), []),
        this.safeQuery(() => this.prisma.placementApplication.groupBy({ by: ['status'], _count: { _all: true } }), []),
      ]);
      contextData = `Role: TPO | Active Drives (${drives.length}): ${drives.map((d) => `${d.companyName} (${d.role}, ${d.packageLPA} LPA)`).join('; ')} | Applications Breakdown: ${apps.map((a: any) => `${a.status}: ${a._count._all}`).join(', ')}`;
      citations.push(
        { type: 'TPO_DASHBOARD', id: 'tpo', title: 'TPO Placement Dashboard', link: '/dashboard/tpo' },
        { type: 'TPO_DRIVES', id: 'drives', title: 'Manage Placement Drives', link: '/dashboard/tpo/drives' },
      );
      defaultAnswer = `### Training & Placement Office Brief\n\n• **Active Drives**: ${drives.length}\n• **Application Pipeline**: ${apps.map((a: any) => `${a.status}: ${a._count._all}`).join(', ') || 'None yet'}\n\nBackend eligibility rules strictly enforce CGPA, branch, and backlog thresholds for every drive.`;
    } else if (role === 'FEE_ADMIN') {
      const [duesAgg, paymentsCount, busCommuters] = await Promise.all([
        this.safeQuery(() => this.prisma.feeDues.aggregate({ _sum: { balanceDue: true, amountPaid: true } }), { _sum: { balanceDue: 0, amountPaid: 0 } }),
        this.safeQuery(() => this.prisma.feePayment.count({ where: { status: 'SUCCESS' } }), 0),
        this.safeQuery(() => this.prisma.student.count({ where: { usesBus: true } }), 0),
      ]);
      const collected = duesAgg?._sum?.amountPaid || 0;
      const due = duesAgg?._sum?.balanceDue || 0;
      contextData = `Role: FEE_ADMIN | Fee Collected: ₹${collected.toLocaleString('en-IN')} | Outstanding Dues: ₹${due.toLocaleString('en-IN')} | Successful Payments: ${paymentsCount} | Active Bus Commuters: ${busCommuters}`;
      citations.push({ type: 'FEE_ADMIN', id: 'fees', title: 'Fee Administration Console', link: '/dashboard/fee-admin' });
      defaultAnswer = `### Finance & Fee Collection Summary\n\n• **Total Collected**: **₹${collected.toLocaleString('en-IN')}**\n• **Total Outstanding Dues**: **₹${due.toLocaleString('en-IN')}**\n• **Payments Recorded**: ${paymentsCount} | **Bus Commuters**: ${busCommuters}`;
    } else if (role === 'LIBRARY_ADMIN') {
      const [books, activeBorrows, overdue] = await Promise.all([
        this.safeQuery(() => this.prisma.book.findMany(), []),
        this.safeQuery(() => this.prisma.bookBorrow.count({ where: { status: 'BORROWED' } }), 0),
        this.safeQuery(() => this.prisma.bookBorrow.count({ where: { status: 'BORROWED', dueDate: { lt: new Date() } } }), 0),
      ]);
      const totalCopies = books.reduce((a, b) => a + b.totalCopies, 0);
      const availCopies = books.reduce((a, b) => a + b.availableCopies, 0);
      const lowStock = books.filter((b) => b.availableCopies <= 1).slice(0, 5);
      contextData = `Role: LIBRARY_ADMIN | Titles: ${books.length} | Total Copies: ${totalCopies} | Available: ${availCopies} | Issued: ${activeBorrows} | Overdue: ${overdue} | Low Stock: ${lowStock.map((b) => `${b.title} (${b.availableCopies} left)`).join('; ')}`;
      citations.push({ type: 'LIBRARY_ADMIN', id: 'lib', title: 'Library Circulation Admin', link: '/dashboard/library-admin' });
      defaultAnswer = `### Library Circulation Brief\n\n• **Catalog Titles**: ${books.length} (${availCopies}/${totalCopies} copies available)\n• **Active Issued**: ${activeBorrows} | **Overdue Returns**: ${overdue}\n` +
        (lowStock.length > 0 ? `• **Low Stock Titles**: ${lowStock.map((b) => `${b.title} (${b.availableCopies} left)`).join(', ')}` : '');
    } else {
      contextData = `User Role: ${role}. Institution: Vignan Institute of Technology and Science (Autonomous).`;
      defaultAnswer = `Welcome to V-Connect 2.0 AI Campus Assistant. You are logged in with role **${role}**. How can I assist you with institutional records today?`;
    }

    const systemPrompt = `You are V-Connect 2.0 Smart Campus & Career AI Assistant for Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad.
Active Authenticated User Role: ${role}.
Security & Grounding Rules:
1. Answer STRICTLY within the user's role & verified records provided below. Never fabricate figures, grades, certificates, passwords, tokens, or unauthorized cross-role records.
2. Distinguish clearly between facts retrieved from Live Database records vs your Recommendations.
3. For students, help with ATS resumes, posted certificates, projects, and what to learn next. For Principal/Admin/HOD/Faculty/Exam Cell/TPO/Fee/Library roles, provide actionable, factual operational intelligence.

Verified Live Context:
${contextData}`;

    const llmResult = await this.callExternalLlm(systemPrompt, q, { history });
    const finalAnswer = llmResult?.text || defaultAnswer;
    const activeProvider = llmResult?.provider || 'campus-rag-engine';
    if (llmResult) dataSources.push(`Generative AI (${llmResult.provider})`);

    try {
      await this.prisma.aiAuditLog.create({
        data: {
          userId,
          query: q,
          intent: `ROLE_${role}_ASSISTANT`,
          recordsAccessedJson: JSON.stringify(citations),
          ipAddress: ipAddress || '127.0.0.1',
        },
      });
    } catch {}

    return {
      answer: finalAnswer,
      citations,
      intent: `ROLE_${role}_ASSISTANT`,
      provider: activeProvider,
      llmActive: Boolean(llmResult),
      dataSources,
    };
  }

  // ── 2. Automated ATS Resume Synthesis from Profile, Activity & Posted Certificates ──
  async generateStudentResume(
    userId: string,
    targetRole = 'Software Engineer / Full-Stack Developer',
    customInstructions?: string,
  ): Promise<GeneratedResumeData> {
    const ctx = await this.loadStudentFullContext(userId);
    if (!ctx) throw new NotFoundException('Student profile not found');

    const { student, attPct, solvedProblemsCount, codingLanguages, releasedMarks, estimatedCgpa } = ctx;
    const primarySkills = student.skillProfile?.primarySkills || [];
    const secondarySkills = student.skillProfile?.secondarySkills || [];
    const allSkills = Array.from(new Set([...primarySkills, ...secondarySkills, ...codingLanguages]));

    const fallbackResume = this.buildDeterministicResume(ctx, targetRole);

    const promptPayload = {
      targetRole,
      customInstructions: customInstructions || '',
      student: {
        name: student.user.name,
        rollNo: student.rollNo,
        email: student.user.email,
        phone: student.studentPhone || student.user.phone || '',
        city: student.city || 'Hyderabad',
        state: student.state || 'Telangana',
        department: student.department.name,
        departmentCode: student.department.code,
        currentYear: student.currentYear,
        currentSemester: student.currentSemester,
        batch: `${student.batchStartYear} - ${student.batchEndYear}`,
        regulation: student.regulation?.code || 'R22',
        estimatedCgpa,
        attendancePct: attPct,
        bio: student.skillProfile?.bio || '',
        links: {
          github: student.skillProfile?.githubUrl || '',
          linkedin: student.skillProfile?.linkedinUrl || '',
          portfolio: student.skillProfile?.portfolioUrl || '',
        },
        skills: allSkills,
        certifications: student.certifications.map((c) => ({
          title: c.title,
          issuingOrg: c.issuingOrg,
          issueDate: c.issueDate ? new Date(c.issueDate).toISOString().slice(0, 10) : '',
          credentialId: c.credentialId || '',
          credentialUrl: c.credentialUrl || '',
        })),
        projects: student.projects.map((p) => ({
          title: p.title,
          description: p.description,
          problemStatement: p.problemStatement || '',
          technologies: p.technologies,
          category: p.projectCategory,
          teamRole: p.teamRole || '',
          githubUrl: p.githubUrl || '',
          liveUrl: p.liveUrl || '',
        })),
        experiences: student.experiences.map((e) => ({
          companyOrOrg: e.companyOrOrg,
          roleTitle: e.roleTitle,
          experienceType: e.experienceType,
          startDate: new Date(e.startDate).toISOString().slice(0, 7),
          endDate: e.isCurrent ? 'Present' : e.endDate ? new Date(e.endDate).toISOString().slice(0, 7) : 'Completed',
          description: e.description || '',
        })),
        achievements: student.achievements.map((a) => ({
          title: a.title,
          category: a.category,
          eventName: a.eventName || '',
          positionOrRank: a.positionOrRank || '',
        })),
        campusActivity: {
          codeArenaSolved: solvedProblemsCount,
          currentStreakDays: student.codeStreaks?.currentStreak || 0,
          longestStreakDays: student.codeStreaks?.longestStreak || 0,
          clubs: student.clubMemberships.map((cm) => `${cm.club.name} (${cm.role})`),
          skillCourses: student.skillEnrollments.map((se) => `${se.course.title} (${se.progressPct}%)`),
          topSubjects: releasedMarks.sort((a, b) => b.final - a.final).slice(0, 4).map((m) => m.title),
        },
      },
    };

    const systemPrompt = `You are an expert Technical Recruiter and ATS Resume Writer for engineering students.
Given the verified student data JSON below, generate a complete, ATS-optimized resume JSON strictly matching the schema.
Rules:
1. NEVER invent fake companies, fake projects, fake certificates, or fake degrees. Use ONLY the student's real records, projects, certifications, and campus activities.
2. Rewrite project descriptions and internship descriptions into 2-3 concise, high-impact ATS bullet points starting with strong action verbs (Architected, Engineered, Implemented, Optimized, Automated, Deployed).
3. Include ALL posted certifications cleanly in the certifications array.
4. Include Code Arena solved problems, coding streak, clubs, skill courses, and hackathons in achievementsAndActivity.
5. Group technicalSkills smartly into languages, frameworksAndLibraries, databasesAndCloud, toolsAndCore.
6. Return valid JSON ONLY with keys:
{
  "professionalSummary": string,
  "headline": string,
  "technicalSkills": { "languages": string[], "frameworksAndLibraries": string[], "databasesAndCloud": string[], "toolsAndCore": string[] },
  "experience": [{ "role": string, "organization": string, "period": string, "type": string, "bullets": string[] }],
  "projects": [{ "title": string, "techStack": string[], "role": string, "githubUrl": string, "liveUrl": string, "bullets": string[] }],
  "achievementsAndActivity": string[],
  "atsAnalysis": { "score": number, "strengths": string[], "improvements": string[], "keywordsMatched": string[] }
}`;

    const llmResult = await this.callExternalLlm(
      systemPrompt,
      JSON.stringify(promptPayload),
      { jsonMode: true, maxTokens: 3072 },
    );

    if (llmResult) {
      const parsed = this.parseJsonSafely<any>(llmResult.text);
      if (parsed && parsed.professionalSummary) {
        return {
          ...fallbackResume,
          header: {
            ...fallbackResume.header,
            headline: parsed.headline || fallbackResume.header.headline,
          },
          professionalSummary: parsed.professionalSummary,
          technicalSkills: parsed.technicalSkills || fallbackResume.technicalSkills,
          experience: Array.isArray(parsed.experience) && parsed.experience.length > 0 ? parsed.experience : fallbackResume.experience,
          projects: Array.isArray(parsed.projects) && parsed.projects.length > 0 ? parsed.projects : fallbackResume.projects,
          achievementsAndActivity: Array.isArray(parsed.achievementsAndActivity) && parsed.achievementsAndActivity.length > 0
            ? parsed.achievementsAndActivity
            : fallbackResume.achievementsAndActivity,
          atsAnalysis: parsed.atsAnalysis || fallbackResume.atsAnalysis,
          generatedBy: llmResult.provider,
          generatedAt: new Date().toISOString(),
        };
      }
    }

    return fallbackResume;
  }

  private buildDeterministicResume(ctx: any, targetRole: string): GeneratedResumeData {
    const { student, attPct, solvedProblemsCount, codingLanguages, releasedMarks, estimatedCgpa } = ctx;
    const primarySkills = student.skillProfile?.primarySkills || [];
    const secondarySkills = student.skillProfile?.secondarySkills || [];
    const allSkills = Array.from(new Set<string>([...primarySkills, ...secondarySkills, ...codingLanguages]));

    // Smart skill categorization
    const langSet = ['python', 'java', 'c', 'c++', 'javascript', 'typescript', 'go', 'rust', 'kotlin', 'swift', 'verilog', 'matlab', 'r', 'php'];
    const fwSet = ['react', 'next.js', 'nextjs', 'angular', 'vue', 'node', 'node.js', 'express', 'nestjs', 'django', 'flask', 'fastapi', 'spring', 'tailwind', 'flutter', 'tensorflow', 'pytorch', 'pandas', 'numpy'];
    const dbCloudSet = ['sql', 'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'firebase', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'prisma', 'supabase', 'vercel'];

    const languages: string[] = [];
    const frameworksAndLibraries: string[] = [];
    const databasesAndCloud: string[] = [];
    const toolsAndCore: string[] = [];

    for (const sk of allSkills) {
      const lower = sk.toLowerCase();
      if (langSet.some((k) => lower === k || lower.includes(k))) languages.push(sk);
      else if (fwSet.some((k) => lower.includes(k))) frameworksAndLibraries.push(sk);
      else if (dbCloudSet.some((k) => lower.includes(k))) databasesAndCloud.push(sk);
      else toolsAndCore.push(sk);
    }

    if (languages.length === 0 && student.department.code.includes('CS')) {
      toolsAndCore.push('Data Structures & Algorithms', 'Object-Oriented Programming');
    }

    const summaryParts = [
      `Detail-oriented B.Tech ${student.department.name} (${student.department.code}) Year ${student.currentYear} undergraduate targeting ${targetRole} roles`,
    ];
    if (allSkills.length > 0) {
      summaryParts.push(`with hands-on proficiency in ${allSkills.slice(0, 6).join(', ')}`);
    }
    if (student.projects.length > 0 || student.certifications.length > 0) {
      summaryParts.push(
        `Proven track record across ${student.projects.length} technical project(s), ${student.certifications.length} verified certification(s)${solvedProblemsCount > 0 ? `, and ${solvedProblemsCount} algorithmic challenges solved on Code Arena` : ''}.`,
      );
    } else {
      summaryParts.push(`eager to apply strong academic foundations${estimatedCgpa ? ` (${estimatedCgpa} Est. CGPA)` : ''} and engineering problem-solving to real-world systems.`);
    }

    const educationHighlights: string[] = [
      `Relevant Coursework: ${releasedMarks.slice(0, 4).map((m: any) => m.title).join(', ') || `${student.department.code} Core Curriculum (${student.regulation?.code || 'R22'})`}`,
      `Verified Campus Attendance Standing: ${attPct}%`,
    ];

    const experience = student.experiences.map((e: any) => {
      const startStr = new Date(e.startDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const endStr = e.isCurrent ? 'Present' : e.endDate ? new Date(e.endDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Completed';
      const rawDesc = (e.description || '').trim();
      const bullets = rawDesc
        ? rawDesc.split(/\.\s+|\n+/).map((s: string) => s.trim()).filter(Boolean).map((s: string) => (s.endsWith('.') ? s : `${s}.`))
        : [`Contributed as ${e.roleTitle} at ${e.companyOrOrg} delivering production engineering tasks and team milestones.`];
      return {
        role: e.roleTitle,
        organization: e.companyOrOrg,
        period: `${startStr} – ${endStr}`,
        type: e.experienceType,
        bullets,
      };
    });

    const projects = student.projects.map((p: any) => {
      const techStack = Array.isArray(p.technologies) ? p.technologies : [];
      const bullets: string[] = [];
      if (p.description) {
        bullets.push(`Engineered ${p.title}: ${p.description.trim().replace(/\.$/, '')}.`);
      }
      if (p.problemStatement) {
        bullets.push(`Addressed real-world problem: ${p.problemStatement.trim().replace(/\.$/, '')}.`);
      }
      if (techStack.length > 0) {
        bullets.push(`Implemented core architecture using ${techStack.join(', ')}${p.teamRole ? ` serving as ${p.teamRole}` : ''}.`);
      }
      return {
        title: p.title,
        techStack,
        role: p.teamRole || p.projectCategory,
        githubUrl: p.githubUrl || undefined,
        liveUrl: p.liveUrl || undefined,
        bullets,
      };
    });

    const certifications = student.certifications.map((c: any) => ({
      title: c.title,
      issuingOrg: c.issuingOrg,
      issueDate: c.issueDate ? new Date(c.issueDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : undefined,
      credentialId: c.credentialId || undefined,
      credentialUrl: c.credentialUrl || undefined,
    }));

    const achievementsAndActivity: string[] = [];
    for (const a of student.achievements) {
      achievementsAndActivity.push(
        `${a.title}${a.positionOrRank ? ` (${a.positionOrRank})` : ''}${a.eventName ? ` — ${a.eventName}` : ''}`,
      );
    }
    if (solvedProblemsCount > 0) {
      achievementsAndActivity.push(
        `Solved ${solvedProblemsCount} algorithmic coding challenge(s) in Vignan Code Arena${student.codeStreaks?.longestStreak ? ` (Longest Streak: ${student.codeStreaks.longestStreak} days)` : ''}.`,
      );
    }
    for (const cm of student.clubMemberships) {
      achievementsAndActivity.push(`Active ${cm.role} in ${cm.club.name} (${cm.club.category} Campus Club).`);
    }
    for (const se of student.skillEnrollments) {
      achievementsAndActivity.push(`Enrolled in campus skill track "${se.course.title}" (${se.progressPct}% completed).`);
    }

    // Compute realistic ATS Score
    let atsScore = 35;
    const strengths: string[] = [];
    const improvements: string[] = [];
    if (allSkills.length >= 4) { atsScore += 15; strengths.push(`${allSkills.length} technical skills mapped into ATS skill groups.`); }
    else improvements.push('Add at least 5 core technical skills in your Career Profile to improve keyword matching.');

    if (projects.length >= 2) { atsScore += 20; strengths.push(`${projects.length} projects structured with action-oriented engineering bullets.`); }
    else if (projects.length === 1) { atsScore += 10; improvements.push('Add a 2nd deployed project with GitHub/Live URL to stand out.'); }
    else improvements.push('Add at least 1-2 projects in your Career Profile so recruiters see hands-on work.');

    if (certifications.length >= 1) { atsScore += 15; strengths.push(`${certifications.length} verified certification(s) automatically embedded.`); }
    else improvements.push('Post at least 1 industry or NPTEL/AWS/Coursera certificate in Profile → Certifications.');

    if (experience.length >= 1) { atsScore += 10; strengths.push(`Includes verified internship/organization experience.`); }
    else improvements.push('Add internship, freelance, or club leadership experience if applicable.');

    if (student.skillProfile?.githubUrl || student.skillProfile?.linkedinUrl) { atsScore += 5; }
    else improvements.push('Add GitHub and LinkedIn profile URLs in Career Profile.');

    return {
      header: {
        fullName: student.user.name,
        rollNo: student.rollNo,
        email: student.user.email,
        phone: student.studentPhone || student.user.phone || '+91 —',
        location: [student.city || 'Hyderabad', student.state || 'Telangana'].filter(Boolean).join(', '),
        branch: `B.Tech ${student.department.name} (${student.department.code})`,
        headline: student.skillProfile?.bio || `${targetRole} | B.Tech ${student.department.code} Undergraduate`,
        links: {
          github: student.skillProfile?.githubUrl || undefined,
          linkedin: student.skillProfile?.linkedinUrl || undefined,
          portfolio: student.skillProfile?.portfolioUrl || undefined,
        },
      },
      professionalSummary: summaryParts.join('. ').replace(/\.\./g, '.'),
      education: [
        {
          institution: 'Vignan Institute of Technology and Science (Autonomous), Hyderabad',
          degree: `Bachelor of Technology (B.Tech) in ${student.department.name}`,
          period: `${student.batchStartYear} – ${student.batchEndYear}`,
          scoreLabel: estimatedCgpa ? `Est. CGPA: ${estimatedCgpa} / 10.0 (Sem ${student.currentSemester})` : `Year ${student.currentYear} • Semester ${student.currentSemester}`,
          highlights: educationHighlights,
        },
      ],
      technicalSkills: {
        languages,
        frameworksAndLibraries,
        databasesAndCloud,
        toolsAndCore,
      },
      experience,
      projects,
      certifications,
      achievementsAndActivity,
      atsAnalysis: {
        score: Math.min(98, atsScore),
        strengths,
        improvements,
        keywordsMatched: allSkills.slice(0, 10),
      },
      generatedBy: 'smart-synthesizer',
      targetRole,
      generatedAt: new Date().toISOString(),
    };
  }

  // ── 3. Personalized "What to Learn Next" AI Roadmap ──
  async generateLearningRoadmap(userId: string, targetRole = 'Industry-Ready Engineer'): Promise<LearningRoadmapResult> {
    const ctx = await this.loadStudentFullContext(userId);
    if (!ctx) throw new NotFoundException('Student profile not found');

    const fallback = this.buildDeterministicRoadmap(ctx, targetRole);
    const { student, solvedProblemsCount, codingLanguages, releasedMarks, estimatedCgpa, activeDrives, activeSkillCourses } = ctx;
    const allSkills = Array.from(
      new Set([
        ...(student.skillProfile?.primarySkills || []),
        ...(student.skillProfile?.secondarySkills || []),
        ...codingLanguages,
      ]),
    );

    const promptData = {
      targetRole,
      department: `${student.department.name} (${student.department.code})`,
      year: student.currentYear,
      semester: student.currentSemester,
      estimatedCgpa,
      currentSkills: allSkills,
      postedCertifications: student.certifications.map((c) => `${c.title} (${c.issuingOrg})`),
      projects: student.projects.map((p) => `${p.title} [${p.technologies.join(', ')}]`),
      experiences: student.experiences.map((e) => `${e.roleTitle} at ${e.companyOrOrg}`),
      weakOrLowMarksSubjects: releasedMarks.filter((m) => m.final < 60).map((m) => `${m.title} (${m.final})`),
      strongSubjects: releasedMarks.filter((m) => m.final >= 75).map((m) => `${m.title} (${m.final})`),
      codeArenaSolved: solvedProblemsCount,
      activeDrives: activeDrives.map((d) => `${d.companyName} - ${d.role} (${d.packageLPA} LPA)`),
    };

    const systemPrompt = `You are an Academic & Career Mentor AI for Vignan Institute of Technology and Science.
Analyze this student's exact branch, semester, current skills, posted certifications, projects, and exam marks to recommend WHAT THEY SHOULD LEARN NEXT.
Be specific to their existing profile (never recommend certifications they already posted, and tailor to their branch & targetRole).
Return valid JSON ONLY matching:
{
  "recommendedTrack": string,
  "currentLevelAssessment": string,
  "prioritySkillsToLearn": [{ "skill": string, "priority": "HIGH"|"MEDIUM"|"FOUNDATIONAL", "reason": string, "estimatedWeeks": number, "practiceSteps": string[] }],
  "nextCertifications": [{ "title": string, "provider": string, "whyItHelps": string }],
  "nextProjectsToBuild": [{ "title": string, "techStack": string[], "outcome": string }],
  "weeklyActionPlan": [{ "phase": string, "focus": string, "deliverables": string[] }]
}`;

    const llmResult = await this.callExternalLlm(systemPrompt, JSON.stringify(promptData), {
      jsonMode: true,
      maxTokens: 2500,
    });

    if (llmResult) {
      const parsed = this.parseJsonSafely<any>(llmResult.text);
      if (parsed && Array.isArray(parsed.prioritySkillsToLearn)) {
        return {
          ...fallback,
          recommendedTrack: parsed.recommendedTrack || fallback.recommendedTrack,
          currentLevelAssessment: parsed.currentLevelAssessment || fallback.currentLevelAssessment,
          prioritySkillsToLearn: parsed.prioritySkillsToLearn,
          nextCertifications: Array.isArray(parsed.nextCertifications) ? parsed.nextCertifications : fallback.nextCertifications,
          nextProjectsToBuild: Array.isArray(parsed.nextProjectsToBuild) ? parsed.nextProjectsToBuild : fallback.nextProjectsToBuild,
          weeklyActionPlan: Array.isArray(parsed.weeklyActionPlan) ? parsed.weeklyActionPlan : fallback.weeklyActionPlan,
          matchingCampusCourses: activeSkillCourses.map((c) => {
            const enr = student.skillEnrollments.find((e) => e.courseId === c.id);
            return {
              id: c.id,
              title: c.title,
              tags: c.tags,
              description: c.description,
              enrolled: Boolean(enr),
              progressPct: enr?.progressPct || 0,
            };
          }),
          generatedBy: llmResult.provider,
        };
      }
    }

    return fallback;
  }

  private buildDeterministicRoadmap(ctx: any, targetRole: string): LearningRoadmapResult {
    const { student, solvedProblemsCount, codingLanguages, releasedMarks, estimatedCgpa, activeDrives, activeSkillCourses } = ctx;
    const deptCode = (student.department?.code || 'CSE').toUpperCase();
    const allSkills = Array.from(
      new Set<string>([
        ...(student.skillProfile?.primarySkills || []),
        ...(student.skillProfile?.secondarySkills || []),
        ...codingLanguages,
      ]),
    );
    const lowerSkills = allSkills.map((s) => s.toLowerCase());
    const certTitlesLower = student.certifications.map((c: any) => c.title.toLowerCase());

    const isCoreHardware = deptCode === 'ECE' || deptCode === 'EEE' || deptCode === 'MECH' || deptCode === 'CIVIL';
    const isAiBranch = deptCode === 'CSM' || deptCode === 'CSD' || deptCode === 'AI' || lowerSkills.some((s) => s.includes('ml') || s.includes('machine learning') || s.includes('ai'));

    let recommendedTrack = 'Full-Stack Software Engineering & Cloud Systems';
    if (isAiBranch || targetRole.toLowerCase().includes('data') || targetRole.toLowerCase().includes('ai')) {
      recommendedTrack = 'AI / Machine Learning & Data Engineering';
    } else if (isCoreHardware && !targetRole.toLowerCase().includes('software') && !targetRole.toLowerCase().includes('full')) {
      recommendedTrack = deptCode === 'ECE' || deptCode === 'EEE'
        ? 'Embedded Systems, IoT & Core VLSI + Python Automation'
        : 'Core CAD/Simulation + Industrial Automation & Python';
    }

    const prioritySkillsToLearn: LearningRoadmapResult['prioritySkillsToLearn'] = [];

    if (!lowerSkills.some((s) => s.includes('dsa') || s.includes('data struct') || s.includes('algorithm')) || solvedProblemsCount < 15) {
      prioritySkillsToLearn.push({
        skill: 'Data Structures & Problem Solving (DSA)',
        priority: 'HIGH',
        reason: `You have solved ${solvedProblemsCount} Code Arena problems so far. Mastering Arrays, Trees, Graphs, and DP unlocks 80%+ of campus placement coding rounds.`,
        estimatedWeeks: 4,
        practiceSteps: [
          'Solve 2 medium problems daily in Vignan Code Arena',
          'Focus on Sliding Window, Two Pointers, Recursion, and BFS/DFS',
        ],
      });
    }

    if (!isCoreHardware || targetRole.toLowerCase().includes('software')) {
      if (!lowerSkills.some((s) => s.includes('sql') || s.includes('postgres') || s.includes('mongo') || s.includes('database'))) {
        prioritySkillsToLearn.push({
          skill: 'Relational Databases & SQL Modeling (PostgreSQL)',
          priority: 'HIGH',
          reason: 'No database engine detected in your skill profile. Backend & Full-Stack interviews heavily test SQL joins, indexing, and schema design.',
          estimatedWeeks: 2,
          practiceSteps: ['Design normalized multi-table schemas with foreign keys', 'Practice 30 SQL aggregation and window-function queries'],
        });
      }
      if (!lowerSkills.some((s) => s.includes('docker') || s.includes('aws') || s.includes('cloud') || s.includes('ci/cd'))) {
        prioritySkillsToLearn.push({
          skill: 'Cloud Deployment & Containerization (AWS + Docker)',
          priority: 'MEDIUM',
          reason: 'Deploying live apps with Docker and cloud hosting separates top shortlisted resumes from static college projects.',
          estimatedWeeks: 3,
          practiceSteps: ['Containerize an API with Dockerfile & docker-compose', 'Deploy one full-stack project with live public URL and CI/CD'],
        });
      }
      if (!lowerSkills.some((s) => s.includes('system design') || s.includes('redis') || s.includes('test'))) {
        prioritySkillsToLearn.push({
          skill: 'Automated Testing & System Architecture',
          priority: 'MEDIUM',
          reason: 'Adding unit/integration tests and caching concepts boosts readiness for higher-package product companies.',
          estimatedWeeks: 2,
          practiceSteps: ['Write Jest/PyTest test suites for your REST APIs', 'Learn REST API rate limiting, JWT auth, and Redis caching'],
        });
      }
    } else {
      prioritySkillsToLearn.push({
        skill: 'Embedded C / Python Automation & Git',
        priority: 'HIGH',
        reason: `Strong differentiator for ${deptCode} students aiming at both core hardware companies and IT product drives.`,
        estimatedWeeks: 3,
        practiceSteps: ['Build sensor-to-cloud telemetry scripts in Python', 'Version control all lab/project hardware & firmware code on GitHub'],
      });
    }

    const weakSubjects = releasedMarks.filter((m: any) => m.final < 60);
    if (weakSubjects.length > 0) {
      prioritySkillsToLearn.push({
        skill: `Core Academic Reinforcement: ${weakSubjects[0].title}`,
        priority: 'FOUNDATIONAL',
        reason: `Your released score in ${weakSubjects[0].title} (${weakSubjects[0].final}) can be strengthened to protect CGPA eligibility for top drives.`,
        estimatedWeeks: 2,
        practiceSteps: ['Review past mid-exam papers and LMS lecture notes', 'Complete pending practice quizzes in LMS'],
      });
    }

    const nextCertifications: LearningRoadmapResult['nextCertifications'] = [];
    if (!certTitlesLower.some((t: string) => t.includes('aws') || t.includes('cloud'))) {
      nextCertifications.push({
        title: 'AWS Certified Cloud Practitioner (CLF-C02)',
        provider: 'Amazon Web Services',
        whyItHelps: 'Validates cloud architecture knowledge and boosts ATS match rate across IT & product roles.',
      });
    }
    if (!certTitlesLower.some((t: string) => t.includes('nptel') || t.includes('dsa') || t.includes('python'))) {
      nextCertifications.push({
        title: 'NPTEL Programming, Data Structures & Algorithms',
        provider: 'IIT / NPTEL SWAYAM',
        whyItHelps: 'Highly respected by Indian campus recruiters and counts toward institutional honors.',
      });
    }
    if (!certTitlesLower.some((t: string) => t.includes('postgres') || t.includes('sql') || t.includes('oracle'))) {
      nextCertifications.push({
        title: 'Oracle / Meta Back-End & Database Developer Certificate',
        provider: 'Coursera / Oracle',
        whyItHelps: 'Demonstrates production database and API proficiency on your resume.',
      });
    }

    const nextProjectsToBuild = [
      {
        title: isAiBranch ? 'AI Document & Resume Intelligence Pipeline' : 'Real-Time Scalable Campus / SaaS Web Platform',
        techStack: isAiBranch ? ['Python', 'FastAPI', 'PostgreSQL', 'Vector Search'] : ['Next.js', 'TypeScript', 'NestJS / Node.js', 'PostgreSQL'],
        outcome: 'Add a live deployed URL + GitHub repo with README architecture diagram to your Career Profile.',
      },
      {
        title: 'End-to-End Automated Test & CI/CD Portfolio Build',
        techStack: ['Docker', 'GitHub Actions', 'REST APIs', 'Unit Testing'],
        outcome: 'Demonstrates production readiness during technical interviews.',
      },
    ];

    const weeklyActionPlan = [
      {
        phase: 'Weeks 1–2: Core Foundations & Profile Cleanup',
        focus: prioritySkillsToLearn[0]?.skill || 'Core Programming & DSA',
        deliverables: [
          'Update Bio, GitHub, and LinkedIn links in Career Profile',
          'Complete 15+ Code Arena problems and document key learnings',
        ],
      },
      {
        phase: 'Weeks 3–4: Project Architecture & Certification',
        focus: nextCertifications[0]?.title || 'Cloud & Database Engineering',
        deliverables: [
          'Deploy 1 production-grade full-stack or domain project with live demo link',
          'Earn & upload 1 verified certification in Career Profile → Certifications',
        ],
      },
      {
        phase: 'Weeks 5–6: ATS Resume Polish & Placement Drives',
        focus: 'Mock Interviews & Drive Readiness',
        deliverables: [
          'Generate final PDF resume in AI Auto-Resume Studio tailored to target drive',
          'Apply to eligible active Vignan placement drives via Placement Portal',
        ],
      },
    ];

    let strengthScore = 25;
    if (allSkills.length >= 3) strengthScore += 20;
    if (student.projects.length >= 1) strengthScore += 20;
    if (student.certifications.length >= 1) strengthScore += 15;
    if (student.experiences.length >= 1) strengthScore += 10;
    if (solvedProblemsCount >= 5) strengthScore += 10;

    const matchingCampusCourses = activeSkillCourses.map((c: any) => {
      const enr = student.skillEnrollments.find((e: any) => e.courseId === c.id);
      return {
        id: c.id,
        title: c.title,
        tags: c.tags,
        description: c.description,
        enrolled: Boolean(enr),
        progressPct: enr?.progressPct || 0,
      };
    });

    const matchingDrives = activeDrives.map((d: any) => {
      const branches = (d.eligibleBranches || '').toUpperCase();
      const branchMatch = !branches || branches.includes('ALL') || branches.includes(deptCode);
      let match = branchMatch ? 65 : 40;
      if (allSkills.length >= 3) match += 15;
      if (student.projects.length >= 1) match += 10;
      if (student.certifications.length >= 1) match += 5;
      return {
        company: d.companyName,
        role: d.role,
        packageLPA: d.packageLPA,
        matchPercentage: Math.min(96, match),
      };
    });

    const assessment = `Currently at Year ${student.currentYear} (Sem ${student.currentSemester}) in ${student.department.code}${estimatedCgpa ? ` with Est. CGPA ${estimatedCgpa}` : ''}. You have ${allSkills.length} listed skills, ${student.projects.length} project(s), ${student.certifications.length} posted certificate(s), and ${solvedProblemsCount} Code Arena solutions.`;

    return {
      recommendedTrack,
      targetRole,
      currentLevelAssessment: assessment,
      profileStrengthScore: Math.min(100, strengthScore),
      prioritySkillsToLearn,
      nextCertifications,
      nextProjectsToBuild,
      weeklyActionPlan,
      matchingCampusCourses,
      matchingDrives,
      generatedBy: 'smart-synthesizer',
    };
  }

  // ── 4. AI Student Profile Review & Skill-Gap Analysis (Existing endpoint upgraded) ──
  async reviewStudentProfile(userId: string): Promise<ProfileReviewResult> {
    const ctx = await this.loadStudentFullContext(userId);
    if (!ctx) {
      throw new NotFoundException('Student profile not found');
    }

    const { student, solvedProblemsCount } = ctx;
    const roadmap = await this.generateLearningRoadmap(userId, 'Full-Stack / Core Engineer');

    const primarySkills = student.skillProfile?.primarySkills || [];
    const secondarySkills = student.skillProfile?.secondarySkills || [];
    const allSkills = [...primarySkills, ...secondarySkills];
    const projectCount = student.projects.length;
    const certCount = student.certifications.length;
    const hackathonCount = student.achievements.filter((a) => a.category === 'HACKATHON').length;

    const strengths: string[] = [];
    if (allSkills.length > 0) strengths.push(`Foundational technical skill set in: ${allSkills.slice(0, 5).join(', ')}`);
    if (projectCount > 0) strengths.push(`Demonstrated hands-on experience with ${projectCount} documented technical project(s)`);
    if (hackathonCount > 0) strengths.push(`Competitive initiative with ${hackathonCount} verified hackathon participation(s)`);
    if (certCount > 0) strengths.push(`${certCount} verified professional certification(s) posted on file`);
    if (solvedProblemsCount > 0) strengths.push(`${solvedProblemsCount} coding problems solved in Vignan Code Arena`);
    if (strengths.length === 0) strengths.push('Good academic standing in ' + student.department.name);

    return {
      readinessScore: roadmap.profileStrengthScore,
      strengths,
      skillGaps: roadmap.prioritySkillsToLearn.map((s) => `${s.skill} — ${s.reason}`),
      recommendedCertifications: roadmap.nextCertifications.map((c) => `${c.title} (${c.provider})`),
      eligibleOpportunities: roadmap.matchingDrives,
      actionableFeedback: [
        'Use the AI Auto-Resume Studio to export your ATS Resume PDF incorporating your latest certificates & projects.',
        'Add live demo deployment URLs (Vercel, Render) and GitHub links to all your portfolio projects.',
        ...roadmap.weeklyActionPlan.slice(0, 2).map((w) => `${w.phase}: ${w.deliverables[0]}`),
      ],
    };
  }

  // ── 5. AI Faculty Talent Discovery (Permission-Scoped by Dept) ──
  async searchTalentAi(query: string, departmentId?: string, requester?: { role?: string; sub?: string }) {
    const qLower = query.toLowerCase().trim();
    const where: any = {};
    const isInstitutionWide =
      requester?.role === 'PRINCIPAL' || requester?.role === 'ADMIN' || requester?.role === 'TPO';

    if (!isInstitutionWide && requester?.sub) {
      const faculty = await this.safeQuery(
        () => this.prisma.faculty.findUnique({ where: { userId: requester.sub } }),
        null,
      );
      if (faculty) where.departmentId = faculty.departmentId;
    } else if (departmentId) {
      where.departmentId = departmentId;
    }

    const students = await this.prisma.student.findMany({
      where,
      include: {
        user: { select: { name: true, email: true } },
        department: true,
        section: true,
        skillProfile: true,
        projects: true,
        achievements: true,
        certifications: true,
      },
      take: 50,
    });

    const scored = students.map((s) => {
      let matchPoints = 0;
      const matchedAspects: string[] = [];

      const skills = [
        ...(s.skillProfile?.primarySkills || []),
        ...(s.skillProfile?.secondarySkills || []),
      ];
      for (const skill of skills) {
        if (qLower.includes(skill.toLowerCase()) || skill.toLowerCase().includes(qLower)) {
          matchPoints += 30;
          matchedAspects.push(`Skill: ${skill}`);
        }
      }

      for (const p of s.projects) {
        const text = `${p.title} ${p.description} ${p.technologies.join(' ')}`.toLowerCase();
        if (qLower.split(' ').some((word) => word.length > 2 && text.includes(word))) {
          matchPoints += 25;
          matchedAspects.push(`Project: ${p.title}`);
        }
      }

      for (const c of s.certifications) {
        const text = `${c.title} ${c.issuingOrg}`.toLowerCase();
        if (qLower.split(' ').some((word) => word.length > 2 && text.includes(word))) {
          matchPoints += 20;
          matchedAspects.push(`Certificate: ${c.title}`);
        }
      }

      for (const a of s.achievements) {
        const text = `${a.title} ${a.eventName || ''} ${a.category}`.toLowerCase();
        if (qLower.split(' ').some((word) => word.length > 2 && text.includes(word))) {
          matchPoints += 20;
          matchedAspects.push(`Achievement: ${a.title}`);
        }
      }

      return {
        id: s.id,
        name: s.user.name,
        email: s.user.email,
        rollNo: s.rollNo,
        department: s.department.code,
        section: s.section.name,
        currentYear: s.currentYear,
        skills,
        projectsCount: s.projects.length,
        achievementsCount: s.achievements.length,
        matchedAspects: Array.from(new Set(matchedAspects)),
        relevanceScore: Math.min(100, matchPoints),
      };
    });

    return scored
      .filter((s) => s.relevanceScore > 0 || query.length === 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  async submitFeedback(
    userId: string,
    role: string,
    body: { query: string; answerPreview?: string; rating: 'UP' | 'DOWN'; comment?: string },
  ) {
    return this.prisma.aiFeedback.create({
      data: {
        userId,
        role,
        query: (body.query || '').slice(0, 500),
        answerPreview: body.answerPreview ? body.answerPreview.slice(0, 300) : null,
        rating: body.rating === 'DOWN' ? 'DOWN' : 'UP',
        comment: body.comment || null,
      },
    });
  }
}
