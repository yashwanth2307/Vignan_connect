'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  HeartHandshake, ClipboardCheck, Award, CreditCard,
  Bell, User, ShieldCheck, CheckCircle2, AlertTriangle, ArrowRight
} from 'lucide-react';
import Link from 'next/link';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function ParentPortalPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadParentOverview();
  }, []);

  const loadParentOverview = async () => {
    try {
      setLoading(true);
      const res = await api.get<any>('/parent-portal/student-overview');
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const student = data?.student;
  const attendance = data?.attendance;
  const fee = data?.feeStatus;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-transparent dark:from-blue-950/40 rounded-2xl border border-blue-100 dark:border-blue-900/60 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              Parent & Guardian Portal
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                Verified Access
              </span>
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Controlled parental visibility into ward attendance, examination results, and fee accounts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/ai-assistant"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-xs"
          >
            Ask AI Assistant
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="p-16 text-center text-sm text-gray-400 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800">
          Loading student progress records...
        </div>
      ) : !student ? (
        <div className="p-16 text-center text-sm text-gray-400 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800">
          No ward record currently mapped to your parent account. Please verify with campus administration.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Ward Bio Bar */}
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold text-base">
                  {student.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-base text-gray-900 dark:text-white">{student.name}</h3>
                  <p className="font-mono text-xs text-gray-500">Roll No: {student.rollNo}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-750 font-medium">
                  {student.department}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-750 font-medium">
                  Section {student.section}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-750 font-medium">
                  Year {student.currentYear} • Sem {student.currentSemester}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Three Key Status Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Attendance Status */}
            <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-400 uppercase">Live Attendance</span>
                  <ClipboardCheck className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className={`text-3xl font-black ${attendance?.percentage < 75 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {attendance?.percentage}%
                </h3>
                <p className="text-xs text-gray-500">
                  {attendance?.attended} sessions attended out of {attendance?.totalSessions} registered.
                </p>
                <div className="pt-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      attendance?.percentage >= 75
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    }`}
                  >
                    {attendance?.percentage >= 75 ? 'Satisfactory Standing' : 'Below Mandatory 75%'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Fee Status */}
            <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-400 uppercase">Fee Account</span>
                  <CreditCard className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="text-3xl font-black text-gray-900 dark:text-white">
                  ₹{(fee?.balanceDue ?? 0).toLocaleString('en-IN')}
                </h3>
                <p className="text-xs text-gray-500">
                  Pending Balance of ₹{(fee?.totalFee ?? 115000).toLocaleString('en-IN')} total.
                </p>
                <div className="pt-2">
                  <Link
                    href="/dashboard/fees"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline"
                  >
                    View Receipts & Pay Online <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Examination Summary */}
            <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-400 uppercase">Examinations</span>
                  <Award className="w-5 h-5 text-indigo-600" />
                </div>
                <h3 className="text-3xl font-black text-indigo-600 dark:text-indigo-400">
                  {data?.marks?.length || 0}
                </h3>
                <p className="text-xs text-gray-500">
                  Published subject results recorded on official transcript.
                </p>
                <div className="pt-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 uppercase">
                    Exam Cell Verified
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Published Results Table */}
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700">
              <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-600" /> Published Examination Marks
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {data?.marks?.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  No published marks available at this time. Standard verification in progress.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                      <th className="p-3.5 pl-5">Course Title</th>
                      <th className="p-3.5">Internal Score</th>
                      <th className="p-3.5">External Score</th>
                      <th className="p-3.5 pr-5">Letter Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                    {data.marks.map((m: any, idx: number) => (
                      <tr key={idx} className="hover:bg-gray-50/50 dark:hover:bg-gray-750">
                        <td className="p-3.5 pl-5 font-semibold text-gray-900 dark:text-white">
                          {m.subject}
                        </td>
                        <td className="p-3.5 font-medium">{m.internalMarks ?? 'N/A'}</td>
                        <td className="p-3.5 font-medium">{m.externalMarks ?? 'N/A'}</td>
                        <td className="p-3.5 pr-5 font-bold text-blue-600">{m.grade ?? 'P'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
