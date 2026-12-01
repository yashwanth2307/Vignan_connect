'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Award, CheckCircle2, FileText, Loader2, Send, ExternalLink } from 'lucide-react';
import api from '@/lib/api';

export default function FacultyEvaluationPage() {
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
    const [submittingId, setSubmittingId] = useState<string | null>(null);
    const [message, setMessage] = useState('');

    const loadTasks = async () => {
        setLoading(true);
        try {
            const data = await api.get<any[]>('/exam/evaluations/my');
            setTasks(data || []);
            const initial: Record<string, string> = {};
            (data || []).forEach((t: any) => {
                if (t.marksRecord?.external != null) {
                    initial[t.id] = String(t.marksRecord.external);
                }
            });
            setMarksDraft(initial);
        } catch (err: any) {
            setMessage(err.message || 'Failed to load allocated answer scripts');
        }
        setLoading(false);
    };

    useEffect(() => {
        loadTasks();
    }, []);

    const submitScore = async (taskId: string) => {
        const val = Number(marksDraft[taskId]);
        if (Number.isNaN(val) || val < 0 || val > 100) {
            setMessage('Enter valid marks between 0 and 100');
            return;
        }
        setSubmittingId(taskId);
        setMessage('');
        try {
            await api.post(`/exam/evaluations/${taskId}/submit`, { marksObtained: val });
            setMessage('Evaluated marks saved & submitted to Examination Cell.');
            await loadTasks();
        } catch (err: any) {
            setMessage(err.message || 'Failed to submit evaluation');
        }
        setSubmittingId(null);
    };

    if (loading) {
        return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>;
    }

    const pendingCount = tasks.filter(t => t.status === 'ASSIGNED' || t.status === 'IN_PROGRESS').length;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <Award className="w-6 h-6 text-indigo-600" /> Scanned Paper Evaluation
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Scanned answer scripts allocated to you by the Examination Cell for evaluation
                    </p>
                </div>
                <div className="flex gap-2">
                    <Badge variant="outline">{tasks.length} Total Scripts</Badge>
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200">{pendingCount} Pending</Badge>
                </div>
            </div>

            {message && (
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-800 dark:text-blue-200">
                    {message}
                </div>
            )}

            {tasks.length === 0 ? (
                <Card>
                    <CardContent className="py-12 text-center">
                        <Award className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p className="text-base font-medium">No papers allocated to you yet</p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                            Once the Examination Cell scans answer scripts and allocates them, they will appear here automatically.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid md:grid-cols-2 gap-4">
                    {tasks.map((task) => {
                        const script = task.answerScript;
                        const subject = script?.examSession?.subject;
                        const semester = script?.examSession?.semester;
                        const isDone = task.status === 'SUBMITTED' || task.status === 'VERIFIED' || task.status === 'LOCKED';
                        return (
                            <Card key={task.id} className={isDone ? 'border-emerald-200 dark:border-emerald-800' : 'border-blue-200 dark:border-blue-900'}>
                                <CardHeader className="pb-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base flex items-center gap-2">
                                                <FileText className="w-4 h-4 text-blue-600" />
                                                Barcode: <span className="font-mono">{script?.barcodeValue}</span>
                                            </CardTitle>
                                            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                                                {subject?.code} — {subject?.title} {semester ? `(Sem ${semester.number})` : ''}
                                            </p>
                                        </div>
                                        <Badge className={isDone ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>
                                            {task.status}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="text-xs space-y-1 bg-[hsl(var(--accent))] p-2.5 rounded-lg">
                                        <div className="flex justify-between">
                                            <span className="text-[hsl(var(--muted-foreground))]">Exam Date:</span>
                                            <span className="font-medium">
                                                {script?.examSession?.date ? new Date(script.examSession.date).toLocaleDateString() : '—'} ({script?.examSession?.slot || 'FN'})
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[hsl(var(--muted-foreground))]">Student:</span>
                                            <span className="font-mono font-semibold">
                                                {script?.student?.rollNo} ({script?.student?.user?.name})
                                            </span>
                                        </div>
                                        {script?.fileUrl && (
                                            <div className="pt-1">
                                                <a
                                                    href={script.fileUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                                                >
                                                    <ExternalLink className="w-3 h-3" /> Open Scanned Answer Script
                                                </a>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Input
                                            type="number"
                                            min={0}
                                            max={100}
                                            placeholder="Enter Marks (0-100)"
                                            value={marksDraft[task.id] ?? ''}
                                            onChange={(e) => setMarksDraft(prev => ({ ...prev, [task.id]: e.target.value }))}
                                            className="flex-1 h-9 text-sm"
                                        />
                                        <Button
                                            size="sm"
                                            onClick={() => submitScore(task.id)}
                                            disabled={submittingId === task.id}
                                            className="bg-indigo-600 hover:bg-indigo-700 text-white"
                                        >
                                            {submittingId === task.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : isDone ? (
                                                <><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Update</>
                                            ) : (
                                                <><Send className="w-3.5 h-3.5 mr-1" /> Submit Marks</>
                                            )}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
