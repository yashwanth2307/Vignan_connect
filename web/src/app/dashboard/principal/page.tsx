'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  ShieldCheck, Users, Building2, GraduationCap, Briefcase, Award,
  CreditCard, Library, FileCheck, CheckCircle2, XCircle, RotateCcw,
  Loader2, Bot, Download, AlertTriangle, BarChart3, History, Plus
} from 'lucide-react';
import api from '@/lib/api';

export default function PrincipalDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'academics' | 'placements' | 'approvals' | 'audit'>('overview');

  // Decision modal/state
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  // Create governance notice/approval item
  const [showNewApproval, setShowNewApproval] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('POLICY_CHANGE');
  const [newDesc, setNewDesc] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, appList, logs] = await Promise.all([
        api.get<any>('/principal/overview'),
        api.get<any[]>('/principal/approvals').catch(() => []),
        api.get<any[]>('/principal/audit-logs?limit=40').catch(() => []),
      ]);
      setData(ov);
      setApprovals(appList || []);
      setAuditLogs(logs || []);
    } catch (err) {
      console.error('Failed to load Principal overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleDecision = async (id: string, decision: 'APPROVED' | 'REJECTED' | 'RETURNED') => {
    setDecidingId(id);
    try {
      await api.patch(`/principal/approvals/${id}/decide`, {
        decision,
        comments: commentMap[id] || '',
      });
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Decision failed');
    } finally {
      setDecidingId(null);
    }
  };

  const handleCreateApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/principal/approvals', {
        title: newTitle,
        category: newCategory,
        description: newDesc,
      });
      setShowNewApproval(false);
      setNewTitle('');
      setNewDesc('');
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to log approval request');
    }
  };

  const downloadExecutiveReport = () => {
    if (!data) return;
    const inst = data.institution;
    const pl = data.placementMonitoring;
    const adm = data.administration;
    const report = [
      `VIGNAN INSTITUTE OF TECHNOLOGY & SCIENCE — PRINCIPAL EXECUTIVE REPORT`,
      `Generated: ${new Date().toLocaleString()}`,
      `------------------------------------------------------------`,
      `Total Students: ${inst.totalStudents} | Total Faculty: ${inst.totalFaculty} | Departments: ${inst.totalDepartments}`,
      `Overall Attendance: ${inst.overallAttendancePct}% | Attendance Shortage Students (<75%): ${inst.academicAtRiskCount}`,
      `Active Placement Drives: ${pl.activeDrivesCount} | Placed: ${pl.placedStudentsCount} (${pl.placementPercentage}%)`,
      `Highest Package: ${pl.highestPackageLPA} LPA | Average: ${pl.averagePackageLPA} LPA | Median: ${pl.medianPackageLPA} LPA`,
      `Fee Collected: ₹${(adm.feeCollected || 0).toLocaleString('en-IN')} | Outstanding Dues: ₹${(adm.feeOutstanding || 0).toLocaleString('en-IN')}`,
      `Library Books: ${adm.availableBooks}/${adm.totalBooks} Available | Issued: ${adm.issuedBooks} | Overdue: ${adm.overdueBooks}`,
      `Admissions: Total ${adm.admissions?.total || 0}, Submitted ${adm.admissions?.submitted || 0}, Approved ${adm.admissions?.approved || 0}, Onboarded ${adm.admissions?.onboarded || 0}`,
      ``,
      `DEPARTMENT BREAKDOWN:`,
      ...(data.departments || []).map(
        (d: any) => `- ${d.code} (${d.name}): Students=${d.studentCount}, Faculty=${d.facultyCount}, HOD=${d.hodName}, Attendance=${d.attendancePct}%, PassRate=${d.passRate ?? 'N/A'}%`,
      ),
    ].join('\n');

    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VGNT_Principal_Executive_Report_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    );
  }

  const inst = data?.institution || {};
  const pm = data?.placementMonitoring || {};
  const adm = data?.administration || {};
  const pendingCount = approvals.filter((a) => a.status === 'PENDING').length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Executive Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-md">
        <div>
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" /> Office of the Principal • Autonomous Governance
          </div>
          <h1 className="text-2xl font-bold">Institutional Command &amp; Executive Overview</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Live database telemetry across academics, placements, finance, admissions, and multi-admin audit controls.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/ai-assistant">
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs gap-1.5">
              <Bot className="w-4 h-4" /> Principal AI Advisor
            </Button>
          </Link>
          <Link href="/dashboard/admin/users?tab=admins">
            <Button size="sm" variant="secondary" className="text-xs gap-1.5">
              <Users className="w-4 h-4" /> Manage Admin Accounts
            </Button>
          </Link>
          <Button size="sm" onClick={downloadExecutiveReport} className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs gap-1.5">
            <Download className="w-4 h-4" /> Export Report
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card><CardContent className="p-4">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Total Students</p>
          <p className="text-2xl font-extrabold mt-1">{inst.totalStudents || 0}</p>
          <p className="text-[11px] text-blue-600 mt-1">{inst.totalDepartments || 0} Departments</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Total Faculty &amp; Courses</p>
          <p className="text-2xl font-extrabold mt-1">{inst.totalFaculty || 0}</p>
          <p className="text-[11px] text-indigo-600 mt-1">{inst.totalActiveCourses || 0} Active Offerings</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Overall Attendance</p>
          <p className="text-2xl font-extrabold mt-1">{inst.overallAttendancePct ?? 100}%</p>
          <p className="text-[11px] text-amber-600 mt-1">{inst.academicAtRiskCount || 0} Shortage (&lt;75%)</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Placement Rate</p>
          <p className="text-2xl font-extrabold mt-1">{pm.placementPercentage || 0}%</p>
          <p className="text-[11px] text-emerald-600 mt-1">Highest: {pm.highestPackageLPA || 0} LPA</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Pending Approvals</p>
          <p className="text-2xl font-extrabold mt-1 text-amber-600">{pendingCount}</p>
          <p className="text-[11px] text-[hsl(var(--muted-foreground))] mt-1">{inst.institutionalAchievements || 0} Honors • {inst.internshipsCount || 0} Internships</p>
        </CardContent></Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[hsl(var(--border))] pb-2">
        {[
          { id: 'overview', label: 'Department & Admin Overview' },
          { id: 'academics', label: 'Academic Monitoring' },
          { id: 'placements', label: 'Placement & Internships' },
          { id: 'approvals', label: `Principal Approvals (${pendingCount})` },
          { id: 'audit', label: `Institutional Audit Logs (${auditLogs.length})` },
        ].map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={activeTab === t.id ? 'default' : 'ghost'}
            onClick={() => setActiveTab(t.id as any)}
            className="text-xs font-semibold"
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* TAB 1: Department & Admin Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" /> Department-Wise Performance &amp; Strength
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-[hsl(var(--muted-foreground))]">
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">HOD</th>
                    <th className="py-2 px-3">Students</th>
                    <th className="py-2 px-3">Faculty</th>
                    <th className="py-2 px-3">Attendance</th>
                    <th className="py-2 px-3">Avg Score / Pass %</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.departments || []).map((d: any) => (
                    <tr key={d.id} className="border-b hover:bg-[hsl(var(--accent)/0.3)]">
                      <td className="py-2.5 px-3 font-semibold">{d.code} — {d.name}</td>
                      <td className="py-2.5 px-3">{d.hodName}</td>
                      <td className="py-2.5 px-3 font-mono">{d.studentCount}</td>
                      <td className="py-2.5 px-3 font-mono">{d.facultyCount}</td>
                      <td className="py-2.5 px-3">
                        <Badge className={d.attendancePct >= 75 ? 'bg-emerald-100 text-emerald-700 border-none' : 'bg-red-100 text-red-700 border-none'}>
                          {d.attendancePct}%
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        {d.passRate !== null ? `${d.avgScore ?? '-'} avg (${d.passRate}% pass)` : 'No released results yet'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Administration Summary Cards */}
          <div className="grid md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><CreditCard className="w-4 h-4 text-emerald-600" /> Fee Collection Status</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                <div className="flex justify-between"><span>Total Collected:</span><strong className="text-emerald-600">₹{(adm.feeCollected || 0).toLocaleString('en-IN')}</strong></div>
                <div className="flex justify-between"><span>Outstanding Dues:</span><strong className="text-red-600">₹{(adm.feeOutstanding || 0).toLocaleString('en-IN')}</strong></div>
                <Link href="/dashboard/fee-admin" className="block pt-2"><Button size="sm" variant="outline" className="w-full text-xs">Open Fee Reports</Button></Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><Library className="w-4 h-4 text-indigo-600" /> Library Circulation</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                <div className="flex justify-between"><span>Available / Total Copies:</span><strong>{adm.availableBooks || 0} / {adm.totalBooks || 0}</strong></div>
                <div className="flex justify-between"><span>Issued / Overdue:</span><strong>{adm.issuedBooks || 0} ({adm.overdueBooks || 0} overdue)</strong></div>
                <Link href="/dashboard/library-admin" className="block pt-2"><Button size="sm" variant="outline" className="w-full text-xs">View Library Circulation</Button></Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><FileCheck className="w-4 h-4 text-blue-600" /> Admissions CRM Funnel</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                <div className="flex justify-between"><span>Submitted / Approved:</span><strong>{adm.admissions?.submitted || 0} / {adm.admissions?.approved || 0}</strong></div>
                <div className="flex justify-between"><span>Onboarded Students:</span><strong className="text-emerald-600">{adm.admissions?.onboarded || 0}</strong></div>
                <Link href="/dashboard/admin/admissions" className="block pt-2"><Button size="sm" variant="outline" className="w-full text-xs">Review Admissions Pipeline</Button></Link>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: Academic Monitoring */}
      {activeTab === 'academics' && (
        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2"><BarChart3 className="w-4 h-4 text-blue-600" /> Semester-Wise Academic Comparison</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(data?.academicMonitoring?.semesterComparison || []).length === 0 ? (
                <p className="text-[hsl(var(--muted-foreground))] py-6 text-center">No semester results published yet.</p>
              ) : (
                data.academicMonitoring.semesterComparison.map((s: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border">
                    <span className="font-bold">{s.semester}</span>
                    <span>Avg Score: <strong>{s.averageScore}</strong></span>
                    <Badge className="bg-blue-100 text-blue-800 border-none">{s.passRate}% Pass ({s.recordsCount} records)</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-red-500" /> Students with Attendance Shortage (&lt;75%)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs max-h-80 overflow-y-auto">
              {(data?.academicMonitoring?.shortageStudents || []).length === 0 ? (
                <p className="text-[hsl(var(--muted-foreground))] py-6 text-center">No students currently recorded below 75% attendance.</p>
              ) : (
                data.academicMonitoring.shortageStudents.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between p-2.5 rounded-lg border">
                    <div>
                      <p className="font-bold">{s.name}</p>
                      <p className="text-[11px] text-[hsl(var(--muted-foreground))]">{s.rollNo} • {s.department} Sem {s.semester}</p>
                    </div>
                    <Badge className="bg-red-100 text-red-700 border-none">{s.attendancePct}%</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm">Subject-Wise Failure &amp; Pass Analysis</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {(data?.academicMonitoring?.subjectFailureAnalysis || []).length === 0 ? (
                <p className="text-xs text-[hsl(var(--muted-foreground))] py-6 text-center">No released exam subject data yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-[hsl(var(--muted-foreground))]">
                      <th className="py-2 px-3">Subject</th>
                      <th className="py-2 px-3">Total Graded</th>
                      <th className="py-2 px-3">Avg Marks</th>
                      <th className="py-2 px-3">Failure Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.academicMonitoring.subjectFailureAnalysis.map((sub: any) => (
                      <tr key={sub.code} className="border-b">
                        <td className="py-2 px-3 font-semibold">{sub.code} — {sub.title}</td>
                        <td className="py-2 px-3">{sub.total}</td>
                        <td className="py-2 px-3">{sub.avgScore}</td>
                        <td className="py-2 px-3">
                          <Badge className={sub.failureRate > 25 ? 'bg-red-100 text-red-700 border-none' : 'bg-emerald-100 text-emerald-700 border-none'}>
                            {sub.failureRate}% ({sub.failed} failed)
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Placement Monitoring */}
      {activeTab === 'placements' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card><CardContent className="p-4"><p className="text-xs text-[hsl(var(--muted-foreground))]">Eligible Senior Cohort</p><p className="text-2xl font-bold">{pm.eligibleStudentsCount || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-[hsl(var(--muted-foreground))]">Verified Placed Students</p><p className="text-2xl font-bold text-emerald-600">{pm.placedStudentsCount || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-[hsl(var(--muted-foreground))]">Highest / Avg Package</p><p className="text-2xl font-bold">{pm.highestPackageLPA || 0} / {pm.averagePackageLPA || 0} LPA</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-[hsl(var(--muted-foreground))]">Median Package</p><p className="text-2xl font-bold">{pm.medianPackageLPA || 0} LPA</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2"><Briefcase className="w-4 h-4 text-blue-600" /> Company-Wise Recruitment Progress</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {(pm.companyRecruitment || []).length === 0 ? (
                <p className="text-xs text-[hsl(var(--muted-foreground))] py-6 text-center">No placement drives recorded yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-[hsl(var(--muted-foreground))]">
                      <th className="py-2 px-3">Company</th>
                      <th className="py-2 px-3">Package (LPA)</th>
                      <th className="py-2 px-3">Applicants</th>
                      <th className="py-2 px-3">Selected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pm.companyRecruitment.map((c: any, idx: number) => (
                      <tr key={idx} className="border-b">
                        <td className="py-2 px-3 font-bold">{c.company}</td>
                        <td className="py-2 px-3">{c.packageLPA} LPA</td>
                        <td className="py-2 px-3">{c.applicants}</td>
                        <td className="py-2 px-3 font-semibold text-emerald-600">{c.selected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: Principal Approval Workflows */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              Configurable institutional approvals for policy changes, official announcements, reports, and record corrections.
            </p>
            <Button size="sm" onClick={() => setShowNewApproval(!showNewApproval)} className="text-xs gap-1">
              <Plus className="w-3.5 h-3.5" /> New Approval Directive
            </Button>
          </div>

          {showNewApproval && (
            <Card>
              <CardContent className="p-4">
                <form onSubmit={handleCreateApproval} className="space-y-3 text-xs">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Title</label>
                      <Input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. R22 Attendance Condonation Policy" />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Category</label>
                      <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full h-9 border rounded-md px-2 bg-transparent">
                        <option value="POLICY_CHANGE">Policy Change</option>
                        <option value="ANNOUNCEMENT">Institutional Announcement</option>
                        <option value="ADMINISTRATIVE_REQUEST">Administrative Request</option>
                        <option value="REPORT">Institutional Report</option>
                        <option value="RECORD_CORRECTION">Academic Record Correction</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Details / Proposal</label>
                    <Input required value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Describe the action or policy requiring Principal authorization..." />
                  </div>
                  <Button type="submit" size="sm">Create Approval Item</Button>
                </form>
              </CardContent>
            </Card>
          )}

          {approvals.length === 0 ? (
            <Card className="border-dashed"><CardContent className="py-12 text-center text-xs text-[hsl(var(--muted-foreground))]">No approval requests logged yet.</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {approvals.map((app) => (
                <Card key={app.id}>
                  <CardContent className="p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">{app.title}</span>
                          <Badge variant="outline" className="text-[10px]">{app.category}</Badge>
                        </div>
                        <p className="text-[hsl(var(--muted-foreground))] mt-1">{app.description}</p>
                        <p className="text-[11px] text-[hsl(var(--muted-foreground))] mt-1">
                          Submitted by <strong>{app.requestedByName || 'Campus Staff'}</strong> ({app.requestedByRole}) • {new Date(app.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <Badge
                        className={
                          app.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700 border-none'
                            : app.status === 'REJECTED'
                            ? 'bg-red-100 text-red-700 border-none'
                            : app.status === 'RETURNED'
                            ? 'bg-amber-100 text-amber-800 border-none'
                            : 'bg-blue-100 text-blue-700 border-none'
                        }
                      >
                        {app.status}
                      </Badge>
                    </div>

                    {app.principalComments && (
                      <div className="p-2 rounded bg-[hsl(var(--accent)/0.4)] text-[11px]">
                        <strong>Principal Remarks:</strong> {app.principalComments}
                      </div>
                    )}

                    {app.status === 'PENDING' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t">
                        <Input
                          placeholder="Add Principal remarks / audit comment..."
                          value={commentMap[app.id] || ''}
                          onChange={(e) => setCommentMap({ ...commentMap, [app.id]: e.target.value })}
                          className="h-8 text-xs flex-1"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" disabled={decidingId === app.id} onClick={() => handleDecision(app.id, 'APPROVED')} className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </Button>
                          <Button size="sm" variant="outline" disabled={decidingId === app.id} onClick={() => handleDecision(app.id, 'RETURNED')} className="h-8 text-xs gap-1">
                            <RotateCcw className="w-3.5 h-3.5" /> Return
                          </Button>
                          <Button size="sm" variant="destructive" disabled={decidingId === app.id} onClick={() => handleDecision(app.id, 'REJECTED')} className="h-8 text-xs gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Institutional Audit Logs */}
      {activeTab === 'audit' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2"><History className="w-4 h-4 text-indigo-600" /> Recent Institutional Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-[hsl(var(--muted-foreground))]">
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Actor</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Entity</th>
                  <th className="py-2 px-3">Metadata</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className="border-b">
                    <td className="py-2 px-3 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-2 px-3">
                      <span className="font-semibold">{log.actorUser?.name}</span>
                      <span className="block text-[10px] text-[hsl(var(--muted-foreground))]">{log.actorUser?.role}</span>
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold">{log.action}</td>
                    <td className="py-2 px-3">{log.entityType}</td>
                    <td className="py-2 px-3 max-w-xs truncate text-[hsl(var(--muted-foreground))]">{log.metaJson}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
