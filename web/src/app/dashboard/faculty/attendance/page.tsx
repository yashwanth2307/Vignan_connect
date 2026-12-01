'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, Square, Users, CheckCircle2, XCircle, Loader2, UserCheck, UserX, ClipboardList, Clock, Briefcase, Stethoscope } from 'lucide-react';
import api from '@/lib/api';

type AttStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'OD' | 'ML';

const STATUS_META: Record<AttStatus, { label: string; color: string; bgColor: string; borderColor: string; icon: any }> = {
    PRESENT: { label: 'Present', color: 'text-green-700', bgColor: 'bg-green-50 dark:bg-green-950/20', borderColor: 'border-green-300 dark:border-green-800', icon: CheckCircle2 },
    ABSENT:  { label: 'Absent',  color: 'text-red-700',   bgColor: 'bg-red-50 dark:bg-red-950/20',     borderColor: 'border-red-300 dark:border-red-800',     icon: XCircle },
    LATE:    { label: 'Late',    color: 'text-yellow-700', bgColor: 'bg-yellow-50 dark:bg-yellow-950/20', borderColor: 'border-yellow-300 dark:border-yellow-800', icon: Clock },
    OD:      { label: 'On Duty', color: 'text-blue-700',   bgColor: 'bg-blue-50 dark:bg-blue-950/20',   borderColor: 'border-blue-300 dark:border-blue-800',   icon: Briefcase },
    ML:      { label: 'Medical', color: 'text-purple-700', bgColor: 'bg-purple-50 dark:bg-purple-950/20', borderColor: 'border-purple-300 dark:border-purple-800', icon: Stethoscope },
};

const STATUS_CYCLE: AttStatus[] = ['PRESENT', 'ABSENT', 'LATE', 'OD', 'ML'];

function AttendanceContent() {
    const searchParams = useSearchParams();
    const coId = searchParams.get('coId') || '';
    const hour = searchParams.get('hour') || '1';

    const [offerings, setOfferings] = useState<any[]>([]);
    const [selectedCO, setSelectedCO] = useState(coId);
    const [selectedHour, setSelectedHour] = useState(hour);
    const [session, setSession] = useState<any>(null);
    const [students, setStudents] = useState<any[]>([]);
    const [attendanceMap, setAttendanceMap] = useState<Record<string, AttStatus>>({});
    const [loading, setLoading] = useState(true);
    const [starting, setStarting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    // Summary modal states
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [topicCovered, setTopicCovered] = useState('');
    const [summarizerRollNo, setSummarizerRollNo] = useState('');
    const [summarizerName, setSummarizerName] = useState('');
    const [savingSummary, setSavingSummary] = useState(false);

    useEffect(() => {
        api.get<any[]>('/course-offerings/my').then(data => {
            setOfferings(data);
            if (!selectedCO && data.length > 0) setSelectedCO(data[0].id);
        }).catch(() => { }).finally(() => setLoading(false));
    }, []);

    const startSession = async () => {
        setStarting(true);
        try {
            const data = await api.post<any>('/attendance/sessions/start', {
                courseOfferingId: selectedCO,
                hourIndex: +selectedHour,
            });
            setSession(data.session);
            const studentsList = [...(data.students || [])].sort((a: any, b: any) =>
                (a.rollNo || '').localeCompare(b.rollNo || '', undefined, { numeric: true, sensitivity: 'base' })
            );
            setStudents(studentsList);
            const defaultMap: Record<string, AttStatus> = {};
            studentsList.forEach((s: any) => { defaultMap[s.id] = 'PRESENT'; });
            setAttendanceMap(defaultMap);
            setSubmitted(false);
            setShowSummaryModal(false);
            setTopicCovered('');
            setSummarizerRollNo('');
            setSummarizerName('');
        } catch (err: any) {
            alert(err.message);
        }
        setStarting(false);
    };

    const cycleStatus = (studentId: string) => {
        setAttendanceMap(prev => {
            const current = prev[studentId] || 'PRESENT';
            const idx = STATUS_CYCLE.indexOf(current);
            const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
            return { ...prev, [studentId]: next };
        });
    };

    const markAllStatus = (status: AttStatus) => {
        const map: Record<string, AttStatus> = {};
        students.forEach(s => { map[s.id] = status; });
        setAttendanceMap(map);
    };

    const statusCounts = STATUS_CYCLE.reduce((acc, s) => {
        acc[s] = Object.values(attendanceMap).filter(v => v === s).length;
        return acc;
    }, {} as Record<AttStatus, number>);

    const submitAttendance = async () => {
        if (!session) return;
        setSaving(true);
        try {
            const records = Object.entries(attendanceMap).map(([studentId, status]) => ({
                studentId, status
            }));
            await api.post(`/attendance/sessions/${session.id}/mark`, { records });
            await api.post(`/attendance/sessions/${session.id}/stop`);
            setShowSummaryModal(true);
        } catch (err: any) { alert(err.message); }
        setSaving(false);
    };

    const handleSaveSummary = async () => {
        if (!session) return;
        setSavingSummary(true);
        try {
            await api.post(`/attendance/sessions/${session.id}/summary`, {
                topicCovered,
                summarizerStudentRollNo: summarizerRollNo,
                summarizerStudentName: summarizerName,
            });
            setShowSummaryModal(false);
            setSubmitted(true);
        } catch (err: any) { alert(err.message); }
        setSavingSummary(false);
    };

    const resetSession = () => {
        setSession(null);
        setStudents([]);
        setAttendanceMap({});
        setSubmitted(false);
        setShowSummaryModal(false);
    };

    if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold">Mark Attendance</h2>
                <p className="text-[hsl(var(--muted-foreground))]">Click each student to cycle: Present → Absent → Late → OD → Medical Leave</p>
            </div>

            {/* Class Summary & Topics Covered Pop-up Modal */}
            {showSummaryModal && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-2xl border space-y-4">
                        <div className="flex items-center justify-between border-b pb-3">
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Class Summary</h3>
                            <Badge variant="outline" className="text-blue-600">Period {session?.hourIndex}</Badge>
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">Attendance saved! Please record the topics taught and student summarizer for this session.</p>
                        
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <label className="text-sm font-medium">Topics Covered in Class *</label>
                                <textarea
                                    value={topicCovered}
                                    onChange={e => setTopicCovered(e.target.value)}
                                    placeholder="e.g. Unit 3: Dynamic Programming & Matrix Multiplication"
                                    className="w-full h-24 rounded-xl border border-[hsl(var(--input))] bg-transparent p-3 text-sm"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Summarizer Roll No</label>
                                    <input
                                        type="text"
                                        value={summarizerRollNo}
                                        onChange={e => {
                                            const rNo = e.target.value;
                                            setSummarizerRollNo(rNo);
                                            const matchedStudent = students.find(s => s.rollNo?.toLowerCase() === rNo.trim().toLowerCase());
                                            if (matchedStudent) setSummarizerName(matchedStudent.user?.name || '');
                                        }}
                                        placeholder="e.g. 23891A0501"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Student Name</label>
                                    <input
                                        type="text"
                                        value={summarizerName}
                                        onChange={e => setSummarizerName(e.target.value)}
                                        placeholder="Summarizer Name"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                            <Button onClick={handleSaveSummary} disabled={savingSummary} variant="gradient" className="flex-1">
                                {savingSummary ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save & Finish'}
                            </Button>
                            <Button onClick={() => { setShowSummaryModal(false); setSubmitted(true); }} variant="outline">
                                Skip
                            </Button>
                        </div>
                    </motion.div>
                </div>
            )}

            {!session ? (
                <Card>
                    <CardContent className="p-6">
                        <div className="grid sm:grid-cols-3 gap-4 items-end">
                            <div className="space-y-1">
                                <label className="text-sm font-medium">Course Offering</label>
                                <select value={selectedCO} onChange={e => setSelectedCO(e.target.value)} className="flex h-10 w-full rounded-xl border border-[hsl(var(--input))] bg-transparent px-4 py-2 text-sm">
                                    {offerings.length === 0 && <option>No offerings found</option>}
                                    {offerings.map(o => <option key={o.id} value={o.id}>{o.subject?.code} - {o.subject?.title} ({o.section?.name})</option>)}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-sm font-medium">Hour / Period</label>
                                <select value={selectedHour} onChange={e => setSelectedHour(e.target.value)} className="flex h-10 w-full rounded-xl border border-[hsl(var(--input))] bg-transparent px-4 py-2 text-sm">
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(h => <option key={h} value={h}>Period {h}</option>)}
                                </select>
                            </div>
                            <Button onClick={startSession} disabled={starting || !selectedCO} variant="gradient" size="lg">
                                {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Play className="w-4 h-4" /> Start Session</>}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : submitted ? (
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
                    <Card className="border-green-200 dark:border-green-800">
                        <CardContent className="p-8 text-center">
                            <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
                            <h3 className="text-2xl font-bold mb-2 text-green-700 dark:text-green-400">Attendance Submitted!</h3>
                            <div className="flex flex-wrap gap-3 justify-center mb-4">
                                {STATUS_CYCLE.map(s => statusCounts[s] > 0 && (
                                    <span key={s} className={`font-semibold ${STATUS_META[s].color}`}>
                                        {statusCounts[s]} {STATUS_META[s].label}
                                    </span>
                                ))}
                                <span className="text-[hsl(var(--muted-foreground))]">/ {students.length} Total</span>
                            </div>
                            <div className="flex gap-3 justify-center mb-4">
                                <Badge variant="secondary">{session.courseOffering?.subject?.title || 'Subject'}</Badge>
                                <Badge variant="outline">{session.courseOffering?.section?.name || 'Section'}</Badge>
                                <Badge variant="outline">Period {session.hourIndex}</Badge>
                            </div>
                            <Button onClick={resetSession} variant="gradient" className="mt-3">
                                <ClipboardList className="w-4 h-4 mr-2" /> Take Another Attendance
                            </Button>
                        </CardContent>
                    </Card>
                </motion.div>
            ) : (
                <div className="space-y-4">
                    <Card className="overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-blue-600 to-purple-600 text-white py-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Users className="w-5 h-5" />
                                    <CardTitle className="text-lg">Mark Attendance</CardTitle>
                                </div>
                                <Button variant="outline" size="sm" onClick={resetSession} className="text-white border-white/30 hover:bg-white/20">
                                    <Square className="w-4 h-4 mr-1" /> Cancel
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="flex flex-wrap gap-3 mb-4">
                                <Badge variant="secondary">{session.courseOffering?.subject?.title || 'Subject'}</Badge>
                                <Badge variant="outline">{session.courseOffering?.section?.name || 'Section'}</Badge>
                                <Badge variant="outline">Period {session.hourIndex}</Badge>
                                <Badge>{new Date().toLocaleDateString()}</Badge>
                            </div>
                            <div className="flex gap-2 items-center flex-wrap mb-2">
                                {STATUS_CYCLE.map(s => {
                                    const meta = STATUS_META[s];
                                    return (
                                        <Button key={s} size="sm" variant="outline" onClick={() => markAllStatus(s)}
                                            className={`text-xs ${meta.color} hover:${meta.bgColor}`}>
                                            All {meta.label}
                                        </Button>
                                    );
                                })}
                                <div className="ml-auto flex gap-3 text-sm font-medium flex-wrap">
                                    {STATUS_CYCLE.map(s => statusCounts[s] > 0 && (
                                        <span key={s} className={STATUS_META[s].color}>
                                            {statusCounts[s]} {STATUS_META[s].label}
                                        </span>
                                    ))}
                                    <span className="text-[hsl(var(--muted-foreground))]">/ {students.length} Total</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="rounded-xl border border-[hsl(var(--border))] overflow-hidden bg-[hsl(var(--card))]">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-[hsl(var(--muted))] border-b border-[hsl(var(--border))] text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                                    <th className="py-2.5 px-3 text-left w-12">#</th>
                                    <th className="py-2.5 px-3 text-left">Roll No</th>
                                    <th className="py-2.5 px-3 text-left">Student Name</th>
                                    <th className="py-2.5 px-3 text-center">Present / Absent</th>
                                    <th className="py-2.5 px-3 text-right hidden sm:table-cell">Other Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[hsl(var(--border)/0.5)]">
                                {[...students]
                                    .sort((a, b) => (a.rollNo || '').localeCompare(b.rollNo || '', undefined, { numeric: true, sensitivity: 'base' }))
                                    .map((s, i) => {
                                        const status = attendanceMap[s.id] || 'PRESENT';
                                        const rowBg =
                                            status === 'ABSENT'
                                                ? 'bg-red-50/60 dark:bg-red-950/20'
                                                : status === 'PRESENT'
                                                    ? 'bg-green-50/30 dark:bg-green-950/10'
                                                    : 'bg-amber-50/40 dark:bg-amber-950/15';
                                        return (
                                            <tr key={s.id} className={`${rowBg} transition-colors`}>
                                                <td className="py-2.5 px-3 text-xs text-[hsl(var(--muted-foreground))] font-mono">
                                                    {i + 1}
                                                </td>
                                                <td className="py-2.5 px-3 font-mono font-semibold text-xs sm:text-sm">
                                                    {s.rollNo}
                                                </td>
                                                <td className="py-2.5 px-3 font-medium">
                                                    {s.user?.name}
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="flex items-center justify-center gap-4">
                                                        <label className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border cursor-pointer text-xs font-semibold transition-all ${status === 'PRESENT' ? 'bg-green-600 text-white border-green-600 shadow-xs' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-green-50 dark:hover:bg-green-950/30'}`}>
                                                            <input
                                                                type="radio"
                                                                name={`att-${s.id}`}
                                                                value="PRESENT"
                                                                checked={status === 'PRESENT'}
                                                                onChange={() => setAttendanceMap(prev => ({ ...prev, [s.id]: 'PRESENT' }))}
                                                                className="accent-green-600 w-3.5 h-3.5"
                                                            />
                                                            Present
                                                        </label>
                                                        <label className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border cursor-pointer text-xs font-semibold transition-all ${status === 'ABSENT' ? 'bg-red-600 text-white border-red-600 shadow-xs' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-red-50 dark:hover:bg-red-950/30'}`}>
                                                            <input
                                                                type="radio"
                                                                name={`att-${s.id}`}
                                                                value="ABSENT"
                                                                checked={status === 'ABSENT'}
                                                                onChange={() => setAttendanceMap(prev => ({ ...prev, [s.id]: 'ABSENT' }))}
                                                                className="accent-red-600 w-3.5 h-3.5"
                                                            />
                                                            Absent
                                                        </label>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3 text-right hidden sm:table-cell">
                                                    <div className="inline-flex gap-1">
                                                        {(['LATE', 'OD', 'ML'] as AttStatus[]).map(st => (
                                                            <button
                                                                key={st}
                                                                type="button"
                                                                onClick={() => setAttendanceMap(prev => ({ ...prev, [s.id]: st }))}
                                                                className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${status === st ? 'bg-blue-600 text-white border-blue-600' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]'}`}
                                                            >
                                                                {st}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                            </tbody>
                        </table>
                    </div>

                    {students.length === 0 && (
                        <Card>
                            <CardContent className="py-12 text-center text-[hsl(var(--muted-foreground))]">
                                <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                No students registered in this section
                            </CardContent>
                        </Card>
                    )}

                    {students.length > 0 && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="sticky bottom-4">
                            <Button onClick={submitAttendance} disabled={saving} variant="gradient" size="lg" className="w-full text-base py-6 shadow-lg">
                                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                                    <>
                                        <CheckCircle2 className="w-5 h-5 mr-2" />
                                        Submit — {STATUS_CYCLE.filter(s => statusCounts[s] > 0).map(s => `${statusCounts[s]} ${STATUS_META[s].label}`).join(', ')}
                                    </>
                                )}
                            </Button>
                        </motion.div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function FacultyAttendancePage() {
    return (
        <Suspense fallback={<div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>}>
            <AttendanceContent />
        </Suspense>
    );
}
