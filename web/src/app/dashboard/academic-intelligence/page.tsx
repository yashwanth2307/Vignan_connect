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

export default function AcademicIntelligencePage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [myAlerts, setMyAlerts] = useState<any[]>([]);

  // Alert Modal
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [alertForm, setAlertForm] = useState({ alertType: 'LOW_ATTENDANCE', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sumData, alertsData] = await Promise.all([
        api.get<any>('/academic-intelligence/risk-summary'),
        api.get<any[]>('/academic-intelligence/my-alerts').catch(() => []),
      ]);
      setSummary(sumData);
      setMyAlerts(alertsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAlert = (student: any) => {
    setSelectedStudent(student);
    setAlertForm({
      alertType: student.attendancePercent < 75 ? 'LOW_ATTENDANCE' : 'FAILING_INTERNALS',
      message: `Student ${student.name} (${student.rollNo}) has attendance of ${student.attendancePercent}% and internal score ${student.avgInternal}/30. Mentor intervention recommended.`,
    });
    setShowAlertModal(true);
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    try {
      setIsSubmitting(true);
      await api.post('/academic-intelligence/mentor-alerts', {
        studentId: selectedStudent.id,
        alertType: alertForm.alertType,
        message: alertForm.message,
      });
      alert('Mentor alert logged successfully');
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
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
          <ShieldAlert className="w-7 h-7 text-amber-600" />
          Academic Intelligence & Early-Risk Warning
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Transparent, rule-based indicators identifying attendance deficits (&lt;75%) and internal performance gaps.
        </p>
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

      {/* At-Risk Students Table */}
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

      {/* Alert Modal */}
      {showAlertModal && selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-600" /> Log Mentor Alert
            </h3>
            <p className="text-xs text-gray-500">
              Trigger formal academic counseling notification for <strong>{selectedStudent.name}</strong> ({selectedStudent.rollNo}).
            </p>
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
