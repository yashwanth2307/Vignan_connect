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

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);

  constructor(private prisma: PrismaService) {}

  // ── Centralized External LLM Caller with Multi-Provider Support ──
  private async callExternalLlm(
    systemPrompt: string,
    userMessage: string,
  ): Promise<string | null> {
    const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
    const apiKey =
      process.env.AI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return null;
    }

    try {
      if (provider === 'gemini' || process.env.GEMINI_API_KEY) {
        const model = process.env.AI_MODEL || 'gemini-1.5-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}\n\nUser Question:\n${userMessage}` }],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 1024,
            },
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          this.logger.warn(`Gemini API error (${res.status}): ${errText}`);
          return null;
        }

        const json = await res.json();
        const candidate = json.candidates?.[0]?.content?.parts?.[0]?.text;
        return candidate || null;
      }

      if (provider === 'openai' || process.env.OPENAI_API_KEY) {
        const model = process.env.AI_MODEL || 'gpt-4o-mini';
        const url = 'https://api.openai.com/v1/chat/completions';

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userMessage },
            ],
            temperature: 0.2,
          }),
        });

        if (!res.ok) {
          this.logger.warn(`OpenAI API error (${res.status})`);
          return null;
        }

        const json = await res.json();
        return json.choices?.[0]?.message?.content || null;
      }
    } catch (err: any) {
      this.logger.warn(`LLM invocation failed, using database RAG synthesis: ${err.message}`);
    }

    return null;
  }

  // ── 1. AI Campus Assistant (Role-Authorized Querying with Grounded RAG) ──
  async processQuery(userId: string, role: string, message: string, ipAddress?: string) {
    const q = message.trim();
    const citations: Citation[] = [];
    let contextData = '';
    let defaultAnswer = '';

    if (role === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
        include: {
          user: true,
          department: true,
          regulation: true,
          section: true,
          attendanceRecords: {
            include: { attendanceSession: { include: { courseOffering: { include: { subject: true } } } } },
          },
          marks: {
            where: { status: 'RELEASED' },
            include: { subject: true, semester: true },
          },
          feeDues: true,
        },
      });

      if (student) {
        // Attendance metrics
        const total = student.attendanceRecords.length;
        const present = student.attendanceRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OD').length;
        const attPct = total > 0 ? Math.round((present / total) * 100) : 100;

        // Marks summary
        const passedMarks = student.marks.map((m) => `${m.subject.code} (${m.subject.title}): Internal=${m.internal || 0}, External=${m.external || 0}, Final=${m.final || 0}`);

        // Fee dues summary
        const pendingFee = student.feeDues.reduce((acc, curr) => acc + curr.balanceDue, 0);

        contextData = `
Student Information:
- Name: ${student.user.name}
- Roll No: ${student.rollNo}
- Department: ${student.department.name} (${student.department.code})
- Regulation: ${student.regulation?.code || 'R22'}
- Semester: ${student.currentSemester}
- Overall Attendance: ${attPct}% (${present}/${total} sessions attended)
- Released Subject Marks: ${passedMarks.length > 0 ? passedMarks.join('; ') : 'No semester marks released yet'}
- Outstanding Fee Dues: ₹${pendingFee.toLocaleString('en-IN')}
`;

        citations.push({
          type: 'ATTENDANCE_RECORD',
          id: student.id,
          title: 'Official Attendance Register',
          link: '/dashboard/student/attendance',
        });
        citations.push({
          type: 'MARKS_LEDGER',
          id: student.id,
          title: 'Examination Grade Sheet',
          link: '/dashboard/student/marks',
        });
        citations.push({
          type: 'FEES_LEDGER',
          id: student.id,
          title: 'Student Fee Ledger',
          link: '/dashboard/fees',
        });

        // High precision deterministic answer for fallback
        const lower = q.toLowerCase();
        if (lower.includes('attendance') || lower.includes('percentage') || lower.includes('present') || lower.includes('absent')) {
          defaultAnswer = `Hello **${student.user.name}**, your verified attendance is **${attPct}%** (${present} attended out of ${total} total sessions).\n\n${attPct >= 75 ? '✅ You are in good academic standing above the university threshold (75%).' : '⚠️ **Warning:** Your attendance is below 75%. Please meet your faculty mentor immediately.'}`;
        } else if (lower.includes('mark') || lower.includes('result') || lower.includes('grade')) {
          defaultAnswer = student.marks.length > 0
            ? `Here are your published semester marks for **${student.user.name}**:\n\n` +
              student.marks.map((m) => `• **${m.subject.title}** (${m.subject.code}): Internal **${m.internal ?? '-'}**, External **${m.external ?? '-'}**, Final **${m.final ?? '-'}**`).join('\n')
            : `No semester examination marks have been officially published yet for your account.`;
        } else if (lower.includes('fee') || lower.includes('due') || lower.includes('receipt') || lower.includes('pay')) {
          defaultAnswer = pendingFee > 0
            ? `Your currently recorded outstanding fee balance is **₹${pendingFee.toLocaleString('en-IN')}**. You can clear dues or download receipts from the fee portal.`
            : `✅ Your institutional fee records are fully cleared with **₹0** outstanding dues.`;
        } else {
          defaultAnswer = `Hello **${student.user.name}** (${student.rollNo}), B.Tech ${student.department.code}. Your overall attendance is **${attPct}%** and outstanding balance is **₹${pendingFee.toLocaleString('en-IN')}**. Let me know if you would like details on attendance, marks, timetable, assignments, or campus announcements.`;
        }
      }
    } else if (role === 'FACULTY' || role === 'HOD') {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId },
        include: {
          user: true,
          department: true,
          courseOfferings: { include: { subject: true, section: true } },
        },
      });

      if (faculty) {
        const classes = faculty.courseOfferings.map((co) => `${co.subject.title} (${co.section.name})`).join(', ');
        contextData = `
Faculty Information:
- Name: ${faculty.user.name}
- Employee ID: ${faculty.empId}
- Department: ${faculty.department.name}
- Assigned Class Offerings: ${classes || 'No active classes assigned'}
`;
        citations.push({
          type: 'FACULTY_CLASSES',
          id: faculty.id,
          title: 'My Course Sections',
          link: '/dashboard/faculty/classes',
        });
        defaultAnswer = `Welcome **${faculty.user.name}** (${faculty.department.code}). You are assigned to: ${classes || 'no sections currently'}. You can mark attendance, review assignments, and discover student talent from your dashboard.`;
      }
    } else {
      contextData = `User Role: ${role}. Institution: Vignan Institute of Technology and Science (Autonomous).`;
      defaultAnswer = `Welcome to V-Connect 2.0 AI Campus Assistant. You are logged in with role **${role}**. How can I assist you with institutional records today?`;
    }

    const systemPrompt = `You are V-Connect 2.0 AI Campus Assistant for Vignan Institute of Technology and Science (Autonomous).
Provide a concise, professional, and helpful response to the user.
Use ONLY the verified institutional records provided in the context below.
Never expose private data of another student. Do not invent grades, attendances, or achievements.
Context:
${contextData}`;

    const llmAnswer = await this.callExternalLlm(systemPrompt, q);
    const finalAnswer = llmAnswer || defaultAnswer;

    // Persist AI Audit Log for institutional compliance
    try {
      await this.prisma.aiAuditLog.create({
        data: {
          userId,
          query: q,
          intent: 'AUTHORIZED_CAMPUS_ASSISTANT',
          recordsAccessedJson: JSON.stringify(citations),
          ipAddress: ipAddress || '127.0.0.1',
        },
      });
    } catch {}

    return {
      answer: finalAnswer,
      citations,
      intent: 'AUTHORIZED_CAMPUS_ASSISTANT',
      provider: process.env.AI_PROVIDER || 'gemini',
    };
  }

  // ── 2. AI Student Profile Review & Skill-Gap Analysis ──
  async reviewStudentProfile(userId: string): Promise<ProfileReviewResult> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: true,
        department: true,
        skillProfile: true,
        certifications: true,
        projects: true,
        experiences: true,
        achievements: true,
        marks: { where: { status: 'RELEASED' } },
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const primarySkills = student.skillProfile?.primarySkills || [];
    const secondarySkills = student.skillProfile?.secondarySkills || [];
    const allSkills = [...primarySkills, ...secondarySkills];
    const projectCount = student.projects.length;
    const certCount = student.certifications.length;
    const expCount = student.experiences.length;
    const hackathonCount = student.achievements.filter((a) => a.category === 'HACKATHON').length;

    // Fetch active placement drives to match
    const activeDrives = await this.prisma.placementDrive.findMany({
      where: { isActive: true },
      take: 4,
    });

    // Calculate baseline completeness & readiness score
    let score = 20; // Base info
    if (allSkills.length >= 3) score += 20;
    if (projectCount >= 1) score += 20;
    if (projectCount >= 2) score += 10;
    if (certCount >= 1) score += 15;
    if (expCount >= 1) score += 10;
    if (hackathonCount >= 1) score += 5;
    score = Math.min(100, score);

    // Identify strengths
    const strengths: string[] = [];
    if (allSkills.length > 0) strengths.push(`Foundational technical skill set in: ${allSkills.slice(0, 4).join(', ')}`);
    if (projectCount > 0) strengths.push(`Demonstrated hands-on experience with ${projectCount} documented technical project(s)`);
    if (hackathonCount > 0) strengths.push(`Competitive initiative with ${hackathonCount} verified hackathon participation(s)`);
    if (certCount > 0) strengths.push(`${certCount} verified professional certification(s) logged on file`);
    if (strengths.length === 0) strengths.push('Good academic standing in ' + student.department.name);

    // Identify skill gaps
    const skillGaps: string[] = [];
    const lowerSkills = allSkills.map((s) => s.toLowerCase());
    if (!lowerSkills.some((s) => s.includes('cloud') || s.includes('aws') || s.includes('docker'))) {
      skillGaps.push('Cloud & DevOps deployments (AWS, Docker, CI/CD pipelines)');
    }
    if (!lowerSkills.some((s) => s.includes('sql') || s.includes('database') || s.includes('postgres') || s.includes('mongo'))) {
      skillGaps.push('Production database modeling and indexing (PostgreSQL, MongoDB)');
    }
    if (!lowerSkills.some((s) => s.includes('test') || s.includes('jest') || s.includes('tdd'))) {
      skillGaps.push('Automated unit testing and system integration (Jest, Cypress)');
    }
    if (projectCount < 2) {
      skillGaps.push('Full-stack architecture portfolio (recommend at least 2 deployed applications with live URLs)');
    }

    // Recommended certifications
    const recommendedCertifications: string[] = [
      'AWS Certified Cloud Practitioner or Solutions Architect Associate',
      'Meta Front-End or Back-End Professional Certificate',
      'PostgreSQL / Oracle Certified Database Associate',
      'Kubernetes and Cloud Native Associate (KCNA)',
    ];

    // Evaluate matching opportunities
    const eligibleOpportunities = activeDrives.map((d) => {
      let match = 70;
      if (allSkills.length >= 3) match += 15;
      if (projectCount >= 1) match += 10;
      return {
        company: d.companyName,
        role: d.role,
        packageLPA: d.packageLPA,
        matchPercentage: Math.min(95, match),
      };
    });

    const actionableFeedback: string[] = [
      'Add live demo deployment URLs (Vercel, Render) and GitHub links to all your portfolio projects.',
      'Document your specific role and contributions for team projects to highlight leadership and collaboration.',
      'Complete a cloud deployment certification to stand out in technical shortlists.',
    ];

    return {
      readinessScore: score,
      strengths,
      skillGaps,
      recommendedCertifications,
      eligibleOpportunities,
      actionableFeedback,
    };
  }

  // ── 3. AI Faculty Talent Discovery (Find Students by Skills/Projects) ──
  async searchTalentAi(query: string, departmentId?: string) {
    const qLower = query.toLowerCase().trim();
    const where: any = {};
    if (departmentId) where.departmentId = departmentId;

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

    // Score candidates based on query matches in skills, projects, and achievements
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
}
