'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  BookOpen, FileText, CheckCircle, Clock, Award, Plus,
  Upload, HelpCircle, BarChart3, Search, PlayCircle, ExternalLink, AlertCircle, Trash2
} from 'lucide-react';
import Link from 'next/link';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

interface QuizQuestionDraft {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  points: number;
  explanation: string;
}

const createEmptyQuestion = (): QuizQuestionDraft => ({
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  points: 1,
  explanation: '',
});

export default function LmsDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'materials' | 'assignments' | 'quizzes' | 'analytics'>('materials');

  // Modal states
  const [showUploadMaterial, setShowUploadMaterial] = useState(false);
  const [materialForm, setMaterialForm] = useState({ title: '', fileUrl: '' });
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [showCreateQuiz, setShowCreateQuiz] = useState(false);
  const [quizDraft, setQuizDraft] = useState({
    title: '',
    durationMin: 20,
    startsAt: new Date().toISOString().slice(0, 16),
    endsAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
  });
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>([createEmptyQuestion()]);
  const [courseAnalytics, setCourseAnalytics] = useState<any | null>(null);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseOptions, setCourseOptions] = useState<{ subjects: any[]; sections: any[] }>({ subjects: [], sections: [] });
  const [newCourseForm, setNewCourseForm] = useState({ subjectId: '', sectionId: '' });

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      const data = await api.get<any[]>('/lms/courses');
      setCourses(data);
      if (data.length > 0 && !selectedCourse) {
        loadCourseDetails(data[0].id);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadCourseDetails = async (id: string) => {
    try {
      const details = await api.get<any>(`/lms/courses/${id}`);
      setSelectedCourse(details);
      if (user?.role === 'FACULTY' || user?.role === 'HOD') {
        api.get<any>(`/lms/courses/${id}/analytics`).then(setCourseAnalytics).catch(() => setCourseAnalytics(null));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      setIsSubmitting(true);
      if (materialFile) {
        const formData = new FormData();
        formData.append('file', materialFile);
        formData.append('title', materialForm.title || materialFile.name);
        await api.fetch(`/lms/courses/${selectedCourse.id}/materials/upload`, {
          method: 'POST',
          body: formData,
        });
      } else {
        await api.post(`/lms/courses/${selectedCourse.id}/materials`, materialForm);
      }
      setShowUploadMaterial(false);
      setMaterialForm({ title: '', fileUrl: '' });
      setMaterialFile(null);
      loadCourseDetails(selectedCourse.id);
    } catch (err: any) {
      alert(err.message || 'Failed to upload material');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    const validQuestions = quizQuestions.filter(
      (q) => q.prompt.trim() && q.options.filter((o) => o.trim()).length >= 2,
    );
    if (validQuestions.length === 0) {
      alert('Add at least one MCQ question with 2+ options.');
      return;
    }
    try {
      setIsSubmitting(true);
      const qb = await api.post<any>(`/lms/courses/${selectedCourse.id}/question-banks`, {
        title: `${quizDraft.title.trim()} Question Bank`,
        category: 'QUIZ',
        tags: ['auto-evaluated'],
      });
      const questionIds: string[] = [];
      const optIds = ['a', 'b', 'c', 'd'];
      for (const q of validQuestions) {
        const createdQ = await api.post<any>(`/lms/question-banks/${qb.id}/questions`, {
          prompt: q.prompt.trim(),
          questionType: 'MULTIPLE_CHOICE',
          points: Number(q.points) || 1,
          explanation: q.explanation.trim() || undefined,
          options: q.options
            .map((text, idx) => ({
              id: optIds[idx],
              text: text.trim(),
              isCorrect: idx === q.correctIndex,
            }))
            .filter((o) => o.text.length > 0),
        });
        questionIds.push(createdQ.id);
      }
      await api.post(`/lms/courses/${selectedCourse.id}/quizzes`, {
        title: quizDraft.title.trim(),
        durationMin: Number(quizDraft.durationMin) || 20,
        startsAt: new Date(quizDraft.startsAt).toISOString(),
        endsAt: new Date(quizDraft.endsAt).toISOString(),
        questionIds,
      });
      setShowCreateQuiz(false);
      setQuizDraft({
        title: '',
        durationMin: 20,
        startsAt: new Date().toISOString().slice(0, 16),
        endsAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
      });
      setQuizQuestions([createEmptyQuestion()]);
      setActiveTab('quizzes');
      loadCourseDetails(selectedCourse.id);
    } catch (err: any) {
      alert(err.message || 'Failed to create quiz');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartQuiz = (quiz: any) => {
    setActiveQuiz(quiz);
    setSelectedAnswers({});
    setQuizResult(null);
    setShowQuizModal(true);
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    try {
      setIsSubmitting(true);
      const answers = Object.entries(selectedAnswers).map(([questionId, selectedOption]) => ({
        questionId,
        selectedOption,
      }));
      const res = await api.post<any>(`/lms/quizzes/${activeQuiz.id}/attempt`, { answers });
      setQuizResult(res);
      if (selectedCourse) loadCourseDetails(selectedCourse.id);
    } catch (err: any) {
      alert(err.message || 'Failed to submit quiz');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAddCourseModal = async () => {
    setShowAddCourse(true);
    if (courseOptions.subjects.length === 0) {
      try {
        const opts = await api.get<{ subjects: any[]; sections: any[] }>('/lms/options');
        setCourseOptions(opts || { subjects: [], sections: [] });
        setNewCourseForm({
          subjectId: opts?.subjects?.[0]?.id || '',
          sectionId: opts?.sections?.[0]?.id || '',
        });
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseForm.subjectId || !newCourseForm.sectionId) return;
    try {
      setIsSubmitting(true);
      const created = await api.post<any>('/lms/courses', newCourseForm);
      setShowAddCourse(false);
      await loadCourses();
      if (created?.id) {
        loadCourseDetails(created.id);
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to add LMS course');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFaculty = user?.role === 'FACULTY' || user?.role === 'HOD';

  if (user?.role === 'ADMIN') {
    return (
      <div className="max-w-xl mx-auto mt-12 p-6 bg-white dark:bg-gray-800 rounded-2xl border border-amber-200 dark:border-amber-800 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          LMS is Restricted to Faculty &amp; Students
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Course materials and auto-evaluated quizzes are managed exclusively by Faculty in their LMS dashboard.
        </p>
        <Link href="/dashboard/admin">
          <Button className="bg-blue-600 hover:bg-blue-700 text-white">Return to Admin Dashboard</Button>
        </Link>
      </div>
    );
  }

  const filteredCourses = courses.filter((c) =>
    c.subjectTitle?.toLowerCase().includes(search.toLowerCase()) ||
    c.subjectCode?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-blue-600" />
            Learning Management System (LMS)
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Digital course syllabi, lecture notes, materials, and auto-evaluated quizzes.
          </p>
        </div>

        {isFaculty && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={openAddCourseModal}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add Course
            </Button>
            {selectedCourse && (
              <>
                <Button
                  onClick={() => setShowUploadMaterial(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 shadow-xs"
                >
                  <Upload className="w-4 h-4" /> Upload Material
                </Button>
                <Button
                  onClick={() => setShowCreateQuiz(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 shadow-xs"
                >
                  <Plus className="w-4 h-4" /> Create Auto-Quiz
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Grid: Courses Sidebar + Course Details View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Course List (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-white dark:bg-gray-800"
            />
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {loading ? (
              <div className="p-8 text-center text-sm text-gray-500">Loading courses...</div>
            ) : filteredCourses.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-800">
                No courses available for your section.
              </div>
            ) : (
              filteredCourses.map((c) => {
                const isSelected = selectedCourse?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => loadCourseDetails(c.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 shadow-xs'
                        : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                          {c.subjectCode}
                        </span>
                        <h3 className="font-semibold text-gray-900 dark:text-white mt-1 text-sm line-clamp-1">
                          {c.subjectTitle}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Prof. {c.facultyName} {c.sectionName ? `• Section ${c.sectionName}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-gray-400">
                        {c.credits ? `${c.credits} Credits` : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700/60 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-blue-500" /> {c.materialsCount || 0} Notes
                      </span>
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> {c.assignmentsCount || 0} Tasks
                      </span>
                      <span className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-purple-500" /> {c.quizzesCount || 0} Quizzes
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Course Content Viewer (8 cols) */}
        <div className="lg:col-span-8">
          {selectedCourse ? (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-xs overflow-hidden">
              {/* Course Banner */}
              <div className="p-6 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                      {selectedCourse.subject?.code}
                    </span>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                      {selectedCourse.subject?.title}
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                      Faculty in Charge: <strong>{selectedCourse.faculty?.user?.name}</strong> ({selectedCourse.faculty?.user?.email})
                    </p>
                  </div>

                  {/* Tabs */}
                  <div className="flex items-center gap-1 bg-gray-200/60 dark:bg-gray-700/60 p-1 rounded-xl self-start sm:self-auto text-xs font-medium">
                    <button
                      onClick={() => setActiveTab('materials')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'materials'
                          ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-gray-600 dark:text-gray-300 hover:text-black'
                      }`}
                    >
                      Materials ({selectedCourse.materials?.length || 0})
                    </button>
                    <button
                      onClick={() => setActiveTab('assignments')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'assignments'
                          ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-gray-600 dark:text-gray-300 hover:text-black'
                      }`}
                    >
                      Assignments ({selectedCourse.assignments?.length || 0})
                    </button>
                    <button
                      onClick={() => setActiveTab('quizzes')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'quizzes'
                          ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-gray-600 dark:text-gray-300 hover:text-black'
                      }`}
                    >
                      Quizzes ({selectedCourse.quizzes?.length || 0})
                    </button>
                    {isFaculty && (
                      <button
                        onClick={() => setActiveTab('analytics')}
                        className={`px-3 py-1.5 rounded-lg transition-all ${
                          activeTab === 'analytics'
                            ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-xs'
                            : 'text-gray-600 dark:text-gray-300 hover:text-black'
                        }`}
                      >
                        Analytics
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Tab Contents */}
              <div className="p-6">
                {/* 1. Materials Tab */}
                {activeTab === 'materials' && (
                  <div className="space-y-3">
                    {selectedCourse.materials?.length === 0 ? (
                      <div className="py-12 text-center text-sm text-gray-400">
                        No lecture notes or PDFs uploaded yet for this subject.
                      </div>
                    ) : (
                      selectedCourse.materials?.map((m: any) => {
                        const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');
                        const resolvedUrl = m.fileUrl?.startsWith('/uploads') ? `${backendOrigin}${m.fileUrl}` : m.fileUrl;
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between p-3.5 rounded-xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                <FileText className="w-5 h-5" />
                              </div>
                              <div className="truncate">
                                <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                  {m.title}
                                </p>
                                <p className="text-xs text-gray-400">
                                  Uploaded on {new Date(m.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                              </div>
                            </div>
                            <a
                              href={resolvedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg shrink-0 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> View / Download
                            </a>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* 2. Assignments Tab */}
                {activeTab === 'assignments' && (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex items-center justify-between gap-3 flex-wrap">
                      <p className="text-xs text-blue-800 dark:text-blue-200">
                        Class assignments, PDF submissions, and AI + handwriting plagiarism detection are managed inside <strong>Class Groups &amp; Chats</strong>.
                      </p>
                      <Link href={isFaculty ? '/dashboard/faculty/groups' : '/dashboard/student/groups'}>
                        <Button size="sm" variant="outline" className="text-xs border-blue-300 text-blue-700 dark:text-blue-300">
                          Open Class Chats &amp; Assignments →
                        </Button>
                      </Link>
                    </div>
                    {selectedCourse.assignments?.length === 0 ? (
                      <div className="py-12 text-center text-sm text-gray-400">
                        No assignments active for this subject.
                      </div>
                    ) : (
                      selectedCourse.assignments?.map((a: any) => {
                        const isPastDue = new Date() > new Date(a.dueAt);
                        return (
                          <div
                            key={a.id}
                            className="p-4 rounded-xl border border-gray-100 dark:border-gray-700 space-y-2"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                                  {a.title}
                                </h4>
                                {a.description && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                    {a.description}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                                  isPastDue
                                    ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                }`}
                              >
                                {isPastDue ? 'Closed' : 'Active'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-gray-50 dark:border-gray-700/50 text-xs text-gray-500">
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-gray-400" />
                                Deadline: {new Date(a.dueAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span className="font-medium text-blue-600 dark:text-blue-400">
                                {a._count?.submissions || 0} Submissions
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* 3. Quizzes Tab */}
                {activeTab === 'quizzes' && (
                  <div className="space-y-3">
                    {selectedCourse.quizzes?.length === 0 ? (
                      <div className="py-12 text-center text-sm text-gray-400 space-y-3">
                        <p>No online quizzes scheduled for this course.</p>
                        {isFaculty && (
                          <Button size="sm" onClick={() => setShowCreateQuiz(true)} className="bg-indigo-600 text-white">
                            <Plus className="w-4 h-4 mr-1" /> Create Auto-Evaluated Quiz
                          </Button>
                        )}
                      </div>
                    ) : (
                      selectedCourse.quizzes?.map((q: any) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between p-4 rounded-xl border border-gray-100 dark:border-gray-700 hover:border-gray-300 transition-colors"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                                {q.title}
                              </h4>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Auto-Evaluated
                              </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {q.durationMin} Minutes</span>
                              <span className="flex items-center gap-1"><HelpCircle className="w-3.5 h-3.5" /> {q.questions?.length || 0} Questions</span>
                              <span className="flex items-center gap-1"><Award className="w-3.5 h-3.5" /> {q._count?.attempts || 0} Attempts</span>
                            </div>
                          </div>

                          {!isFaculty ? (
                            <Button
                              size="sm"
                              onClick={() => handleStartQuiz(q)}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs shadow-xs"
                            >
                              <PlayCircle className="w-4 h-4" /> Start Quiz
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStartQuiz(q)}
                              className="text-xs flex items-center gap-1.5"
                            >
                              <CheckCircle className="w-3.5 h-3.5" /> Preview ({q.questions?.length || 0} Qs)
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* 4. Analytics Tab (Faculty / HOD) */}
                {activeTab === 'analytics' && isFaculty && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                        <p className="text-xs text-gray-500">Enrolled Students</p>
                        <p className="text-xl font-bold text-blue-600">{courseAnalytics?.totalEnrolled ?? 0}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900">
                        <p className="text-xs text-gray-500">Auto-Quizzes</p>
                        <p className="text-xl font-bold text-indigo-600">{selectedCourse.quizzes?.length || 0}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900">
                        <p className="text-xs text-gray-500">Study Materials</p>
                        <p className="text-xl font-bold text-emerald-600">{selectedCourse.materials?.length || 0}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900">
                        <p className="text-xs text-gray-500">Total Quiz Attempts</p>
                        <p className="text-xl font-bold text-amber-600">
                          {(courseAnalytics?.quizzes || []).reduce((acc: number, q: any) => acc + (q.attemptCount || 0), 0)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4" /> Quiz Performance Breakdown
                      </h4>
                      {(courseAnalytics?.quizzes || []).length === 0 ? (
                        <p className="text-xs text-gray-400 py-4">No quiz analytics recorded yet.</p>
                      ) : (
                        (courseAnalytics?.quizzes || []).map((qa: any) => (
                          <div key={qa.id} className="p-3 rounded-xl border border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs">
                            <div>
                              <p className="font-semibold text-gray-900 dark:text-white">{qa.title}</p>
                              <p className="text-gray-500">{qa.attemptCount || 0} student attempts</p>
                            </div>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              Avg Score: {qa.avgScore != null ? Number(qa.avgScore).toFixed(1) : '—'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-gray-400 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800">
              Select a course offering from the left to view notes, materials, and auto-evaluated quizzes.
            </div>
          )}
        </div>
      </div>

      {/* Upload Material Modal */}
      {showUploadMaterial && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-blue-600" /> Upload Course Material
            </h3>
            <form onSubmit={handleUploadMaterial} className="space-y-4">
              <div>
                <Label className="text-xs font-semibold">Material Title</Label>
                <Input
                  required
                  placeholder="e.g. Unit 3 - Binary Trees & Traversal Notes"
                  value={materialForm.title}
                  onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Upload PDF File (Recommended)</Label>
                <input
                  type="file"
                  accept=".pdf,application/pdf,.ppt,.pptx"
                  onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Or External Document / Drive Link</Label>
                <Input
                  required={!materialFile}
                  placeholder="https://drive.google.com/... or /uploads/unit3.pdf"
                  value={materialForm.fileUrl}
                  onChange={(e) => setMaterialForm({ ...materialForm, fileUrl: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => { setShowUploadMaterial(false); setMaterialFile(null); }}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-blue-600 text-white">
                  {isSubmitting ? 'Uploading...' : 'Save & Publish'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Faculty Create Auto-Evaluated Quiz Modal */}
      {showCreateQuiz && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 dark:border-gray-700 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-indigo-600" /> Create Auto-Evaluated Quiz
                </h3>
                <p className="text-xs text-gray-500">Students are graded automatically upon submission.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowCreateQuiz(false)}>✕</Button>
            </div>
            <form onSubmit={handleCreateQuiz} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold">Quiz Title</Label>
                  <Input
                    required
                    placeholder="e.g. Unit 2 - Trees & Graphs Quiz"
                    value={quizDraft.title}
                    onChange={(e) => setQuizDraft({ ...quizDraft, title: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Duration (Minutes)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={180}
                    required
                    value={quizDraft.durationMin}
                    onChange={(e) => setQuizDraft({ ...quizDraft, durationMin: Number(e.target.value) })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Starts At</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={quizDraft.startsAt}
                    onChange={(e) => setQuizDraft({ ...quizDraft, startsAt: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Ends At</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={quizDraft.endsAt}
                    onChange={(e) => setQuizDraft({ ...quizDraft, endsAt: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    MCQ Questions ({quizQuestions.length})
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setQuizQuestions([...quizQuestions, createEmptyQuestion()])}
                    className="text-xs"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add Question
                  </Button>
                </div>

                {quizQuestions.map((q, qIdx) => (
                  <div key={qIdx} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 space-y-3 bg-gray-50/50 dark:bg-gray-900/30">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-600">Question {qIdx + 1}</span>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          value={q.points}
                          onChange={(e) => {
                            const next = [...quizQuestions];
                            next[qIdx] = { ...next[qIdx], points: Number(e.target.value) || 1 };
                            setQuizQuestions(next);
                          }}
                          className="w-20 h-7 text-xs"
                          title="Marks"
                        />
                        {quizQuestions.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setQuizQuestions(quizQuestions.filter((_, idx) => idx !== qIdx))}
                            className="h-7 px-2 text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <Input
                      required
                      placeholder="Enter MCQ question prompt..."
                      value={q.prompt}
                      onChange={(e) => {
                        const next = [...quizQuestions];
                        next[qIdx] = { ...next[qIdx], prompt: e.target.value };
                        setQuizQuestions(next);
                      }}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qIdx}`}
                            checked={q.correctIndex === oIdx}
                            onChange={() => {
                              const next = [...quizQuestions];
                              next[qIdx] = { ...next[qIdx], correctIndex: oIdx };
                              setQuizQuestions(next);
                            }}
                            title="Mark as correct option"
                          />
                          <Input
                            required={oIdx < 2}
                            placeholder={`Option ${String.fromCharCode(65 + oIdx)}${oIdx === q.correctIndex ? ' (Correct)' : ''}`}
                            value={opt}
                            onChange={(e) => {
                              const next = [...quizQuestions];
                              const nextOpts: [string, string, string, string] = [...next[qIdx].options] as [string, string, string, string];
                              nextOpts[oIdx] = e.target.value;
                              next[qIdx] = { ...next[qIdx], options: nextOpts };
                              setQuizQuestions(next);
                            }}
                            className="text-xs h-8"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                <Button type="button" variant="outline" onClick={() => setShowCreateQuiz(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  {isSubmitting ? 'Publishing Quiz...' : 'Publish Auto-Evaluated Quiz'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quiz Attempt & Auto-Evaluation Modal */}
      {showQuizModal && activeQuiz && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 dark:border-gray-700 space-y-6 my-8">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  {activeQuiz.title}
                </h3>
                <p className="text-xs text-gray-500">
                  {activeQuiz.questions?.length || 0} Objective Questions • Auto-evaluated instantly
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowQuizModal(false)}>
                ✕
              </Button>
            </div>

            {quizResult ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center mx-auto text-2xl font-bold">
                  ✓
                </div>
                <h4 className="text-xl font-bold text-gray-900 dark:text-white">
                  Quiz Completed!
                </h4>
                <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  Your Score: {quizResult.score} / {quizResult.maxScore}
                </p>
                <p className="text-xs text-gray-500">
                  Your responses have been recorded and saved in your student academic record.
                </p>
                <Button onClick={() => setShowQuizModal(false)} className="bg-blue-600 text-white">
                  Close & Return
                </Button>
              </div>
            ) : (
              <div className="space-y-6 max-h-[450px] overflow-y-auto pr-2">
                {activeQuiz.questions?.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-8">
                    No questions added to this quiz yet.
                  </p>
                ) : (
                  activeQuiz.questions?.map((q: any, idx: number) => {
                    let options: any[] = [];
                    try {
                      options = JSON.parse(q.optionsJson || '[]');
                    } catch { /* empty */ }

                    return (
                      <div key={q.id} className="p-4 rounded-xl border border-gray-100 dark:border-gray-700 space-y-3">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          <span className="text-blue-600 font-bold mr-1.5">Q{idx + 1}.</span> {q.prompt}
                        </p>
                        {q.codeSnippet && (
                          <pre className="p-3 bg-gray-900 text-gray-100 text-xs rounded-lg overflow-x-auto font-mono">
                            {q.codeSnippet}
                          </pre>
                        )}
                        <div className="space-y-2 pt-1">
                          {options.map((opt: any) => {
                            const isChecked = selectedAnswers[q.id] === opt.id;
                            return (
                              <label
                                key={opt.id}
                                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer text-xs transition-colors ${
                                  isChecked
                                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-400 text-blue-900 dark:text-blue-200 font-medium'
                                    : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`question-${q.id}`}
                                  value={opt.id}
                                  checked={isChecked}
                                  onChange={() => setSelectedAnswers({ ...selectedAnswers, [q.id]: opt.id })}
                                  className="text-blue-600 focus:ring-blue-500"
                                />
                                <span>{opt.text}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}

                {activeQuiz.questions?.length > 0 && (
                  <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100 dark:border-gray-700">
                    <Button variant="outline" onClick={() => setShowQuizModal(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSubmitQuiz}
                      disabled={isSubmitting}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                    >
                      {isSubmitting ? 'Evaluating...' : 'Submit Answers'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Faculty Add LMS Course */}
      {showAddCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" /> Add Course to Your LMS
            </h3>
            <p className="text-xs text-gray-500">
              Select a department subject and section to initialize an LMS course for uploading materials and auto-evaluated quizzes.
            </p>
            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div>
                <Label className="text-xs font-semibold">Subject *</Label>
                <select
                  required
                  value={newCourseForm.subjectId}
                  onChange={(e) => setNewCourseForm({ ...newCourseForm, subjectId: e.target.value })}
                  className="w-full mt-1 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm"
                >
                  <option value="">Select Subject</option>
                  {courseOptions.subjects.map((sub: any) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.title} (Sem {sub.semesterNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Section *</Label>
                <select
                  required
                  value={newCourseForm.sectionId}
                  onChange={(e) => setNewCourseForm({ ...newCourseForm, sectionId: e.target.value })}
                  className="w-full mt-1 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm"
                >
                  <option value="">Select Section</option>
                  {courseOptions.sections.map((sec: any) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAddCourse(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-blue-600 text-white">
                  {isSubmitting ? 'Creating...' : 'Create Course'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
