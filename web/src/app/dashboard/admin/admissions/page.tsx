'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  FileCheck, UserPlus, CheckCircle, Clock, XCircle,
  Search, ShieldCheck, ArrowRight, ExternalLink, Filter
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function AdmissionsPage() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [onboardingId, setOnboardingId] = useState<string | null>(null);

  useEffect(() => {
    loadApplications();
  }, [statusFilter]);

  const loadApplications = async () => {
    try {
      setLoading(true);
      const query = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const data = await api.get<any[]>(`/admissions/applications${query}`);
      setApplications(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (id: string, status: string) => {
    try {
      await api.patch(`/admissions/applications/${id}/review`, {
        status,
        remarks: `Reviewed and marked ${status} by admissions office.`,
      });
      loadApplications();
    } catch (err: any) {
      alert(err.message || 'Failed to review application');
    }
  };

  const handleOnboard = async (id: string) => {
    if (!confirm('Are you sure you want to onboard this candidate? This will automatically provision a new Student profile and user account.')) return;
    try {
      setOnboardingId(id);
      const res = await api.post<any>(`/admissions/applications/${id}/onboard`);
      alert(`Student successfully onboarded! Roll Number generated: ${res.rollNo}`);
      loadApplications();
    } catch (err: any) {
      alert(err.message || 'Failed to onboard candidate');
    } finally {
      setOnboardingId(null);
    }
  };

  const filteredApps = applications.filter((a) =>
    a.candidateName?.toLowerCase().includes(search.toLowerCase()) ||
    a.applicationNumber?.toLowerCase().includes(search.toLowerCase()) ||
    a.departmentCode?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <FileCheck className="w-7 h-7 text-blue-600" />
            Admissions & Student Onboarding Pipeline
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Candidate verification, merit review, document validation, and automated student roll number provisioning.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search candidate by name, application number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-white dark:bg-gray-800"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium"
        >
          <option value="ALL">All Application Stages</option>
          <option value="SUBMITTED">Submitted / Pending Review</option>
          <option value="APPROVED">Approved / Ready to Onboard</option>
          <option value="ONBOARDED">Onboarded Active Students</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {/* Applications Table */}
      <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-sm text-gray-400">Loading applications...</div>
          ) : filteredApps.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400">
              No admissions applications found matching current criteria.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                  <th className="p-3.5 pl-5">App Number & Candidate</th>
                  <th className="p-3.5">Program & Dept</th>
                  <th className="p-3.5">Merit Details</th>
                  <th className="p-3.5">Contact</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {filteredApps.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750 transition-colors">
                    <td className="p-3.5 pl-5">
                      <p className="font-bold text-gray-900 dark:text-white">{a.candidateName}</p>
                      <p className="font-mono text-[11px] text-gray-400">{a.applicationNumber}</p>
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold">{a.programApplied}</span>
                      <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                        {a.departmentCode}
                      </span>
                    </td>
                    <td className="p-3.5 space-y-0.5 text-gray-600 dark:text-gray-300">
                      {a.entranceRank && <p>Entrance Rank: <strong>{a.entranceRank}</strong> ({a.entranceExamName || 'EAMCET'})</p>}
                      {a.tenthPercentage && <p>10th: <strong>{a.tenthPercentage}%</strong> • 12th: <strong>{a.twelfthPercentage}%</strong></p>}
                    </td>
                    <td className="p-3.5 text-gray-500">
                      <p>{a.email}</p>
                      <p>{a.phone}</p>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          a.status === 'ONBOARDED'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                            : a.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : a.status === 'REJECTED'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="p-3.5 pr-5 text-right space-x-1.5">
                      {a.status === 'SUBMITTED' && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleReview(a.id, 'APPROVED')}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] h-7 px-2"
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReview(a.id, 'REJECTED')}
                            className="text-[11px] h-7 px-2 text-red-600 hover:bg-red-50"
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {a.status === 'APPROVED' && (
                        <Button
                          size="sm"
                          onClick={() => handleOnboard(a.id)}
                          disabled={onboardingId === a.id}
                          className="bg-purple-600 hover:bg-purple-700 text-white text-[11px] h-7 px-2.5 flex items-center gap-1 shadow-xs"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {onboardingId === a.id ? 'Provisioning...' : 'Onboard Student'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
