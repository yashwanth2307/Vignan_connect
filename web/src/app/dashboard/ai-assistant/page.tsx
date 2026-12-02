'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Bot, Send, Sparkles, ExternalLink, ShieldCheck, ArrowRight, User,
  FileText, Download, Compass, CheckCircle2, AlertCircle, BookOpen,
  Briefcase, Award, Code2, Loader2, RefreshCw, Edit3, Eye, KeyRound, ThumbsUp, ThumbsDown
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';
import {
  downloadResumePdf,
  downloadResumeDoc,
  ResumeData,
  ResumeTemplateStyle,
} from '@/lib/resume-generator';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  citations?: Array<{ type: string; id: string; title: string; link: string }>;
  timestamp: string;
  provider?: string;
  dataSources?: string[];
  queryText?: string;
  feedback?: 'UP' | 'DOWN';
}

const ROLE_PROMPTS: Record<string, string[]> = {
  STUDENT: [
    'Build my ATS resume from my profile, activity & certificates',
    'What skills & courses should I learn next based on my profile?',
    'Review my posted certificates and suggest next certifications',
    'What is my overall attendance percentage and fee status?',
    'What are my published internal & semester marks?',
  ],
  PRINCIPAL: [
    'How is the college performing overall across departments this semester?',
    'Which departments have attendance shortages or require academic attention?',
    'Summarize active placement drives and outstanding fee statistics',
    'How many approval requests are pending Principal review?',
  ],
  ADMIN: [
    'Show my assigned admin permissions and operational scope',
    'How many inactive accounts and pending admission applications exist?',
    'Summarize student strength and bulk import validation checklist',
  ],
  HOD: [
    'Which sections or students in my department have attendance shortages?',
    'Find students with Python, AI, or web development projects in my department',
    'Summarize pending faculty leaves and department overview',
  ],
  FACULTY: [
    'What classes am I assigned to and how is attendance looking?',
    'Find students in my department with React, Python, or hackathon experience',
    'Which students in my department have attendance below 75%?',
  ],
  EXAM_CELL: [
    'Summarize pending marks verification, released results, and hall tickets',
    'Check examination readiness across active exam sessions',
  ],
  TPO: [
    'Summarize active placement drives and student application pipeline',
    'How do backend CGPA, branch, and backlog rules protect drive eligibility?',
  ],
  FEE_ADMIN: [
    'Summarize total fee collected, outstanding dues, and bus commuters',
  ],
  LIBRARY_ADMIN: [
    'Show library book availability, issued copies, overdue count, and low stock',
  ],
};

const getRoleWelcomeMessage = (role?: string, name?: string): string => {
  const greeting = `Hello ${name || ''}! I am your **V-Connect 2.0 Smart Campus AI Assistant**`;
  switch (role) {
    case 'PRINCIPAL':
      return `${greeting} (**Principal Executive Advisor**).\n\nI have live institutional access across all departments to help you:\n• **Institution-Wide Monitoring** — overall student/faculty strength, attendance health & semester pass rates\n• **Placement & Fee Oversight** — drive progress, verified packages, and outstanding fee dues\n• **Approval & Accreditation Readiness** — pending Principal approvals, NAAC/NBA metrics & research publications`;
    case 'ADMIN':
      return `${greeting} (**Administrator Operations Copilot**).\n\nI assist you within your assigned RBAC permissions to:\n• **Monitor Accounts & Admissions** — active/inactive users, student bulk import checks & department strength\n• **Track Academic Structure** — subjects, sections, regulations & timetable coverage\n• **Audit & Operations** — review operational summaries and institutional reports`;
    case 'HOD':
      return `${greeting} (**Head of Department Copilot**).\n\nI connect directly to your department's live records to:\n• **Monitor Department Health** — section-wise attendance shortages, at-risk students & mentor alerts\n• **Faculty & Research Oversight** — pending faculty leaves, workload & department publications\n• **Discover Student Talent** — find students in your department by skills, projects & certifications`;
    case 'FACULTY':
      return `${greeting} (**Faculty Teaching & Mentoring Copilot**).\n\nI connect directly with your allocated subjects and sections to:\n• **Spot Danger-Zone Students** — identify students with low marks or attendance <75% in your classes\n• **Track Teaching & LMS** — review your allocated sections, topics taught & quiz analytics\n• **Discover Student Talent** — find students with React, Python, AI, or hackathon skills`;
    case 'EXAM_CELL':
      return `${greeting} (**Exam Cell Operations Copilot**).\n\nI connect with examination records to help you:\n• **Track Exam Readiness** — active exam sessions, barcode scripts & faculty evaluation progress\n• **Verify Marks & Results** — pending marks verification, released results & hall ticket status`;
    case 'TPO':
      return `${greeting} (**Training & Placement Copilot**).\n\nI connect with campus placement & internship drives to:\n• **Summarize Drive Pipeline** — active placement drives, internship listings & student applications\n• **Check Eligibility Rules** — verify branch, CGPA & backlog criteria across cohorts`;
    case 'FEE_ADMIN':
      return `${greeting} (**Fee Administration Copilot**).\n\nI connect with live fee ledgers and transport records to:\n• **Track Collections & Dues** — total tuition collected, pending balances & quota breakdowns\n• **Monitor Bus Pass Eligibility** — active bus commuters and pending transport fees`;
    case 'LIBRARY_ADMIN':
      return `${greeting} (**Library Operations Copilot**).\n\nI connect with the library catalog and circulation ledger to:\n• **Track Inventory & Circulation** — total titles, available vs issued copies & low-stock alerts\n• **Monitor Overdue Books** — active borrowers and overdue returns`;
    default:
      return `${greeting}.\n\nI connect directly with your verified profile, posted certifications, projects, coding activity, attendance, and semester marks to:\n• **Auto-Generate ATS Resumes** (real PDF & Word export — not webpage prints)\n• **Recommend What to Learn Next** based on your skills, branch, and placement targets\n• **Check Section Materials & Deadlines** uploaded by your allocated faculty`;
  }
};

function AiAssistantWorkspace() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const isStudent = user?.role === 'STUDENT';

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'chat' | 'resume' | 'roadmap'>(
    initialTab === 'resume' && isStudent
      ? 'resume'
      : initialTab === 'roadmap' && isStudent
      ? 'roadmap'
      : 'chat',
  );

  // Engine status
  const [aiStatus, setAiStatus] = useState<any>(null);

  // Chat state
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: getRoleWelcomeMessage(user?.role, user?.name),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  useEffect(() => {
    if (user?.role) {
      setMessages((prev) => {
        if (prev.length === 1 && prev[0].role === 'assistant') {
          return [{ ...prev[0], content: getRoleWelcomeMessage(user.role, user.name) }];
        }
        return prev;
      });
    }
  }, [user?.role, user?.name]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Resume Studio state
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [customInstructions, setCustomInstructions] = useState('');
  const [templateStyle, setTemplateStyle] = useState<ResumeTemplateStyle>('CLASSIC_ATS');
  const [resumeData, setResumeData] = useState<ResumeData | null>(null);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [editingSummary, setEditingSummary] = useState(false);

  // Learning Roadmap state
  const [roadmapRole, setRoadmapRole] = useState('Industry-Ready Software & Core Engineer');
  const [roadmapData, setRoadmapData] = useState<any>(null);
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  useEffect(() => {
    api.get<any>('/ai-assistant/status')
      .then((res) => setAiStatus(res))
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (isStudent && activeTab === 'resume' && !resumeData && !resumeLoading) {
      handleGenerateResume();
    }
    if (isStudent && activeTab === 'roadmap' && !roadmapData && !roadmapLoading) {
      handleGenerateRoadmap();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isStudent]);

  const handleSend = async (queryText?: string) => {
    const text = (queryText || input).trim();
    if (!text || chatLoading) return;

    const userMsg: Message = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setChatLoading(true);

    try {
      const historyPayload = nextMessages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await api.post<any>('/ai-assistant/query', {
        message: text,
        history: historyPayload,
      });
      const assistantMsg: Message = {
        role: 'assistant',
        content: res.answer,
        citations: res.citations,
        provider: res.provider,
        dataSources: res.dataSources,
        queryText: text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'I encountered an error retrieving institutional records. Click retry or try again in a moment.',
          queryText: text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleFeedback = async (idx: number, rating: 'UP' | 'DOWN') => {
    const target = messages[idx];
    if (!target) return;
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, feedback: rating } : m)));
    try {
      await api.post('/ai-assistant/feedback', {
        query: target.queryText || 'Campus AI Query',
        answerPreview: target.content.slice(0, 200),
        rating,
      });
    } catch {}
  };

  const handleGenerateResume = async () => {
    if (resumeLoading) return;
    setResumeLoading(true);
    try {
      const res = await api.post<ResumeData>('/ai-assistant/generate-resume', {
        targetRole: targetRole.trim() || 'Software Engineer',
        customInstructions: customInstructions.trim() || undefined,
      });
      setResumeData(res);
    } catch (err: any) {
      alert(err.message || 'Failed to synthesize resume from profile');
    } finally {
      setResumeLoading(false);
    }
  };

  const handleGenerateRoadmap = async () => {
    if (roadmapLoading) return;
    setRoadmapLoading(true);
    try {
      const res = await api.post<any>('/ai-assistant/learning-roadmap', {
        targetRole: roadmapRole.trim() || 'Industry-Ready Engineer',
      });
      setRoadmapData(res);
    } catch (err: any) {
      alert(err.message || 'Failed to generate learning roadmap');
    } finally {
      setRoadmapLoading(false);
    }
  };

  const prompts = ROLE_PROMPTS[user?.role || 'STUDENT'] || ROLE_PROMPTS.STUDENT;

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-gradient-to-r from-indigo-500/10 via-blue-500/10 to-purple-500/5 dark:from-indigo-950/50 dark:via-blue-950/30 rounded-2xl border border-indigo-100 dark:border-indigo-900/60 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex flex-wrap items-center gap-2">
              Smart Campus AI Assistant
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {aiStatus?.llmActive ? `Generative AI (${aiStatus.provider})` : 'Profile Intelligence Engine'}
              </span>
            </h1>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              AI career mentor, automated ATS resume builder from your activity &amp; certificates, and personalized learning advisor.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiStatus && !aiStatus.llmActive && (
            <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300 font-medium px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
              <KeyRound className="w-3.5 h-3.5" /> Add GEMINI_API_KEY in server env for LLM mode
            </div>
          )}
          <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-4 h-4" /> Verified Records
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      {isStudent && (
        <div className="flex flex-wrap gap-2 border-b border-[hsl(var(--border))] pb-2">
          <Button
            variant={activeTab === 'chat' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('chat')}
            className="gap-1.5 text-xs font-semibold"
          >
            <Bot className="w-4 h-4" /> AI Career &amp; Campus Chat
          </Button>
          <Button
            variant={activeTab === 'resume' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('resume')}
            className="gap-1.5 text-xs font-semibold"
          >
            <FileText className="w-4 h-4" /> AI Auto-Resume Studio
            <Badge className="ml-1 text-[9px] bg-emerald-600 text-white border-none">PDF / DOC</Badge>
          </Button>
          <Button
            variant={activeTab === 'roadmap' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('roadmap')}
            className="gap-1.5 text-xs font-semibold"
          >
            <Compass className="w-4 h-4" /> What to Learn Roadmap
          </Button>
          <Link href="/dashboard/student/profile" className="ml-auto">
            <Button variant="outline" size="sm" className="text-xs gap-1.5">
              <Award className="w-3.5 h-3.5 text-blue-600" /> Update Certificates &amp; Skills
            </Button>
          </Link>
        </div>
      )}

      {/* ══════════════════ TAB 1: CONVERSATIONAL AI CHAT ══════════════════ */}
      {activeTab === 'chat' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-gray-400 font-medium shrink-0 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Try asking:
            </span>
            {prompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => handleSend(prompt)}
                disabled={chatLoading}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 dark:hover:border-indigo-600 text-gray-700 dark:text-gray-300 whitespace-nowrap transition-colors shadow-2xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4 sm:p-6 space-y-4 min-h-[420px] max-h-[560px] overflow-y-auto">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={idx}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-sm leading-relaxed space-y-3 ${
                        isUser
                          ? 'bg-blue-600 text-white rounded-br-xs'
                          : 'bg-gray-50 dark:bg-gray-900/70 text-gray-900 dark:text-gray-100 border border-gray-100 dark:border-gray-700/60 rounded-bl-xs'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>

                      {!isUser && isStudent && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveTab('resume')}
                            className="h-7 text-[11px] gap-1"
                          >
                            <FileText className="w-3 h-3 text-blue-600" /> Open Resume Studio
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveTab('roadmap')}
                            className="h-7 text-[11px] gap-1"
                          >
                            <Compass className="w-3 h-3 text-emerald-600" /> View Learning Roadmap
                          </Button>
                        </div>
                      )}

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="pt-2 border-t border-gray-200/50 dark:border-gray-600/50 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                            <ExternalLink className="w-3 h-3" /> Official Campus Modules
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {msg.citations.map((c, cIdx) => (
                              <Link
                                key={cIdx}
                                href={c.link}
                                className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-gray-800 border border-indigo-100 dark:border-indigo-900/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs text-indigo-700 dark:text-indigo-300 font-medium transition-colors"
                              >
                                <span className="truncate">{c.title}</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-1 text-indigo-400" />
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className={`text-[10px] flex flex-wrap justify-between items-center gap-2 ${isUser ? 'text-blue-100' : 'text-gray-400'}`}>
                        <div className="flex items-center gap-2">
                          <span>{msg.provider ? `via ${msg.provider}` : ''}</span>
                          {msg.dataSources?.map((src, si) => (
                            <span key={si} className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 text-[9px] font-medium">
                              {src}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          {!isUser && idx > 0 && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleFeedback(idx, 'UP')}
                                className={`p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-800 ${msg.feedback === 'UP' ? 'text-emerald-600' : ''}`}
                                title="Helpful answer"
                              >
                                <ThumbsUp className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleFeedback(idx, 'DOWN')}
                                className={`p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-800 ${msg.feedback === 'DOWN' ? 'text-red-500' : ''}`}
                                title="Report inaccurate answer"
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <span>{msg.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}

              {chatLoading && (
                <div className="flex gap-3 justify-start items-center">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900 text-xs text-gray-500 animate-pulse border border-gray-100 dark:border-gray-700">
                    Analyzing your profile, certificates, activity, and institutional records...
                  </div>
                </div>
              )}
            </CardContent>

            <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex items-center gap-2">
              <Input
                placeholder="Ask about your resume, what to learn next, certificates, attendance, or marks..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                disabled={chatLoading}
                className="flex-1 bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
              <Button
                onClick={() => handleSend()}
                disabled={!input.trim() || chatLoading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs px-4"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ══════════════════ TAB 2: AI AUTO-RESUME STUDIO ══════════════════ */}
      {isStudent && activeTab === 'resume' && (
        <div className="space-y-6">
          {/* Controls Bar */}
          <Card className="border-[hsl(var(--border))]">
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Target Job / Placement Role</label>
                  <Input
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Full-Stack Developer, Data Analyst"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Focus Note (optional)</label>
                  <Input
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="e.g. Highlight AWS cert & backend projects"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Resume Template Style</label>
                  <select
                    value={templateStyle}
                    onChange={(e) => setTemplateStyle(e.target.value as ResumeTemplateStyle)}
                    className="w-full h-9 rounded-md border border-[hsl(var(--input))] bg-[hsl(var(--background))] px-2.5 text-sm"
                  >
                    <option value="CLASSIC_ATS">Classic ATS Serif (Recruiter Preferred)</option>
                    <option value="MODERN_ACCENT">Modern Clean Blue Accent</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleGenerateResume}
                    disabled={resumeLoading}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                  >
                    {resumeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    {resumeLoading ? 'Synthesizing...' : 'Generate Resume'}
                  </Button>
                </div>
              </div>

              {resumeData && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[hsl(var(--border))]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                      ATS Score: {resumeData.atsAnalysis?.score || 75}%
                    </span>
                    <span className="text-[hsl(var(--muted-foreground))]">
                      Auto-pulled <strong>{resumeData.projects?.length || 0} projects</strong>,{' '}
                      <strong>{resumeData.certifications?.length || 0} certificates</strong>,{' '}
                      <strong>{resumeData.experience?.length || 0} experiences</strong> &amp; coding activity
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingSummary(!editingSummary)}
                      className="text-xs gap-1.5"
                    >
                      {editingSummary ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                      {editingSummary ? 'Done Editing' : 'Edit Summary'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadResumeDoc(resumeData)}
                      className="text-xs gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download .DOC
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => downloadResumePdf(resumeData, templateStyle)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Real PDF Resume
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {resumeLoading && !resumeData ? (
            <div className="py-20 text-center space-y-3">
              <Loader2 className="w-9 h-9 animate-spin mx-auto text-indigo-600" />
              <p className="text-sm font-medium">Reading your profile, posted certificates, projects, and campus activity to build your ATS resume...</p>
            </div>
          ) : resumeData ? (
            <div className="grid lg:grid-cols-3 gap-6 items-start">
              {/* Live A4 Resume Sheet Preview */}
              <div className="lg:col-span-2 bg-white text-gray-900 rounded-xl shadow-lg border border-gray-200 p-6 sm:p-10 space-y-5 font-sans">
                {/* Resume Header */}
                <div className={`text-center pb-3 ${templateStyle === 'MODERN_ACCENT' ? 'bg-blue-50/70 -mx-6 -mt-6 px-6 pt-6 pb-4 rounded-t-xl border-b border-blue-200' : 'border-b border-gray-300'}`}>
                  <h2 className={`text-2xl font-extrabold tracking-wide uppercase ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-900' : 'text-gray-900'}`}>
                    {resumeData.header.fullName}
                  </h2>
                  <p className="text-xs italic text-gray-600 mt-1">{resumeData.header.headline}</p>
                  <p className="text-[11px] text-gray-700 mt-1.5">
                    {[resumeData.header.email, resumeData.header.phone !== '+91 —' ? resumeData.header.phone : '', resumeData.header.location, `Roll No: ${resumeData.header.rollNo}`]
                      .filter(Boolean)
                      .join('  |  ')}
                  </p>
                  {(resumeData.header.links?.github || resumeData.header.links?.linkedin || resumeData.header.links?.portfolio) && (
                    <p className="text-[11px] text-blue-700 mt-1 break-all">
                      {[resumeData.header.links?.github, resumeData.header.links?.linkedin, resumeData.header.links?.portfolio].filter(Boolean).join('  |  ')}
                    </p>
                  )}
                </div>

                {/* Professional Summary */}
                <section className="space-y-1.5">
                  <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                    Professional Summary
                  </h3>
                  {editingSummary ? (
                    <textarea
                      rows={3}
                      value={resumeData.professionalSummary}
                      onChange={(e) => setResumeData({ ...resumeData, professionalSummary: e.target.value })}
                      className="w-full text-xs p-2 border border-blue-300 rounded bg-blue-50/30 text-gray-900"
                    />
                  ) : (
                    <p className="text-xs leading-relaxed text-gray-800">{resumeData.professionalSummary}</p>
                  )}
                </section>

                {/* Education */}
                <section className="space-y-1.5">
                  <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                    Education
                  </h3>
                  {resumeData.education.map((edu, i) => (
                    <div key={i} className="text-xs space-y-0.5">
                      <div className="flex justify-between font-bold text-gray-900">
                        <span>{edu.institution}</span>
                        <span className="text-gray-600 font-normal">{edu.period}</span>
                      </div>
                      <div className="flex justify-between italic text-gray-700">
                        <span>{edu.degree}</span>
                        <span className="font-semibold not-italic text-gray-900">{edu.scoreLabel}</span>
                      </div>
                      <ul className="list-disc pl-5 text-gray-700 space-y-0.5 pt-0.5">
                        {edu.highlights?.map((h, hi) => <li key={hi}>{h}</li>)}
                      </ul>
                    </div>
                  ))}
                </section>

                {/* Technical Skills */}
                <section className="space-y-1">
                  <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                    Technical Skills
                  </h3>
                  <div className="text-xs space-y-1 text-gray-800">
                    {resumeData.technicalSkills?.languages?.length > 0 && (
                      <p><strong>Languages:</strong> {resumeData.technicalSkills.languages.join(', ')}</p>
                    )}
                    {resumeData.technicalSkills?.frameworksAndLibraries?.length > 0 && (
                      <p><strong>Frameworks &amp; Libraries:</strong> {resumeData.technicalSkills.frameworksAndLibraries.join(', ')}</p>
                    )}
                    {resumeData.technicalSkills?.databasesAndCloud?.length > 0 && (
                      <p><strong>Databases &amp; Cloud:</strong> {resumeData.technicalSkills.databasesAndCloud.join(', ')}</p>
                    )}
                    {resumeData.technicalSkills?.toolsAndCore?.length > 0 && (
                      <p><strong>Tools &amp; Core Engineering:</strong> {resumeData.technicalSkills.toolsAndCore.join(', ')}</p>
                    )}
                  </div>
                </section>

                {/* Experience */}
                {resumeData.experience?.length > 0 && (
                  <section className="space-y-2">
                    <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                      Experience &amp; Internships
                    </h3>
                    {resumeData.experience.map((exp, i) => (
                      <div key={i} className="text-xs space-y-0.5">
                        <div className="flex justify-between font-bold text-gray-900">
                          <span>{exp.role} — {exp.organization}</span>
                          <span className="font-normal text-gray-600">{exp.period}</span>
                        </div>
                        <ul className="list-disc pl-5 text-gray-700 space-y-0.5">
                          {exp.bullets?.map((b, bi) => <li key={bi}>{b}</li>)}
                        </ul>
                      </div>
                    ))}
                  </section>
                )}

                {/* Projects */}
                {resumeData.projects?.length > 0 && (
                  <section className="space-y-2">
                    <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                      Academic &amp; Technical Projects
                    </h3>
                    {resumeData.projects.map((p, i) => (
                      <div key={i} className="text-xs space-y-0.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-bold text-gray-900">
                            {p.title}{' '}
                            {p.techStack?.length > 0 && (
                              <span className="font-normal italic text-gray-600">[{p.techStack.join(', ')}]</span>
                            )}
                          </span>
                          {(p.githubUrl || p.liveUrl) && (
                            <span className="text-[11px] text-blue-700">
                              {p.githubUrl ? 'GitHub ' : ''}{p.liveUrl ? '• Live Demo' : ''}
                            </span>
                          )}
                        </div>
                        <ul className="list-disc pl-5 text-gray-700 space-y-0.5">
                          {p.bullets?.map((b, bi) => <li key={bi}>{b}</li>)}
                        </ul>
                      </div>
                    ))}
                  </section>
                )}

                {/* Certifications */}
                {resumeData.certifications?.length > 0 && (
                  <section className="space-y-1">
                    <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                      Certifications &amp; Verified Credentials
                    </h3>
                    <ul className="list-disc pl-5 text-xs text-gray-800 space-y-0.5">
                      {resumeData.certifications.map((c, i) => (
                        <li key={i}>
                          <strong>{c.title}</strong> — {c.issuingOrg}
                          {c.issueDate ? ` (${c.issueDate})` : ''}
                          {c.credentialId ? ` [ID: ${c.credentialId}]` : ''}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Achievements & Activity */}
                {resumeData.achievementsAndActivity?.length > 0 && (
                  <section className="space-y-1">
                    <h3 className={`text-xs font-bold uppercase tracking-wider border-b pb-0.5 ${templateStyle === 'MODERN_ACCENT' ? 'text-blue-800 border-blue-200' : 'text-gray-900 border-gray-300'}`}>
                      Achievements, Coding &amp; Campus Activity
                    </h3>
                    <ul className="list-disc pl-5 text-xs text-gray-800 space-y-0.5">
                      {resumeData.achievementsAndActivity.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              {/* Right Sidebar: ATS Analysis & Quick Actions */}
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span>ATS Resume Strength</span>
                      <span className="text-lg font-extrabold text-indigo-600">{resumeData.atsAnalysis?.score || 75}%</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="w-full bg-gray-200 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all"
                        style={{ width: `${resumeData.atsAnalysis?.score || 75}%` }}
                      />
                    </div>

                    {resumeData.atsAnalysis?.strengths && resumeData.atsAnalysis.strengths.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> What Looks Strong
                        </p>
                        <ul className="space-y-1 pl-4 list-disc text-[hsl(var(--muted-foreground))]">
                          {resumeData.atsAnalysis.strengths.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}

                    {resumeData.atsAnalysis?.improvements && resumeData.atsAnalysis.improvements.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> How to Boost Score
                        </p>
                        <ul className="space-y-1 pl-4 list-disc text-[hsl(var(--muted-foreground))]">
                          {resumeData.atsAnalysis.improvements.map((imp, i) => <li key={i}>{imp}</li>)}
                        </ul>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[hsl(var(--border))] space-y-2">
                      <p className="text-[11px] text-[hsl(var(--muted-foreground))]">
                        Missing a certificate or project on this resume? Add it to your Career Profile and click <strong>Generate Resume</strong> again!
                      </p>
                      <Link href="/dashboard/student/profile" className="block">
                        <Button variant="outline" size="sm" className="w-full text-xs">
                          + Add Projects or Certificates
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* ══════════════════ TAB 3: WHAT TO LEARN NEXT ROADMAP ══════════════════ */}
      {isStudent && activeTab === 'roadmap' && (
        <div className="space-y-6">
          <Card>
            <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 space-y-1 w-full">
                <label className="text-xs font-semibold">Career Goal / Target Role for Learning Advice</label>
                <Input
                  value={roadmapRole}
                  onChange={(e) => setRoadmapRole(e.target.value)}
                  placeholder="e.g. Full-Stack Developer, AI/ML Engineer, Core Embedded Engineer"
                />
              </div>
              <Button
                onClick={handleGenerateRoadmap}
                disabled={roadmapLoading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shrink-0"
              >
                {roadmapLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
                {roadmapLoading ? 'Analyzing Profile...' : 'Refresh Learning Recommendations'}
              </Button>
            </CardContent>
          </Card>

          {roadmapLoading && !roadmapData ? (
            <div className="py-20 text-center space-y-3">
              <Loader2 className="w-9 h-9 animate-spin mx-auto text-indigo-600" />
              <p className="text-sm font-medium">Evaluating your branch, semester marks, current skills, posted certificates, and active placement drives...</p>
            </div>
          ) : roadmapData ? (
            <div className="space-y-6">
              {/* Track Overview */}
              <Card className="border-indigo-200 dark:border-indigo-900 bg-gradient-to-r from-indigo-50/50 to-transparent dark:from-indigo-950/30">
                <CardContent className="p-5 flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Recommended Personalized Track
                    </span>
                    <h2 className="text-xl font-bold">{roadmapData.recommendedTrack}</h2>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] max-w-2xl">
                      {roadmapData.currentLevelAssessment}
                    </p>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-indigo-100 dark:border-indigo-800 text-center shrink-0">
                    <p className="text-[10px] uppercase font-bold text-[hsl(var(--muted-foreground))]">Career Readiness</p>
                    <p className="text-2xl font-extrabold text-indigo-600">{roadmapData.profileStrengthScore}%</p>
                  </div>
                </CardContent>
              </Card>

              {/* Priority Skills to Learn */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))] flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-indigo-600" /> What You Should Learn Next
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {roadmapData.prioritySkillsToLearn?.map((item: any, idx: number) => (
                    <Card key={idx}>
                      <CardContent className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-sm">{item.skill}</h4>
                          <Badge
                            className={`text-[10px] border-none ${
                              item.priority === 'HIGH'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                : item.priority === 'MEDIUM'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            }`}
                          >
                            {item.priority} • ~{item.estimatedWeeks}w
                          </Badge>
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">{item.reason}</p>
                        <ul className="space-y-1 text-xs pl-4 list-disc">
                          {item.practiceSteps?.map((st: string, si: number) => <li key={si}>{st}</li>)}
                        </ul>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Next Certifications & Projects */}
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-600" /> Next Certifications to Earn
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {roadmapData.nextCertifications?.map((cert: any, i: number) => (
                      <div key={i} className="p-3 rounded-xl border border-[hsl(var(--border))] space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold">{cert.title}</span>
                          <Badge variant="outline" className="text-[10px]">{cert.provider}</Badge>
                        </div>
                        <p className="text-[hsl(var(--muted-foreground))]">{cert.whyItHelps}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-blue-600" /> Recommended Portfolio Projects
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {roadmapData.nextProjectsToBuild?.map((proj: any, i: number) => (
                      <div key={i} className="p-3 rounded-xl border border-[hsl(var(--border))] space-y-1.5 text-xs">
                        <p className="font-bold">{proj.title}</p>
                        <div className="flex flex-wrap gap-1">
                          {proj.techStack?.map((t: string, ti: number) => (
                            <span key={ti} className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-medium">
                              {t}
                            </span>
                          ))}
                        </div>
                        <p className="text-[hsl(var(--muted-foreground))]">{proj.outcome}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Weekly Action Plan */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-600" /> 6-Week Personalized Study &amp; Action Plan
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid md:grid-cols-3 gap-4">
                  {roadmapData.weeklyActionPlan?.map((phase: any, i: number) => (
                    <div key={i} className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-[hsl(var(--border))] space-y-2 text-xs">
                      <p className="font-bold text-indigo-600 dark:text-indigo-400">{phase.phase}</p>
                      <p className="font-semibold">{phase.focus}</p>
                      <ul className="list-disc pl-4 space-y-1 text-[hsl(var(--muted-foreground))]">
                        {phase.deliverables?.map((d: string, di: number) => <li key={di}>{d}</li>)}
                      </ul>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Matching Campus Skill Courses & Placement Drives */}
              {(roadmapData.matchingCampusCourses?.length > 0 || roadmapData.matchingDrives?.length > 0) && (
                <div className="grid md:grid-cols-2 gap-6">
                  {roadmapData.matchingCampusCourses?.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Campus Skill Courses Available Now</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {roadmapData.matchingCampusCourses.map((c: any) => (
                          <Link
                            key={c.id}
                            href="/dashboard/lms"
                            className="flex items-center justify-between p-3 rounded-lg border border-[hsl(var(--border))] hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors text-xs"
                          >
                            <div>
                              <p className="font-bold">{c.title}</p>
                              <p className="text-[11px] text-[hsl(var(--muted-foreground))]">{c.tags}</p>
                            </div>
                            <Badge variant={c.enrolled ? 'default' : 'outline'} className="text-[10px]">
                              {c.enrolled ? `${c.progressPct}% Done` : 'Enroll'}
                            </Badge>
                          </Link>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {roadmapData.matchingDrives?.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Active Campus Placement Drives</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {roadmapData.matchingDrives.map((d: any, i: number) => (
                          <Link
                            key={i}
                            href="/dashboard/student/placements"
                            className="flex items-center justify-between p-3 rounded-lg border border-[hsl(var(--border))] hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors text-xs"
                          >
                            <div>
                              <p className="font-bold">{d.company}</p>
                              <p className="text-[11px] text-[hsl(var(--muted-foreground))]">{d.role} • {d.packageLPA} LPA</p>
                            </div>
                            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-none text-[10px]">
                              {d.matchPercentage}% Match
                            </Badge>
                          </Link>
                        ))}
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function AiAssistantPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-600" /></div>}>
      <AiAssistantWorkspace />
    </Suspense>
  );
}
