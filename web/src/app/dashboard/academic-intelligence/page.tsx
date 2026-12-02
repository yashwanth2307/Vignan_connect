'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ShieldAlert, AlertTriangle, CheckCircle, Users, Bell,
  Search, ShieldCheck, ArrowUpRight, Check, X
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';
import * as XLSX from 'xlsx';

export default function AcademicIntelligencePage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [myAlerts, setMyAlerts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'risk' | 'mentors' | 'inbox'>('risk');
  const [mentorData, setMentorData] = useState<{ mentors: any[]; sections: any[]; students: any[] }>({
    mentors: [],
    sections: [],
    students: [],
  });
  const [assignMode, setAssignMode] = useState<'section' | 'student'>('section');
  const [assignForm, setAssignForm] = useState({ facultyId: '', sectionId: '', studentId: '' });
  const [assigning, setAssigning] = useState(false);
  const [downloadingAiExcel, setDownloadingAiExcel] = useState(false);

  // Alert Modal
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [alertForm, setAlertForm] = useState({ alertType: 'LOW_ATTENDANCE', message: '', overrideMentorFacultyId: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'mentors' || tabParam === 'inbox' || tabParam === 'risk') {
        setActiveTab(tabParam);
      }
    }
    loadData();
  }, []);

  const handleDownloadAiMenteeExcel = async (facultyId?: string) => {
    try {
      setDownloadingAiExcel(true);
      const q = facultyId ? `?facultyId=${encodeURIComponent(facultyId)}` : '';
      const report = await api.get<{ mentorName: string; totalMentees: number; rows: any[] }>(
        `/academic-intelligence/mentees/ai-report${q}`,
      );
      if (!report?.rows || report.rows.length === 0) {
        alert('No mentees are assigned yet for this mentor filter. Assign mentees first.');
        return;
      }
      const excelRows = report.rows.map((r) => ({
        'Roll No': r.rollNo,
        'Student Name': r.studentName,
        Email: r.email,
        Department: r.department,
        Section: r.section,
        Semester: r.semester,
        'Attendance %': r.attendancePercent,
        'Avg Internal (/30)': r.avgInternal,
        'Certificates Count': r.certificatesCount,
        'Certificates Details': r.certificates,
        'Projects Count': r.projectsCount,
        'Projects Details': r.projects,
        'Key Skills': r.skills,
        'AI Readiness Score (/100)': r.aiReadinessScore,
        'AI Readiness Tier': r.aiTier,
        'AI Portfolio Analysis': r.aiSummary,
        'AI Recommended Next Step': r.aiRecommendation,
      }));
      const ws = XLSX.utils.json_to_sheet(excelRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'AI Mentee Analysis');
      XLSX.writeFile(
        wb,
        `Mentor_AI_Certificates_Projects_Report_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (err: any) {
      alert(err?.message || 'Failed to generate AI Excel report');
    } finally {
      setDownloadingAiExcel(false);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [sumData, alertsData, mentorsRes] = await Promise.all([
        api.get<any>('/academic-intelligence/risk-summary'),
        api.get<any[]>('/academic-intelligence/my-alerts').catch(() => []),
        api.get<any>('/academic-intelligence/mentors').catch(() => ({ mentors: [], sections: [], students: [] })),
      ]);
      setSummary(sumData);
      setMyAlerts(alertsData || []);
      setMentorData(mentorsRes || { mentors: [], sections: [], students: [] });
      if (mentorsRes?.mentors?.length > 0 && !assignForm.facultyId) {
        setAssignForm((prev) => ({
          ...prev,
          facultyId: mentorsRes.mentors[0].id,
          sectionId: mentorsRes.sections?.[0]?.id || '',
          studentId: mentorsRes.students?.[0]?.id || '',
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAssignMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.facultyId) return;
    try {
      setAssigning(true);
      const payload =
        assignMode === 'section'
          ? { facultyId: assignForm.facultyId, sectionId: assignForm.sectionId }
          : { facultyId: assignForm.facultyId, studentIds: [assignForm.studentId] };
      const res = await api.post<any>('/academic-intelligence/assign-mentor', payload);
      alert(res?.message || 'Mentor assigned successfully');
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Failed to assign mentor');
    } finally {
      setAssigning(false);
    }
  };

  const handleOpenAlert = (student: any) => {
    setSelectedStudent(student);
    setAlertForm({
      alertType: student.attendancePercent < 75 ? 'LOW_ATTENDANCE' : 'FAILING_INTERNALS',
      message: `Student ${student.name} (${student.rollNo}) has attendance of ${student.attendancePercent}% and internal score ${student.avgInternal}/30. Mentor intervention recommended.`,
      overrideMentorFacultyId: student.mentor?.id || '',
    });
    setShowAlertModal(true);
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    try {
      setIsSubmitting(true);
      const res = await api.post<any>('/academic-intelligence/mentor-alerts', {
        studentId: selectedStudent.id,
        alertType: alertForm.alertType,
        message: alertForm.message,
        ...(alertForm.overrideMentorFacultyId ? { overrideMentorFacultyId: alertForm.overrideMentorFacultyId } : {}),
      });
      const recipient = res?.dispatchedTo?.name ? ` to ${res.dispatchedTo.name}` : '';
      alert(`Mentor alert dispatched${recipient} successfully!`);
      setShowAlertModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to send alert');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    const notes = prompt('Enter resolution notes / student counseling summary:');
    if (!notes) return;
    try {
      await api.patch(`/academic-intelligence/alerts/${alertId}/resolve`, { notes });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to resolve alert');
    }
  };

  const filteredStudents = summary?.atRiskStudents?.filter((s: any) =>
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.rollNo?.toLowerCase().includes(search.toLowerCase()) ||
    s.department?.toLowerCase().includes(search.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      {/* Title & Workflow Explainer */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-7 h-7 text-amber-600" />
              Academic Intelligence &amp; Mentor Alert Workflow
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Assign Faculty Mentors, monitor at-risk students (&lt;75% attendance / low internals), and route alerts directly to each student&apos;s mentor.
            </p>
          </div>
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveTab('risk')}
              className={`px-3 py-1.5 rounded-lg transition-all ${activeTab === 'risk' ? 'bg-white dark:bg-gray-900 shadow-2xs text-amber-600' : 'text-gray-500'}`}
            >
              At-Risk Students ({filteredStudents.length})
            </button>
            {['ADMIN', 'HOD', 'PRINCIPAL'].includes(user?.role || '') && (
              <button
                onClick={() => setActiveTab('mentors')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeTab === 'mentors' ? 'bg-white dark:bg-gray-900 shadow-2xs text-indigo-600' : 'text-gray-500'}`}
              >
                Assign Mentors
              </button>
            )}
            {['FACULTY', 'HOD'].includes(user?.role || '') && (
              <button
                onClick={() => setActiveTab('inbox')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeTab === 'inbox' ? 'bg-white dark:bg-gray-900 shadow-2xs text-emerald-600' : 'text-gray-500'}`}
              >
                My Mentee Alerts ({myAlerts.length})
              </button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={downloadingAiExcel}
              onClick={() => handleDownloadAiMenteeExcel()}
              className="text-xs h-8 ml-1 bg-white dark:bg-gray-900"
            >
              {downloadingAiExcel ? 'Analyzing...' : 'Download AI Mentee Excel (.xlsx)'}
            </Button>
          </div>
        </div>

        {/* 3-Step Workflow Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900">
            <p className="font-bold text-indigo-700 dark:text-indigo-300">1. Assign Faculty Mentors</p>
            <p className="text-gray-600 dark:text-gray-400 mt-0.5">HOD/Admin assigns a Faculty Mentor to each section or student.</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900">
            <p className="font-bold text-amber-700 dark:text-amber-300">2. Auto-Detect Risk</p>
            <p className="text-gray-600 dark:text-gray-400 mt-0.5">Attendance &lt;75% or internals &lt;14/30 automatically flags the student.</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900">
            <p className="font-bold text-emerald-700 dark:text-emerald-300">3. Dispatch to Assigned Mentor</p>
            <p className="text-gray-600 dark:text-gray-400 mt-0.5">Alert routes to the student&apos;s assigned Mentor&apos;s inbox for counseling &amp; resolution.</p>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase">Critical Deficit</p>
                <h3 className="text-2xl font-black text-red-600 mt-1">
                  {summary?.criticalCount ?? 0}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">Attendance &lt;65% or failing multiples</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase">High Risk</p>
                <h3 className="text-2xl font-black text-amber-600 mt-1">
                  {summary?.highCount ?? 0}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">Attendance 65%-74% or weak internals</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase">Cohort Risk Rate</p>
                <h3 className="text-2xl font-black text-indigo-600 mt-1">
                  {summary?.atRiskPercentage ?? 0}%
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">Based on {summary?.totalAnalyzed ?? 0} active students</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase">In Good Standing</p>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">
                  {summary?.lowCount ?? 0}
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">&gt;75% Attendance & verified internals</p>
          </CardContent>
        </Card>
      </div>

      {/* Tab 2: Assign Mentors */}
      {activeTab === 'mentors' && (
        <div className="space-y-4">
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700">
            <CardHeader>
              <CardTitle className="text-base">Assign Faculty Mentor to Section or Student</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 text-xs">
                <Button
                  type="button"
                  size="sm"
                  variant={assignMode === 'section' ? 'default' : 'outline'}
                  onClick={() => setAssignMode('section')}
                >
                  Assign to Entire Section
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={assignMode === 'student' ? 'default' : 'outline'}
                  onClick={() => setAssignMode('student')}
                >
                  Assign to Individual Student
                </Button>
              </div>
              <form onSubmit={handleAssignMentor} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <Label className="text-xs font-semibold">Select Faculty Mentor *</Label>
                  <select
                    required
                    value={assignForm.facultyId}
                    onChange={(e) => setAssignForm({ ...assignForm, facultyId: e.target.value })}
                    className="w-full mt-1 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-xs"
                  >
                    {mentorData.mentors.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.empId} • {m.departmentCode} • {m.menteesCount} mentees)
                      </option>
                    ))}
                  </select>
                </div>
                {assignMode === 'section' ? (
                  <div>
                    <Label className="text-xs font-semibold">Select Section *</Label>
                    <select
                      required
                      value={assignForm.sectionId}
                      onChange={(e) => setAssignForm({ ...assignForm, sectionId: e.target.value })}
                      className="w-full mt-1 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-xs"
                    >
                      {mentorData.sections.map((sec: any) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.departmentCode} — Section {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <Label className="text-xs font-semibold">Select Student *</Label>
                    <select
                      required
                      value={assignForm.studentId}
                      onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
                      className="w-full mt-1 h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-xs"
                    >
                      {mentorData.students.map((st: any) => (
                        <option key={st.id} value={st.id}>
                          {st.rollNo} — {st.name} ({st.sectionName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <Button type="submit" disabled={assigning} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-10">
                  {assigning ? 'Assigning...' : 'Save Mentor Assignment'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700">
            <CardHeader>
              <CardTitle className="text-base">Current Student-Mentor Mapping ({mentorData.students.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700 text-gray-500 uppercase">
                    <th className="p-3 pl-5">Roll No</th>
                    <th className="p-3">Student</th>
                    <th className="p-3">Section</th>
                    <th className="p-3">Assigned Mentor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {mentorData.students.slice(0, 60).map((st: any) => (
                    <tr key={st.id}>
                      <td className="p-3 pl-5 font-mono font-semibold">{st.rollNo}</td>
                      <td className="p-3">{st.name}</td>
                      <td className="p-3">{st.departmentCode} • {st.sectionName}</td>
                      <td className="p-3">
                        {st.mentorName ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-semibold">
                            {st.mentorName}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">Unassigned</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Mentor Alerts Inbox */}
      {activeTab === 'inbox' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700">
          <CardHeader>
            <CardTitle className="text-base">Alerts Assigned to Me ({myAlerts.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {myAlerts.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-400">No mentor alerts assigned to you right now.</p>
            ) : (
              <div className="space-y-3">
                {myAlerts.map((al: any) => (
                  <div key={al.id} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{al.student?.user?.name} ({al.student?.rollNo})</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${al.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {al.status}
                        </span>
                        <span className="text-[10px] text-gray-400">{al.alertType}</span>
                      </div>
                      <p className="text-gray-600 dark:text-gray-300">{al.message}</p>
                      {al.resolvedNotes && <p className="text-emerald-600 italic">Resolution: {al.resolvedNotes}</p>}
                    </div>
                    {al.status !== 'RESOLVED' && (
                      <Button size="sm" onClick={() => handleResolveAlert(al.id)} className="bg-emerald-600 text-white text-xs shrink-0">
                        <Check className="w-3.5 h-3.5 mr-1" /> Mark Resolved
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* At-Risk Students Table */}
      {activeTab === 'risk' && (
      <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
        <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            Priority Intervention Callset
          </CardTitle>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Filter by name, roll no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-gray-400">Loading risk metrics...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400">
              No at-risk students matching the filter. All analyzed students are currently above baseline thresholds.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                  <th className="p-3.5 pl-5">Student</th>
                  <th className="p-3.5">Department</th>
                  <th className="p-3.5">Attendance</th>
                  <th className="p-3.5">Avg Internal</th>
                  <th className="p-3.5">Risk Level</th>
                  <th className="p-3.5">Assigned Mentor</th>
                  <th className="p-3.5">Identified Risk Factors</th>
                  <th className="p-3.5 pr-5 text-right">Intervention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {filteredStudents.map((s: any) => (
                  <tr key={s.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750 transition-colors">
                    <td className="p-3.5 pl-5">
                      <p className="font-semibold text-gray-900 dark:text-white">{s.name}</p>
                      <p className="font-mono text-[11px] text-gray-400">{s.rollNo}</p>
                    </td>
                    <td className="p-3.5 text-gray-600 dark:text-gray-300">
                      {s.department} • Sec {s.section}
                    </td>
                    <td className="p-3.5">
                      <span className={`font-bold ${s.attendancePercent < 75 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {s.attendancePercent}%
                      </span>
                    </td>
                    <td className="p-3.5 font-semibold text-gray-700 dark:text-gray-300">
                      {s.avgInternal}/30
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          s.riskLevel === 'CRITICAL'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {s.riskLevel}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {s.mentor ? (
                        <div>
                          <p className="font-semibold text-indigo-700 dark:text-indigo-300">{s.mentor.name}</p>
                          <p className="text-[10px] text-gray-400">{s.mentor.empId}</p>
                        </div>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {s.riskFactors.map((rf: string, i: number) => (
                          <span key={i} className="text-[10px] bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded text-gray-600 dark:text-gray-300">
                            {rf}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5 pr-5 text-right">
                      <Button
                        size="sm"
                        onClick={() => handleOpenAlert(s)}
                        className="bg-amber-600 hover:bg-amber-700 text-white text-[11px] h-7 px-2.5 shadow-2xs"
                      >
                        <Bell className="w-3.5 h-3.5 mr-1" /> Alert Mentor
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      )}

      {/* Alert Modal */}
      {showAlertModal && selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-600" /> Dispatch Mentor Alert
            </h3>
            <p className="text-xs text-gray-500">
              Trigger formal academic counseling notification for <strong>{selectedStudent.name}</strong> ({selectedStudent.rollNo}).
            </p>
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs">
              <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                Alert Recipient: {selectedStudent.mentor ? `${selectedStudent.mentor.name} (${selectedStudent.mentor.email})` : 'No Mentor Assigned Yet'}
              </p>
              {!selectedStudent.mentor && mentorData.mentors.length > 0 && (
                <div className="mt-2">
                  <Label className="text-[11px] font-semibold">Assign &amp; Route to Faculty Mentor:</Label>
                  <select
                    value={alertForm.overrideMentorFacultyId}
                    onChange={(e) => setAlertForm({ ...alertForm, overrideMentorFacultyId: e.target.value })}
                    className="w-full mt-1 p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                  >
                    <option value="">Route to Me (Acting Mentor)</option>
                    {mentorData.mentors.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.empId} • {m.departmentCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <form onSubmit={handleSendAlert} className="space-y-4">
              <div>
                <Label className="text-xs font-semibold">Alert Reason</Label>
                <select
                  value={alertForm.alertType}
                  onChange={(e) => setAlertForm({ ...alertForm, alertType: e.target.value })}
                  className="w-full mt-1 p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                >
                  <option value="LOW_ATTENDANCE">Low Attendance (&lt;75% Threshold)</option>
                  <option value="FAILING_INTERNALS">Failing Internal Assessments</option>
                  <option value="MISSING_ASSIGNMENTS">Missing Coursework Submissions</option>
                  <option value="COMPREHENSIVE_RISK">Comprehensive Academic Risk</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Counseling Instructions & Notes</Label>
                <textarea
                  required
                  rows={3}
                  value={alertForm.message}
                  onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
                  className="w-full mt-1 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAlertModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-amber-600 text-white">
                  {isSubmitting ? 'Logging...' : 'Dispatch Alert'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
