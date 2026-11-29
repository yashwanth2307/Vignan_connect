'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Activity, Calendar, Clock, CheckCircle, FileText,
  AlertCircle, Plus, Award
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function FacultyWorkloadPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Leave Application Modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'CASUAL',
    startDate: '',
    endDate: '',
    numberOfDays: 1,
    reason: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadWorkload();
  }, []);

  const loadWorkload = async () => {
    try {
      setLoading(true);
      const [wData, lData] = await Promise.all([
        api.get<any>('/faculty-mgmt/workload'),
        api.get<any[]>('/faculty-mgmt/leaves'),
      ]);
      setData(wData);
      setLeaves(lData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/faculty-mgmt/leaves', leaveForm);
      alert('Leave application submitted to HOD successfully');
      setShowLeaveModal(false);
      setLeaveForm({
        leaveType: 'CASUAL',
        startDate: '',
        endDate: '',
        numberOfDays: 1,
        reason: '',
      });
      loadWorkload();
    } catch (err: any) {
      alert(err.message || 'Failed to apply leave');
    } finally {
      setIsSubmitting(false);
    }
  };

  const workload = data?.workload;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Activity className="w-7 h-7 text-indigo-600" />
            Faculty Workload & Leave Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Weekly teaching hours, lab allocations, student mentoring load, and casual/OD leave requests.
          </p>
        </div>

        <Button
          onClick={() => setShowLeaveModal(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" /> Apply for Leave
        </Button>
      </div>

      {/* Workload Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-gray-400 uppercase">Theory Lectures</span>
            <h3 className="text-2xl font-black text-blue-600 mt-1">
              {workload?.theoryHours ?? 0} Hrs/Wk
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Direct classroom instruction</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-gray-400 uppercase">Practical / Lab</span>
            <h3 className="text-2xl font-black text-indigo-600 mt-1">
              {workload?.labHours ?? 0} Hrs/Wk
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Hands-on lab supervision</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-gray-400 uppercase">Student Mentees</span>
            <h3 className="text-2xl font-black text-purple-600 mt-1">
              {workload?.mentoringCount ?? 15} Students
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Active mentoring cohort</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-gray-400 uppercase">Load Utilization</span>
            <h3 className="text-2xl font-black text-emerald-600 mt-1">
              {workload?.workloadPercentage ?? 85}%
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Norm: 16-20 periods per week</p>
          </CardContent>
        </Card>
      </div>

      {/* Leave Application History */}
      <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
        <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" /> Leave Applications & Approvals
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {leaves.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400">
              No leave applications logged. You have a full active attendance standing.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                  <th className="p-3.5 pl-5">Leave Type</th>
                  <th className="p-3.5">Start Date</th>
                  <th className="p-3.5">End Date</th>
                  <th className="p-3.5">Days</th>
                  <th className="p-3.5">Reason</th>
                  <th className="p-3.5 pr-5">Approval Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {leaves.map((l) => (
                  <tr key={l.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750">
                    <td className="p-3.5 pl-5 font-bold text-gray-900 dark:text-white">
                      {l.leaveType}
                    </td>
                    <td className="p-3.5 text-gray-500">
                      {new Date(l.startDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-3.5 text-gray-500">
                      {new Date(l.endDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-3.5 font-semibold">{l.numberOfDays} Day(s)</td>
                    <td className="p-3.5 text-gray-600 dark:text-gray-300 max-w-xs truncate">
                      {l.reason}
                    </td>
                    <td className="p-3.5 pr-5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          l.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : l.status === 'REJECTED'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Leave Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-600" /> Apply for Faculty Leave
            </h3>
            <form onSubmit={handleApplyLeave} className="space-y-3">
              <div>
                <Label className="text-xs font-semibold">Leave Type</Label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                  className="w-full mt-1 p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                >
                  <option value="CASUAL">Casual Leave (CL)</option>
                  <option value="SICK">Sick / Medical Leave (ML)</option>
                  <option value="OD">On-Duty / Conference Leave (OD)</option>
                  <option value="ACADEMIC">Academic / Valuation Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold">From Date</Label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">To Date</Label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    className="mt-1 text-xs"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs font-semibold">Reason & Arrangement Details</Label>
                <textarea
                  required
                  rows={3}
                  placeholder="Specify reason and faculty covering your lecture slots..."
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="w-full mt-1 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowLeaveModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-indigo-600 text-white">
                  {isSubmitting ? 'Submitting...' : 'Submit to HOD'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
