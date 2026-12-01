'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar, Plus, X, Loader2 } from 'lucide-react';
import api from '@/lib/api';

export default function ExamSessionsPage() {
    const [sessions, setSessions] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [semesterId, setSemesterId] = useState('');
    const [subjectId, setSubjectId] = useState('');
    const [date, setDate] = useState('');
    const [slot, setSlot] = useState('FN');

    const loadAll = async () => {
        try {
            const [sess, sems, subs] = await Promise.all([
                api.get<any[]>('/exam/sessions'),
                api.get<any[]>('/exam/semesters'),
                api.get<any[]>('/subjects'),
            ]);
            setSessions(sess || []);
            setSemesters(sems || []);
            setSubjects(subs || []);
        } catch {}
        setLoading(false);
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!semesterId || !subjectId || !date) return;
        setSaving(true);
        setError('');
        try {
            await api.post('/exam/sessions', { semesterId, subjectId, date, slot });
            setShowForm(false);
            setDate('');
            await loadAll();
        } catch (err: any) {
            setError(err.message || 'Failed to schedule exam session');
        }
        setSaving(false);
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Exam Timetable &amp; Sessions</h2>
                    <p className="text-[hsl(var(--muted-foreground))]">Schedule branch, year, and semester-wise exam dates for Hall Tickets and Answer Scripts</p>
                </div>
                <Button onClick={() => setShowForm(true)} variant="gradient">
                    <Plus className="w-4 h-4 mr-1" /> Schedule Exam Session
                </Button>
            </div>

            {showForm && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle>Create Exam Timetable Entry</CardTitle>
                            <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></Button>
                        </CardHeader>
                        <CardContent>
                            {error && <div className="text-red-500 text-xs mb-3 p-2 rounded bg-red-50 dark:bg-red-950/30">{error}</div>}
                            <form onSubmit={handleCreate} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="space-y-1">
                                    <Label>Semester &amp; Branch *</Label>
                                    <select value={semesterId} onChange={e => setSemesterId(e.target.value)} required className="w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 text-sm">
                                        <option value="">Select Semester</option>
                                        {semesters.map(s => (
                                            <option key={s.id} value={s.id}>
                                                Sem {s.number} (Year {Math.ceil(s.number / 2)}) — {s.department?.code || 'Dept'}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <Label>Subject *</Label>
                                    <select value={subjectId} onChange={e => setSubjectId(e.target.value)} required className="w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 text-sm">
                                        <option value="">Select Subject</option>
                                        {subjects.map(sub => (
                                            <option key={sub.id} value={sub.id}>
                                                {sub.code} — {sub.title} (Sem {sub.semesterNumber})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <Label>Exam Date *</Label>
                                    <Input type="date" value={date} onChange={e => setDate(e.target.value)} required />
                                </div>
                                <div className="space-y-1">
                                    <Label>Session Slot *</Label>
                                    <select value={slot} onChange={e => setSlot(e.target.value)} className="w-full h-10 rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 text-sm">
                                        <option value="FN">FN (09:30 AM - 12:30 PM)</option>
                                        <option value="AN">AN (02:00 PM - 05:00 PM)</option>
                                    </select>
                                </div>
                                <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                                    <Button type="submit" disabled={saving}>
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Exam Schedule'}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
            ) : sessions.length === 0 ? (
                <Card>
                    <CardContent className="py-12 text-center text-[hsl(var(--muted-foreground))]">
                        <Calendar className="w-12 h-12 mx-auto mb-4 opacity-40" />
                        <p className="text-lg font-medium">No exam sessions yet</p>
                        <p className="text-sm mt-1">Create your first exam session to set examination timetable for hall tickets</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {sessions.map((s) => (
                        <Card key={s.id}>
                            <CardContent className="p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-mono font-bold text-xs text-blue-600">{s.subject?.code}</p>
                                        <p className="font-semibold text-sm">{s.subject?.title}</p>
                                    </div>
                                    <Badge variant="outline">{s.slot}</Badge>
                                </div>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Sem {s.semester?.number} (Year {Math.ceil((s.semester?.number || 1) / 2)}) • {new Date(s.date).toLocaleDateString()}
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
