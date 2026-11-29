'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    Sparkles, Search, Filter, Code2, Award, Briefcase, ExternalLink, Github, Linkedin,
    UserCheck, Loader2, CheckCircle2, BookmarkPlus, Trash2, Users, BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/api';

export default function FacultyStudentTalentDiscoveryPage() {
    const [students, setStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [regulations, setRegulations] = useState<any[]>([]);

    // Filters
    const [selectedDept, setSelectedDept] = useState('');
    const [selectedSec, setSelectedSec] = useState('');
    const [selectedReg, setSelectedReg] = useState('');
    const [selectedSem, setSelectedSem] = useState('');
    const [skillFilter, setSkillFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [aiQuery, setAiQuery] = useState('');
    const [aiSearching, setAiSearching] = useState(false);

    // Active View
    const [view, setView] = useState<'browse' | 'shortlists'>('browse');
    const [shortlists, setShortlists] = useState<any[]>([]);

    // Shortlist Modal
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [shortlistPurpose, setShortlistPurpose] = useState('HACKATHON_TEAM');
    const [shortlistNotes, setShortlistNotes] = useState('');
    const [shortlisting, setShortlisting] = useState(false);
    const [shortlistNotice, setShortlistNotice] = useState<string | null>(null);

    const loadDropdowns = async () => {
        try {
            const [depts, regs] = await Promise.all([
                api.get<any[]>('/departments'),
                api.get<any[]>('/regulations'),
            ]);
            setDepartments(depts || []);
            setRegulations(regs || []);
        } catch (e) {
            console.error('Error loading filters:', e);
        }
    };

    const loadTalent = async () => {
        setLoading(true);
        try {
            const data = await api.post<any[]>('/faculty-mgmt/talent/search', {
                departmentId: selectedDept || undefined,
                sectionId: selectedSec || undefined,
                regulationId: selectedReg || undefined,
                semester: selectedSem ? Number(selectedSem) : undefined,
                skill: skillFilter || undefined,
                search: searchQuery || undefined,
            });
            setStudents(data || []);
        } catch (e) {
            console.error('Error loading talent:', e);
        } finally {
            setLoading(false);
        }
    };

    const loadShortlists = async () => {
        try {
            const data = await api.get<any[]>('/faculty-mgmt/talent/shortlists');
            setShortlists(data || []);
        } catch (e) {
            console.error('Error loading shortlists:', e);
        }
    };

    useEffect(() => {
        loadDropdowns();
        loadTalent();
        loadShortlists();
    }, []);

    const handleSearch = () => {
        loadTalent();
    };

    const handleAiSearch = async () => {
        if (!aiQuery.trim()) return;
        setAiSearching(true);
        try {
            const data = await api.post<any[]>('/ai-assistant/talent-search', {
                query: aiQuery,
                departmentId: selectedDept || undefined,
            });
            setStudents(data || []);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setAiSearching(false);
        }
    };

    const handleShortlistSubmit = async () => {
        if (!selectedStudent) return;
        setShortlisting(true);
        try {
            const res = await api.post<any>('/faculty-mgmt/talent/shortlist', {
                studentId: selectedStudent.id,
                purpose: shortlistPurpose,
                notes: shortlistNotes,
            });
            setShortlistNotice(res.message);
            setTimeout(() => setShortlistNotice(null), 3500);
            setSelectedStudent(null);
            setShortlistNotes('');
            loadTalent();
            loadShortlists();
        } catch (e: any) {
            alert(e.message);
        } finally {
            setShortlisting(false);
        }
    };

    const handleRemoveShortlist = async (id: string) => {
        if (!confirm('Remove student from shortlist?')) return;
        try {
            await api.patch(`/faculty-mgmt/talent/shortlist/${id}/remove`, {});
            loadTalent();
            loadShortlists();
        } catch (e: any) { alert(e.message); }
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-12">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <Users className="w-6 h-6 text-blue-600" /> Student Talent Discovery
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Discover, filter, and shortlist students by verified technical skills, projects, hackathon awards, and academic cohorts.
                    </p>
                </div>

                <div className="flex gap-2">
                    <Button
                        variant={view === 'browse' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setView('browse')}
                        className="text-xs"
                    >
                        Browse Talent ({students.length})
                    </Button>
                    <Button
                        variant={view === 'shortlists' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => { setView('shortlists'); loadShortlists(); }}
                        className="text-xs"
                    >
                        My Shortlists ({shortlists.length})
                    </Button>
                </div>
            </div>

            {shortlistNotice && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {shortlistNotice}
                </motion.div>
            )}

            {/* BROWSE VIEW */}
            {view === 'browse' && (
                <div className="space-y-6">
                    {/* Natural Language AI Search Banner */}
                    <Card className="border-2 border-blue-200 dark:border-blue-900 bg-gradient-to-r from-blue-50/50 via-indigo-50/30 to-purple-50/40 dark:from-blue-950/20 dark:to-purple-950/20">
                        <CardContent className="p-4 space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wide">
                                <Sparkles className="w-4 h-4 text-blue-600" />
                                AI Natural-Language Talent Search
                            </div>
                            <div className="flex gap-2">
                                <Input
                                    value={aiQuery}
                                    onChange={e => setAiQuery(e.target.value)}
                                    placeholder="e.g. Find students who know Python, built full-stack apps, and won hackathons..."
                                    className="bg-white dark:bg-gray-900 text-xs"
                                    onKeyDown={e => { if (e.key === 'Enter') handleAiSearch(); }}
                                />
                                <Button
                                    onClick={handleAiSearch}
                                    disabled={aiSearching || !aiQuery.trim()}
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 flex-shrink-0"
                                >
                                    {aiSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Search className="w-3.5 h-3.5 mr-1" />}
                                    AI Search
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Multi-Dimensional Filter Bar */}
                    <Card>
                        <CardContent className="p-4 space-y-3">
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                                <div>
                                    <label className="font-semibold block mb-1">Department</label>
                                    <select
                                        value={selectedDept}
                                        onChange={e => setSelectedDept(e.target.value)}
                                        className="w-full h-9 rounded-lg border border-[hsl(var(--input))] bg-transparent px-2 text-xs"
                                    >
                                        <option value="">All Departments</option>
                                        {departments.map(d => <option key={d.id} value={d.id}>{d.code} - {d.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-semibold block mb-1">Regulation</label>
                                    <select
                                        value={selectedReg}
                                        onChange={e => setSelectedReg(e.target.value)}
                                        className="w-full h-9 rounded-lg border border-[hsl(var(--input))] bg-transparent px-2 text-xs"
                                    >
                                        <option value="">All Regulations</option>
                                        {regulations.map(r => <option key={r.id} value={r.id}>{r.code}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-semibold block mb-1">Semester</label>
                                    <select
                                        value={selectedSem}
                                        onChange={e => setSelectedSem(e.target.value)}
                                        className="w-full h-9 rounded-lg border border-[hsl(var(--input))] bg-transparent px-2 text-xs"
                                    >
                                        <option value="">All Semesters</option>
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-semibold block mb-1">Filter by Skill</label>
                                    <Input
                                        value={skillFilter}
                                        onChange={e => setSkillFilter(e.target.value)}
                                        placeholder="e.g. React, Python"
                                        className="h-9 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="font-semibold block mb-1">Student Search</label>
                                    <Input
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        placeholder="Name or Roll No..."
                                        className="h-9 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => { setSelectedDept(''); setSelectedSec(''); setSelectedReg(''); setSelectedSem(''); setSkillFilter(''); setSearchQuery(''); setAiQuery(''); loadTalent(); }}
                                    className="text-xs h-8"
                                >
                                    Reset Filters
                                </Button>
                                <Button onClick={handleSearch} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 px-4">
                                    <Filter className="w-3.5 h-3.5 mr-1" /> Apply Filters
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Talent Cards Grid */}
                    {loading ? (
                        <div className="py-20 flex justify-center items-center">
                            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                        </div>
                    ) : students.length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-16 text-center text-xs text-[hsl(var(--muted-foreground))]">No students matched the chosen filters. Try resetting criteria or using AI Search.</CardContent></Card>
                    ) : (
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {students.map((s: any) => (
                                <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                                    <Card className="border border-gray-200 dark:border-gray-800 hover:shadow-md transition-all flex flex-col justify-between h-full group">
                                        <CardContent className="p-5 space-y-3.5">
                                            {/* Header */}
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <h3 className="font-bold text-base text-gray-900 dark:text-gray-100 group-hover:text-blue-600 transition-colors">
                                                        {s.name}
                                                    </h3>
                                                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                        <span className="font-mono font-bold text-gray-800 dark:text-gray-200">{s.rollNo}</span> • {s.department} • Sec {s.section}
                                                    </p>
                                                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                                                        Sem {s.semester} • Regulation {s.regulation}
                                                    </p>
                                                </div>

                                                {s.isShortlisted ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200">
                                                        <UserCheck className="w-3 h-3" /> Shortlisted
                                                    </span>
                                                ) : null}
                                            </div>

                                            {/* Skills Badges */}
                                            <div className="space-y-1.5">
                                                <span className="text-[10px] font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider block">
                                                    Technical Stack ({s.skills?.length || 0})
                                                </span>
                                                <div className="flex flex-wrap gap-1">
                                                    {(s.skills || []).slice(0, 5).map((sk: string, i: number) => (
                                                        <Badge key={i} variant="outline" className="text-[10px] bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900">
                                                            {sk}
                                                        </Badge>
                                                    ))}
                                                    {(s.skills?.length || 0) > 5 && (
                                                        <span className="text-[10px] text-gray-500 font-medium">+{s.skills.length - 5} more</span>
                                                    )}
                                                    {(s.skills?.length || 0) === 0 && (
                                                        <span className="text-[10px] text-gray-400 italic">No skills tagged</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Projects & Achievements Stats */}
                                            <div className="pt-2 border-t border-gray-100 dark:border-gray-800 grid grid-cols-3 gap-2 text-center text-xs">
                                                <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-900/60">
                                                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{s.projectsCount || 0}</span>
                                                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">Projects</span>
                                                </div>
                                                <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-900/60">
                                                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{s.certificationsCount || 0}</span>
                                                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">Certs</span>
                                                </div>
                                                <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-900/60">
                                                    <span className="font-bold text-gray-900 dark:text-gray-100 block">{s.achievementsCount || 0}</span>
                                                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">Honors</span>
                                                </div>
                                            </div>

                                            {/* Action Bar */}
                                            <div className="pt-2 flex items-center justify-between gap-2">
                                                <div className="flex gap-2">
                                                    {s.githubUrl && (
                                                        <a href={s.githubUrl} target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-black dark:text-gray-400">
                                                            <Github className="w-4 h-4" />
                                                        </a>
                                                    )}
                                                    {s.linkedinUrl && (
                                                        <a href={s.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700">
                                                            <Linkedin className="w-4 h-4" />
                                                        </a>
                                                    )}
                                                </div>

                                                <Button
                                                    size="sm"
                                                    onClick={() => setSelectedStudent(s)}
                                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 px-3 font-medium"
                                                >
                                                    <BookmarkPlus className="w-3.5 h-3.5 mr-1" /> Shortlist
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* SHORTLISTS VIEW */}
            {view === 'shortlists' && (
                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base flex items-center gap-2">
                                <BookmarkPlus className="w-4 h-4 text-blue-600" />
                                My Shortlisted Candidates ({shortlists.length})
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {shortlists.length === 0 ? (
                                <p className="text-center py-12 text-xs text-[hsl(var(--muted-foreground))]">
                                    No students shortlisted yet. Browse talent and click 'Shortlist' to track candidates for hackathons, research projects, and internship nominations.
                                </p>
                            ) : (
                                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {shortlists.map((sl: any) => (
                                        <div key={sl.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">{sl.student?.user?.name}</h3>
                                                    <Badge className="text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                                        {sl.purpose.replace('_', ' ')}
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                    <span className="font-mono font-bold text-gray-800 dark:text-gray-200">{sl.student?.rollNo}</span> • {sl.student?.department?.code} • {sl.student?.user?.email}
                                                </p>
                                                {sl.notes && <p className="text-xs text-gray-600 dark:text-gray-300 italic">"Notes: {sl.notes}"</p>}
                                            </div>

                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleRemoveShortlist(sl.id)}
                                                className="text-red-600 border-red-200 hover:bg-red-50 dark:hover:bg-red-950 text-xs h-8"
                                            >
                                                <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* MODAL: Shortlist Student */}
            <Dialog open={!!selectedStudent} onOpenChange={(open: boolean) => !open && setSelectedStudent(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base flex items-center gap-2">
                            <BookmarkPlus className="w-4 h-4 text-blue-600" />
                            Shortlist Candidate
                        </DialogTitle>
                    </DialogHeader>
                    {selectedStudent && (
                        <div className="space-y-4 text-xs">
                            <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl space-y-0.5">
                                <p className="font-bold text-sm text-gray-900 dark:text-gray-100">{selectedStudent.name}</p>
                                <p className="text-[hsl(var(--muted-foreground))]">{selectedStudent.rollNo} • {selectedStudent.department} • Sec {selectedStudent.section}</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-semibold block">Nomination Purpose</label>
                                <select
                                    value={shortlistPurpose}
                                    onChange={e => setShortlistPurpose(e.target.value)}
                                    className="w-full h-10 rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-xs"
                                >
                                    <option value="HACKATHON_TEAM">Smart India Hackathon / Technical Contest Team</option>
                                    <option value="RESEARCH_PROJECT">Faculty Research Project / Paper Co-author</option>
                                    <option value="INTERNSHIP_NOMINATION">Corporate Internship / Placement Referral</option>
                                    <option value="ACADEMIC_MENTORSHIP">Specialized Academic Mentorship</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-semibold block">Faculty Notes (optional)</label>
                                <textarea
                                    rows={3}
                                    value={shortlistNotes}
                                    onChange={e => setShortlistNotes(e.target.value)}
                                    placeholder="e.g. Excellent proficiency in React & backend APIs; recommended for SIH 2024 problem statement."
                                    className="w-full p-2.5 rounded-xl border border-[hsl(var(--input))] bg-transparent text-xs"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button variant="outline" size="sm" onClick={() => setSelectedStudent(null)} className="text-xs">
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleShortlistSubmit}
                                    disabled={shortlisting}
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                                >
                                    {shortlisting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                                    Confirm Nomination
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
