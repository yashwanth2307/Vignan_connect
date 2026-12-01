'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileText, Loader2, QrCode, Send, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';

export default function ExamScriptsPage() {
    const [sessions, setSessions] = useState<any[]>([]);
    const [selectedSession, setSelectedSession] = useState('');
    const [scripts, setScripts] = useState<any[]>([]);
    const [facultyList, setFacultyList] = useState<any[]>([]);
    const [selectedFacultyId, setSelectedFacultyId] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState('');

    useEffect(() => {
        (async () => {
            try {
                const [sess, fac] = await Promise.all([
                    api.get<any[]>('/exam/sessions'),
                    api.get<any[]>('/users?role=FACULTY').catch(() => []),
                ]);
                setSessions(sess || []);
                setFacultyList(fac || []);
                if (sess && sess.length > 0) setSelectedSession(sess[0].id);
            } catch {}
            setLoading(false);
        })();
    }, []);

    const loadScripts = async (sessId: string) => {
        if (!sessId) return;
        try {
            const list = await api.get<any[]>(`/exam/sessions/${sessId}/scripts`);
            setScripts(list || []);
        } catch {
            setScripts([]);
        }
    };

    useEffect(() => {
        if (selectedSession) loadScripts(selectedSession);
    }, [selectedSession]);

    const generateScripts = async () => {
        if (!selectedSession) return;
        setBusy(true);
        setFeedback('');
        try {
            const res = await api.post<any>(`/exam/sessions/${selectedSession}/generate-scripts`, {});
            setFeedback(`Generated/scanned ${res.generated ?? 0} barcoded answer scripts.`);
            await loadScripts(selectedSession);
        } catch (err: any) {
            setFeedback(err.message || 'Failed to generate scripts');
        }
        setBusy(false);
    };

    const allocateToFaculty = async () => {
        if (!selectedSession) return;
        setBusy(true);
        setFeedback('');
        try {
            const res = await api.post<any>(`/exam/sessions/${selectedSession}/distribute`, {
                facultyId: selectedFacultyId || undefined,
            });
            setFeedback(`Allocated ${res.distributed ?? 0} answer scripts to Faculty Evaluation queue.`);
            await loadScripts(selectedSession);
        } catch (err: any) {
            setFeedback(err.message || 'Failed to allocate scripts');
        }
        setBusy(false);
    };

    if (loading) {
        return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>;
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold">Scanned Answer Scripts &amp; Faculty Allocation</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    Generate/scan barcoded answer scripts and allocate them to Faculty for evaluation
                </p>
            </div>

            <Card>
                <CardContent className="p-4 flex flex-wrap gap-3 items-end">
                    <div className="flex-1 min-w-[220px] space-y-1">
                        <label className="text-xs font-semibold">Exam Session (Subject Timetable)</label>
                        <select
                            value={selectedSession}
                            onChange={e => setSelectedSession(e.target.value)}
                            className="flex h-10 w-full rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 text-sm"
                        >
                            {sessions.length === 0 && <option value="">No exam sessions created yet</option>}
                            {sessions.map(s => (
                                <option key={s.id} value={s.id}>
                                    {s.subject?.code} — {s.subject?.title} (Sem {s.semester?.number}, {new Date(s.date).toLocaleDateString()} {s.slot})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="min-w-[200px] space-y-1">
                        <label className="text-xs font-semibold">Allocate To Faculty (Optional)</label>
                        <select
                            value={selectedFacultyId}
                            onChange={e => setSelectedFacultyId(e.target.value)}
                            className="flex h-10 w-full rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 text-sm"
                        >
                            <option value="">Auto-Match Subject Faculty</option>
                            {facultyList.map(f => (
                                <option key={f.id} value={f.id}>{f.name} ({f.email})</option>
                            ))}
                        </select>
                    </div>
                    <Button onClick={generateScripts} disabled={!selectedSession || busy} variant="outline">
                        <QrCode className="w-4 h-4 mr-1.5" /> Scan / Generate Scripts
                    </Button>
                    <Button onClick={allocateToFaculty} disabled={!selectedSession || busy} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                        <Send className="w-4 h-4 mr-1.5" /> Allocate to Faculty
                    </Button>
                </CardContent>
            </Card>

            {feedback && (
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-800 dark:text-blue-200">
                    {feedback}
                </div>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Answer Scripts ({scripts.length})</CardTitle>
                </CardHeader>
                <CardContent>
                    {scripts.length === 0 ? (
                        <div className="py-10 text-center text-[hsl(var(--muted-foreground))]">
                            <FileText className="w-10 h-10 mx-auto mb-2 opacity-30" />
                            <p className="text-sm">No barcoded scripts generated for this session yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {scripts.map(sc => (
                                <div key={sc.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[hsl(var(--border))]">
                                    <div>
                                        <p className="font-mono font-bold text-sm">{sc.barcodeValue}</p>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                            Student: {sc.student?.rollNo} — {sc.student?.user?.name}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {sc.evaluationTask ? (
                                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 flex items-center gap-1">
                                                <CheckCircle2 className="w-3 h-3" />
                                                Allocated: {sc.evaluationTask.assignedFaculty?.user?.name || 'Faculty'} ({sc.evaluationTask.status})
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline">Unallocated</Badge>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
