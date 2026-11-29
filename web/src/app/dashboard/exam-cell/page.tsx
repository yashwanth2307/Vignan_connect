'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Ticket, Loader2, CheckCircle2, Shield, Lock, Unlock, FileDown, BarChart3, Upload, Check } from 'lucide-react';
import api from '@/lib/api';

export default function ExamCellPage() {
    const [semesters, setSemesters] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedSection, setSelectedSection] = useState('');
    const [marks, setMarks] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [genResult, setGenResult] = useState<any>(null);
    const [tab, setTab] = useState<'halltickets' | 'marks' | 'signature'>('halltickets');

    // Config state
    const [config, setConfig] = useState<any>({
        academicYear: '2024-2025',
        controllerName: 'Dr. P. Radhika',
        controllerDesignation: 'Controller of Examinations',
        controllerSignatureUrl: '',
        institutionSealUrl: '',
        institutionName: 'Vignan Institute of Technology and Science',
        institutionCode: 'VGNT',
        autonomousNotice: '(An Autonomous Institution - Accredited by NAAC with A+ Grade, Approved by AICTE, Affiliated to JNTUH)',
        examCenter: 'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad',
    });
    const [savingConfig, setSavingConfig] = useState(false);
    const [configSaved, setConfigSaved] = useState(false);
    const [syncingRegs, setSyncingRegs] = useState(false);
    const [syncResult, setSyncResult] = useState<any>(null);

    useEffect(() => {
        (async () => {
            try {
                const sems = await api.get<any[]>('/exam/semesters');
                setSemesters(sems || []);
                const depts = await api.get<any[]>('/departments');
                const allSec: any[] = [];
                for (const d of depts || []) {
                    const detail = await api.get<any>(`/departments/${d.id}`);
                    if (detail.sections) detail.sections.forEach((s: any) => allSec.push({ ...s, deptName: d.name }));
                }
                setSections(allSec);
                const cfg = await api.get<any>('/exam/config/active');
                if (cfg) setConfig((prev: any) => ({ ...prev, ...cfg }));
            } catch {}
        })();
    }, []);

    const generateHallTickets = async () => {
        if (!selectedSemester) return;
        setGenerating(true);
        setGenResult(null);
        try {
            const res = await api.post<any>('/exam/hall-tickets/generate', {
                semesterId: selectedSemester,
                sectionId: selectedSection || undefined,
            });
            setGenResult(res);
        } catch (e: any) { setGenResult({ error: e.message }); }
        setGenerating(false);
    };

    const loadMarks = async () => {
        if (!selectedSemester) return;
        setLoading(true);
        try {
            const data = await api.get<any[]>(`/exam/marks?semesterId=${selectedSemester}`);
            setMarks(data || []);
        } catch {}
        setLoading(false);
    };

    const verifyMark = async (id: string) => {
        try {
            await api.patch(`/exam/marks/${id}/verify`, {});
            loadMarks();
        } catch {}
    };

    const lockMark = async (id: string) => {
        try {
            await api.patch(`/exam/marks/${id}/lock`, {});
            loadMarks();
        } catch {}
    };

    const releaseResults = async () => {
        if (!selectedSemester || !confirm('Release all locked marks for this semester?')) return;
        try {
            await api.post(`/exam/results/release/${selectedSemester}`, {});
            alert('Results released successfully!');
            loadMarks();
        } catch (e: any) { alert(e.message); }
    };

    const downloadMarksReport = async () => {
        if (!selectedSemester) return;
        try {
            let url = `/exam/reports/marks?semesterId=${selectedSemester}`;
            if (selectedSection) url += `&sectionId=${selectedSection}`;
            const data = await api.get<any[]>(url);
            const header = 'Roll No,Name,Section,Department,Subject,Subject Title,Semester,Mid 1,Mid 2,Internal,External,Final,Status\n';
            const rows = data.map(r => `${r.rollNo},${r.name},${r.section},${r.department},${r.subject},${r.subjectTitle},${r.semester},${r.mid1 || ''},${r.mid2 || ''},${r.internal || ''},${r.external || ''},${r.final || ''},${r.status}`).join('\n');
            const blob = new Blob([header + rows], { type: 'text/csv' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `marks_report_sem${semesters.find(s => s.id === selectedSemester)?.number || ''}.csv`;
            a.click();
        } catch (e: any) { alert(e.message); }
    };

    const downloadAttendanceReport = async () => {
        if (!selectedSemester) return;
        try {
            let url = `/exam/reports/attendance?semesterId=${selectedSemester}`;
            if (selectedSection) url += `&sectionId=${selectedSection}`;
            const data = await api.get<any[]>(url);
            const header = 'Roll No,Name,Section,Department,Subject,Total Classes,Present,Absent,Late,OD,ML,Percentage\n';
            const rows = data.map(r => `${r.rollNo},${r.name},${r.section},${r.department},${r.subject},${r.totalClasses},${r.present},${r.absent},${r.late},${r.od},${r.ml},${r.percentage}%`).join('\n');
            const blob = new Blob([header + rows], { type: 'text/csv' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `attendance_report_sem${semesters.find(s => s.id === selectedSemester)?.number || ''}.csv`;
            a.click();
        } catch (e: any) { alert(e.message); }
    };

    const saveConfig = async () => {
        setSavingConfig(true);
        setConfigSaved(false);
        try {
            await api.post('/exam/config', config);
            setConfigSaved(true);
            setTimeout(() => setConfigSaved(false), 3000);
        } catch (e: any) { alert(e.message); }
        setSavingConfig(false);
    };

    const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'controllerSignatureUrl' | 'institutionSealUrl') => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setConfig((prev: any) => ({ ...prev, [field]: reader.result as string }));
        };
        reader.readAsDataURL(file);
    };

    const syncBatchRegulations = async () => {
        setSyncingRegs(true);
        setSyncResult(null);
        try {
            const res = await api.post<any>('/regulations/auto-assign', {});
            setSyncResult(res);
        } catch (e: any) { alert(e.message); }
        setSyncingRegs(false);
    };

    const statusColor: Record<string, string> = {
        DRAFT: 'bg-gray-100 text-gray-700',
        SUBMITTED: 'bg-blue-100 text-blue-700',
        VERIFIED: 'bg-yellow-100 text-yellow-700',
        LOCKED: 'bg-orange-100 text-orange-700',
        RELEASED: 'bg-green-100 text-green-700',
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            <div>
                <h2 className="text-2xl font-bold tracking-tight">Autonomous Examination Cell</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    Manage official hall ticket publishing, marks verification, Controller credentials, and regulation mappings.
                </p>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-[hsl(var(--border))] pb-3">
                <Button variant={tab === 'halltickets' ? 'default' : 'outline'} size="sm" onClick={() => setTab('halltickets')}>
                    <Ticket className="w-4 h-4 mr-1.5" /> Hall Tickets
                </Button>
                <Button variant={tab === 'marks' ? 'default' : 'outline'} size="sm" onClick={() => { setTab('marks'); loadMarks(); }}>
                    <BarChart3 className="w-4 h-4 mr-1.5" /> Marks & Results
                </Button>
                <Button variant={tab === 'signature' ? 'default' : 'outline'} size="sm" onClick={() => setTab('signature')}>
                    <Shield className="w-4 h-4 mr-1.5" /> Controller Credentials & Regulations
                </Button>
            </div>

            {/* Filters (only for halltickets and marks) */}
            {tab !== 'signature' && (
                <Card>
                    <CardContent className="p-4">
                        <div className="grid sm:grid-cols-3 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">Semester</label>
                                <select
                                    value={selectedSemester}
                                    onChange={e => setSelectedSemester(e.target.value)}
                                    className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                >
                                    <option value="">Select Semester</option>
                                    {semesters.map(s => (
                                        <option key={s.id} value={s.id}>
                                            Sem {s.number} ({s.department?.code || ''}) - {s.regulation?.code || 'R22'}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">Section (optional)</label>
                                <select
                                    value={selectedSection}
                                    onChange={e => setSelectedSection(e.target.value)}
                                    className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                >
                                    <option value="">All Sections</option>
                                    {sections.map(s => <option key={s.id} value={s.id}>{s.name} ({s.deptName})</option>)}
                                </select>
                            </div>
                            <div className="flex items-end gap-2">
                                <Button size="sm" variant="outline" onClick={downloadMarksReport} disabled={!selectedSemester}>
                                    <FileDown className="w-3.5 h-3.5 mr-1" /> Marks CSV
                                </Button>
                                <Button size="sm" variant="outline" onClick={downloadAttendanceReport} disabled={!selectedSemester}>
                                    <FileDown className="w-3.5 h-3.5 mr-1" /> Attendance CSV
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Tab 1: Hall Tickets */}
            {tab === 'halltickets' && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Ticket className="w-5 h-5 text-blue-600" />
                            Generate & Publish Hall Tickets
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                            Generates official hall tickets with candidate name, roll number, regulation, scheduled exam sessions, and digital Controller validation.
                        </p>
                        <Button
                            onClick={generateHallTickets}
                            disabled={!selectedSemester || generating}
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                        >
                            {generating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Ticket className="w-4 h-4 mr-2" />}
                            Publish Hall Tickets for Selected Cohort
                        </Button>

                        {genResult && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
                                {genResult.error ? (
                                    <div className="p-3 bg-red-50 text-red-700 rounded-xl text-sm">{genResult.error}</div>
                                ) : (
                                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-sm space-y-1">
                                        <p className="font-semibold flex items-center gap-1.5">
                                            <CheckCircle2 className="w-4 h-4" /> {genResult.message}
                                        </p>
                                        <p className="text-xs">
                                            Total registered students: {genResult.total}. Newly generated: {genResult.generated}. All students can now view and print their hall tickets.
                                        </p>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Tab 2: Marks & Results */}
            {tab === 'marks' && (
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-lg">Marks Verification & Result Release</CardTitle>
                        <Button size="sm" onClick={releaseResults} disabled={!selectedSemester} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <Unlock className="w-4 h-4 mr-1" /> Release Results
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-600" /></div>
                        ) : marks.length === 0 ? (
                            <p className="text-center py-8 text-sm text-[hsl(var(--muted-foreground))]">
                                {selectedSemester ? 'No marks submitted for this semester yet.' : 'Please select a semester above.'}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-sm">
                                    <thead>
                                        <tr className="border-b text-xs text-[hsl(var(--muted-foreground))]">
                                            <th className="p-2 text-left">Roll No</th>
                                            <th className="p-2 text-left">Student</th>
                                            <th className="p-2 text-left">Subject</th>
                                            <th className="p-2 text-center">Mid 1</th>
                                            <th className="p-2 text-center">Mid 2</th>
                                            <th className="p-2 text-center">Internal</th>
                                            <th className="p-2 text-center">External</th>
                                            <th className="p-2 text-center">Status</th>
                                            <th className="p-2 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {marks.map(m => (
                                            <tr key={m.id} className="border-b hover:bg-[hsl(var(--muted))]/50">
                                                <td className="p-2 text-xs font-mono">{m.student?.rollNo}</td>
                                                <td className="p-2 text-xs">{m.student?.user?.name}</td>
                                                <td className="p-2 text-xs">{m.subject?.code}</td>
                                                <td className="p-2 text-center text-xs">{m.mid1 ?? '-'}</td>
                                                <td className="p-2 text-center text-xs">{m.mid2 ?? '-'}</td>
                                                <td className="p-2 text-center text-xs">{m.internal ?? '-'}</td>
                                                <td className="p-2 text-center text-xs">{m.external ?? '-'}</td>
                                                <td className="p-2 text-center">
                                                    <Badge className={`text-[10px] ${statusColor[m.status] || ''}`}>{m.status}</Badge>
                                                </td>
                                                <td className="p-2 text-center">
                                                    <div className="flex gap-1 justify-center">
                                                        {m.status === 'SUBMITTED' && (
                                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => verifyMark(m.id)}>
                                                                <Shield className="w-3 h-3 mr-1" />Verify
                                                            </Button>
                                                        )}
                                                        {m.status === 'VERIFIED' && (
                                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => lockMark(m.id)}>
                                                                <Lock className="w-3 h-3 mr-1" />Lock
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Tab 3: Official Controller Credentials & Regulations */}
            {tab === 'signature' && (
                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Shield className="w-5 h-5 text-blue-600" />
                                Official Controller of Examinations Signatures & Institution Seal
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <p className="text-sm text-[hsl(var(--muted-foreground))]">
                                These official institutional credentials are cryptographically embedded and rendered onto all student autonomous hall tickets and official grade sheets.
                            </p>

                            <div className="grid sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold">Academic Year</label>
                                    <input
                                        type="text"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                        value={config.academicYear || ''}
                                        onChange={e => setConfig({ ...config, academicYear: e.target.value })}
                                        placeholder="2024-2025"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold">Controller of Examinations Name</label>
                                    <input
                                        type="text"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                        value={config.controllerName || ''}
                                        onChange={e => setConfig({ ...config, controllerName: e.target.value })}
                                        placeholder="Dr. P. Radhika"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold">Designation</label>
                                    <input
                                        type="text"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                        value={config.controllerDesignation || ''}
                                        onChange={e => setConfig({ ...config, controllerDesignation: e.target.value })}
                                        placeholder="Controller of Examinations"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold">Examination Centre</label>
                                    <input
                                        type="text"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                        value={config.examCenter || ''}
                                        onChange={e => setConfig({ ...config, examCenter: e.target.value })}
                                        placeholder="Vignan Institute of Technology and Science (Autonomous)"
                                    />
                                </div>
                                <div className="sm:col-span-2 space-y-1.5">
                                    <label className="text-xs font-semibold">Autonomous Accreditation Notice</label>
                                    <input
                                        type="text"
                                        className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm"
                                        value={config.autonomousNotice || ''}
                                        onChange={e => setConfig({ ...config, autonomousNotice: e.target.value })}
                                        placeholder="(An Autonomous Institution - Accredited by NAAC with A+ Grade...)"
                                    />
                                </div>
                            </div>

                            {/* Signatures & Seal Upload */}
                            <div className="grid sm:grid-cols-2 gap-6 pt-2 border-t border-[hsl(var(--border))]">
                                <div className="space-y-3">
                                    <label className="text-xs font-semibold block">Official Controller Signature Image</label>
                                    <div className="flex items-center gap-4">
                                        <div className="w-40 h-20 border-2 border-dashed border-[hsl(var(--border))] rounded-xl flex items-center justify-center p-2 bg-gray-50/50 dark:bg-gray-900/50 overflow-hidden">
                                            {config.controllerSignatureUrl ? (
                                                <img src={config.controllerSignatureUrl} alt="Signature Preview" className="max-h-full object-contain" />
                                            ) : (
                                                <span className="text-[10px] text-[hsl(var(--muted-foreground))]">No Signature</span>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <label className="cursor-pointer">
                                                <input type="file" accept="image/*" className="hidden" onChange={e => handleSignatureUpload(e, 'controllerSignatureUrl')} />
                                                <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl border border-[hsl(var(--input))] text-xs font-medium hover:bg-[hsl(var(--muted))] transition-colors">
                                                    <Upload className="w-3.5 h-3.5 mr-1" /> Upload Signature
                                                </span>
                                            </label>
                                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">Transparent PNG recommended</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-xs font-semibold block">Official Institution Seal</label>
                                    <div className="flex items-center gap-4">
                                        <div className="w-24 h-20 border-2 border-dashed border-[hsl(var(--border))] rounded-xl flex items-center justify-center p-2 bg-gray-50/50 dark:bg-gray-900/50 overflow-hidden">
                                            {config.institutionSealUrl ? (
                                                <img src={config.institutionSealUrl} alt="Seal Preview" className="max-h-full object-contain" />
                                            ) : (
                                                <span className="text-[10px] text-[hsl(var(--muted-foreground))]">No Seal</span>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <label className="cursor-pointer">
                                                <input type="file" accept="image/*" className="hidden" onChange={e => handleSignatureUpload(e, 'institutionSealUrl')} />
                                                <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl border border-[hsl(var(--input))] text-xs font-medium hover:bg-[hsl(var(--muted))] transition-colors">
                                                    <Upload className="w-3.5 h-3.5 mr-1" /> Upload Seal
                                                </span>
                                            </label>
                                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">Official Autonomous Seal</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-[hsl(var(--border))]">
                                <Button onClick={saveConfig} disabled={savingConfig} className="bg-blue-600 hover:bg-blue-700 text-white">
                                    {savingConfig ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                                    Save Official Credentials
                                </Button>
                                {configSaved && (
                                    <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                                        <CheckCircle2 className="w-4 h-4" /> Saved & Synchronized Successfully!
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Automatic Batch Regulation Synchronization */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Regulation Batch Automation Engine</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm text-[hsl(var(--muted-foreground))]">
                                Automatically resolve and bind every student batch (e.g. 2020-2024 &rarr; R20, 2022-2026 &rarr; R22, 2023-2027 &rarr; R22) to their correct Autonomous curriculum regulation. Eliminates manual student regulation errors.
                            </p>
                            <Button
                                onClick={syncBatchRegulations}
                                disabled={syncingRegs}
                                variant="outline"
                                className="border-blue-200 text-blue-700 hover:bg-blue-50"
                            >
                                {syncingRegs ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                Synchronize Canonical Regulations for All Students
                            </Button>

                            {syncResult && (
                                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
                                    <p className="font-semibold">{syncResult.message}</p>
                                    <p className="mt-1">Verified: {syncResult.totalStudents} total students processed across active academic batches.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
