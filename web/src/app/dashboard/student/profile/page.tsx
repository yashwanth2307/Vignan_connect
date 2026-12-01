'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    User, Camera, Code2, Briefcase, Award, Sparkles, ExternalLink, Github, Linkedin, Globe,
    Plus, Trash2, Loader2, CheckCircle2, ShieldCheck, Download, FileText, ArrowRight, BookOpen, AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/api';
import { downloadResumePdf, ResumeData } from '@/lib/resume-generator';

export default function StudentProfessionalProfilePage() {
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'skills' | 'projects' | 'certs' | 'experience' | 'achievements' | 'ai_review'>('overview');

    // Modals
    const [projectModal, setProjectModal] = useState(false);
    const [certModal, setCertModal] = useState(false);
    const [expModal, setExpModal] = useState(false);
    const [achModal, setAchModal] = useState(false);

    // Form inputs
    const [newProject, setNewProject] = useState({ title: '', description: '', problemStatement: '', technologies: '', githubUrl: '', liveUrl: '', projectCategory: 'ACADEMIC', isTeamProject: false, teamRole: '' });
    const [newCert, setNewCert] = useState({ title: '', issuingOrg: '', issueDate: '', credentialId: '', credentialUrl: '' });
    const [newExp, setNewExp] = useState({ companyOrOrg: '', roleTitle: '', experienceType: 'INTERNSHIP', startDate: '', endDate: '', isCurrent: false, description: '' });
    const [newAch, setNewAch] = useState({ title: '', category: 'HACKATHON', eventName: '', positionOrRank: '', dateAchieved: '' });

    // Skills inputs
    const [newSkill, setNewSkill] = useState('');
    const [skillType, setSkillType] = useState<'primary' | 'secondary'>('primary');
    const [headline, setHeadline] = useState('');
    const [bio, setBio] = useState('');
    const [links, setLinks] = useState({ githubUrl: '', linkedinUrl: '', portfolioUrl: '' });
    const [savingSkills, setSavingSkills] = useState(false);
    const [savedNotice, setSavedNotice] = useState(false);

    // AI Review & Resume Export
    const [aiReview, setAiReview] = useState<any>(null);
    const [loadingAi, setLoadingAi] = useState(false);
    const [exportingResume, setExportingResume] = useState(false);

    const handleDownloadAtsResume = async () => {
        if (exportingResume) return;
        setExportingResume(true);
        try {
            const data = await api.post<ResumeData>('/ai-assistant/generate-resume', {
                targetRole: 'Software & Engineering Placement',
            });
            downloadResumePdf(data, 'CLASSIC_ATS');
        } catch (err: any) {
            alert(err.message || 'Failed to generate PDF resume');
        } finally {
            setExportingResume(false);
        }
    };

    const loadProfile = async () => {
        try {
            const data = await api.get<any>('/users/students/me');
            setProfile(data);
            if (data?.skillProfile) {
                setBio(data.skillProfile.bio || '');
                setHeadline(data.skillProfile.bio || '');
                setLinks({
                    githubUrl: data.skillProfile.githubUrl || '',
                    linkedinUrl: data.skillProfile.linkedinUrl || '',
                    portfolioUrl: data.skillProfile.portfolioUrl || '',
                });
            }
        } catch (e) {
            console.error('Failed to load profile:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    const handleSaveSkillsAndLinks = async () => {
        setSavingSkills(true);
        try {
            await api.patch('/users/students/skill-profile', {
                bio,
                githubUrl: links.githubUrl,
                linkedinUrl: links.linkedinUrl,
                portfolioUrl: links.portfolioUrl,
                primarySkills: profile?.skillProfile?.primarySkills || [],
                secondarySkills: profile?.skillProfile?.secondarySkills || [],
            });
            setSavedNotice(true);
            setTimeout(() => setSavedNotice(false), 2500);
            loadProfile();
        } catch (e: any) {
            alert(e.message);
        }
        setSavingSkills(false);
    };

    const addSkillTag = async () => {
        if (!newSkill.trim()) return;
        const currentPrimary = [...(profile?.skillProfile?.primarySkills || [])];
        const currentSecondary = [...(profile?.skillProfile?.secondarySkills || [])];

        if (skillType === 'primary') {
            if (!currentPrimary.includes(newSkill.trim())) currentPrimary.push(newSkill.trim());
        } else {
            if (!currentSecondary.includes(newSkill.trim())) currentSecondary.push(newSkill.trim());
        }

        try {
            await api.patch('/users/students/skill-profile', {
                primarySkills: currentPrimary,
                secondarySkills: currentSecondary,
            });
            setNewSkill('');
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const removeSkillTag = async (tag: string, type: 'primary' | 'secondary') => {
        let currentPrimary = [...(profile?.skillProfile?.primarySkills || [])];
        let currentSecondary = [...(profile?.skillProfile?.secondarySkills || [])];

        if (type === 'primary') {
            currentPrimary = currentPrimary.filter(s => s !== tag);
        } else {
            currentSecondary = currentSecondary.filter(s => s !== tag);
        }

        try {
            await api.patch('/users/students/skill-profile', {
                primarySkills: currentPrimary,
                secondarySkills: currentSecondary,
            });
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleAddProject = async () => {
        if (!newProject.title.trim()) return;
        try {
            await api.post('/users/students/projects', {
                ...newProject,
                technologies: newProject.technologies.split(',').map(s => s.trim()).filter(Boolean),
            });
            setProjectModal(false);
            setNewProject({ title: '', description: '', problemStatement: '', technologies: '', githubUrl: '', liveUrl: '', projectCategory: 'ACADEMIC', isTeamProject: false, teamRole: '' });
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleDeleteProject = async (id: string) => {
        if (!confirm('Remove this project from your portfolio?')) return;
        try {
            await api.delete(`/users/students/projects/${id}`);
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleAddCert = async () => {
        if (!newCert.title.trim()) return;
        try {
            await api.post('/users/students/certifications', newCert);
            setCertModal(false);
            setNewCert({ title: '', issuingOrg: '', issueDate: '', credentialId: '', credentialUrl: '' });
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleDeleteCert = async (id: string) => {
        if (!confirm('Remove certificate?')) return;
        try {
            await api.delete(`/users/students/certifications/${id}`);
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleAddExp = async () => {
        if (!newExp.companyOrOrg.trim() || !newExp.startDate) return;
        try {
            await api.post('/users/students/experiences', newExp);
            setExpModal(false);
            setNewExp({ companyOrOrg: '', roleTitle: '', experienceType: 'INTERNSHIP', startDate: '', endDate: '', isCurrent: false, description: '' });
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleDeleteExp = async (id: string) => {
        if (!confirm('Remove experience record?')) return;
        try {
            await api.delete(`/users/students/experiences/${id}`);
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleAddAch = async () => {
        if (!newAch.title.trim()) return;
        try {
            await api.post('/users/students/achievements', newAch);
            setAchModal(false);
            setNewAch({ title: '', category: 'HACKATHON', eventName: '', positionOrRank: '', dateAchieved: '' });
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const handleDeleteAch = async (id: string) => {
        if (!confirm('Remove achievement?')) return;
        try {
            await api.delete(`/users/students/achievements/${id}`);
            loadProfile();
        } catch (e: any) { alert(e.message); }
    };

    const triggerAiReview = async () => {
        setLoadingAi(true);
        setActiveTab('ai_review');
        try {
            const data = await api.post<any>('/ai-assistant/profile-review', {});
            setAiReview(data);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setLoadingAi(false);
        }
    };

    // Calculate completeness percentage
    const calculateCompleteness = () => {
        let p = 20; // Basic details
        if (profile?.skillProfile?.primarySkills?.length >= 3) p += 20;
        if (profile?.projects?.length >= 1) p += 20;
        if (profile?.certifications?.length >= 1) p += 15;
        if (profile?.experiences?.length >= 1) p += 15;
        if (profile?.skillProfile?.githubUrl || profile?.skillProfile?.linkedinUrl) p += 10;
        return Math.min(100, p);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    const completeness = calculateCompleteness();
    const primarySkills = profile?.skillProfile?.primarySkills || [];
    const secondarySkills = profile?.skillProfile?.secondarySkills || [];
    const projects = profile?.projects || [];
    const certs = profile?.certifications || [];
    const experiences = profile?.experiences || [];
    const achievements = profile?.achievements || [];

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-12">
            {/* Header / Hero Banner */}
            <Card className="border border-blue-100 dark:border-blue-900/40 overflow-hidden shadow-sm">
                <div className="h-32 bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 relative">
                    <div className="absolute top-4 right-4 flex flex-wrap gap-2 justify-end">
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={exportingResume}
                            className="bg-white/95 text-gray-900 hover:bg-white text-xs font-semibold shadow-sm"
                            onClick={handleDownloadAtsResume}
                        >
                            {exportingResume ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1 text-emerald-600" />}
                            {exportingResume ? 'Generating PDF...' : 'Download ATS Resume PDF'}
                        </Button>
                        <Link href="/dashboard/ai-assistant?tab=resume">
                            <Button
                                variant="secondary"
                                size="sm"
                                className="bg-indigo-600/95 text-white hover:bg-indigo-700 text-xs font-semibold shadow-sm"
                            >
                                <FileText className="w-3.5 h-3.5 mr-1" /> AI Resume Studio
                            </Button>
                        </Link>
                        <Button
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm"
                            onClick={triggerAiReview}
                        >
                            <Sparkles className="w-3.5 h-3.5 mr-1" /> AI Profile Review
                        </Button>
                    </div>
                </div>

                <CardContent className="px-6 pb-6 pt-0 relative">
                    <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 -mt-14 mb-4">
                        <div className="flex items-end gap-4">
                            <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-gray-900 bg-gray-100 dark:bg-gray-800 overflow-hidden shadow-md flex-shrink-0 flex items-center justify-center">
                                {profile?.photoUrl ? (
                                    <img src={profile.photoUrl} alt="Photo" className="w-full h-full object-cover" />
                                ) : (
                                    <User className="w-10 h-10 text-gray-400" />
                                )}
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                                    {profile?.user?.name}
                                    <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                        {profile?.department?.code} • Sem {profile?.currentSemester}
                                    </span>
                                </h1>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Roll No: <span className="font-mono font-bold text-gray-800 dark:text-gray-200">{profile?.rollNo}</span> | Section: <span className="font-semibold text-gray-800 dark:text-gray-200">{profile?.section?.name}</span> | Regulation: <span className="font-semibold text-gray-800 dark:text-gray-200">{profile?.regulation?.code || 'R22'}</span>
                                </p>
                            </div>
                        </div>

                        {/* Completeness Meter */}
                        <div className="w-full sm:w-56 p-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-800 text-xs space-y-1.5">
                            <div className="flex justify-between items-center">
                                <span className="font-medium text-gray-700 dark:text-gray-300">Portfolio Completeness</span>
                                <span className="font-bold text-blue-600 dark:text-blue-400">{completeness}%</span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                                <div className="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${completeness}%` }} />
                            </div>
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">
                                {completeness >= 80 ? '🌟 Highly competitive profile for placement shortlists!' : 'Add projects & skills to boost shortlisting.'}
                            </p>
                        </div>
                    </div>

                    {/* Headline / Bio summary */}
                    <div className="text-sm text-gray-700 dark:text-gray-300 mt-2">
                        {bio ? (
                            <p className="italic">"{bio}"</p>
                        ) : (
                            <p className="text-xs text-[hsl(var(--muted-foreground))] italic">No headline set yet. Click below to add your professional intro and target career roles.</p>
                        )}
                    </div>

                    {/* Quick Professional Links */}
                    <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                        {links.githubUrl && (
                            <a href={links.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-gray-200 dark:border-gray-800 text-xs hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                                <Github className="w-3.5 h-3.5" /> GitHub
                            </a>
                        )}
                        {links.linkedinUrl && (
                            <a href={links.linkedinUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-gray-200 dark:border-gray-800 text-xs hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                                <Linkedin className="w-3.5 h-3.5 text-blue-600" /> LinkedIn
                            </a>
                        )}
                        {links.portfolioUrl && (
                            <a href={links.portfolioUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-gray-200 dark:border-gray-800 text-xs hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                                <Globe className="w-3.5 h-3.5 text-emerald-600" /> Portfolio
                            </a>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-[hsl(var(--border))] pb-2">
                <Button variant={activeTab === 'overview' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('overview')} className="text-xs">
                    Overview & Bio
                </Button>
                <Button variant={activeTab === 'skills' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('skills')} className="text-xs">
                    Technical Skills ({primarySkills.length + secondarySkills.length})
                </Button>
                <Button variant={activeTab === 'projects' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('projects')} className="text-xs">
                    Projects ({projects.length})
                </Button>
                <Button variant={activeTab === 'certs' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('certs')} className="text-xs">
                    Certifications ({certs.length})
                </Button>
                <Button variant={activeTab === 'experience' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('experience')} className="text-xs">
                    Experience ({experiences.length})
                </Button>
                <Button variant={activeTab === 'achievements' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('achievements')} className="text-xs">
                    Achievements ({achievements.length})
                </Button>
                <Button variant={activeTab === 'ai_review' ? 'default' : 'ghost'} size="sm" onClick={triggerAiReview} className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 mr-1" /> AI Review
                </Button>
            </div>

            {/* TAB: Overview & Bio */}
            {activeTab === 'overview' && (
                <div className="grid md:grid-cols-3 gap-6">
                    <div className="md:col-span-2 space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Professional Headline & Introduction</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold">Short Bio / Career Objective</label>
                                    <textarea
                                        rows={3}
                                        value={bio}
                                        onChange={e => setBio(e.target.value)}
                                        placeholder="e.g. Aspiring Full-Stack Software Engineer with expertise in React, Next.js, and Node.js. Passionate about cloud architectures and scalable backend services."
                                        className="w-full rounded-xl border border-[hsl(var(--input))] bg-transparent p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>

                                <div className="grid sm:grid-cols-3 gap-3">
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold">GitHub Profile URL</label>
                                        <Input
                                            value={links.githubUrl}
                                            onChange={e => setLinks({ ...links, githubUrl: e.target.value })}
                                            placeholder="https://github.com/..."
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold">LinkedIn Profile URL</label>
                                        <Input
                                            value={links.linkedinUrl}
                                            onChange={e => setLinks({ ...links, linkedinUrl: e.target.value })}
                                            placeholder="https://linkedin.com/in/..."
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold">Portfolio Website</label>
                                        <Input
                                            value={links.portfolioUrl}
                                            onChange={e => setLinks({ ...links, portfolioUrl: e.target.value })}
                                            placeholder="https://myportfolio.dev"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-2">
                                    <Button onClick={handleSaveSkillsAndLinks} disabled={savingSkills} size="sm">
                                        {savingSkills ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null} Save Details
                                    </Button>
                                    {savedNotice && (
                                        <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                                            <CheckCircle2 className="w-4 h-4" /> Updated successfully!
                                        </span>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Recent Projects Preview */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Code2 className="w-4 h-4 text-blue-600" /> Key Portfolio Projects
                                </CardTitle>
                                <Button variant="outline" size="sm" onClick={() => setActiveTab('projects')} className="text-xs">
                                    View All ({projects.length})
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {projects.length === 0 ? (
                                    <p className="text-xs text-[hsl(var(--muted-foreground))] py-4 text-center">No projects added yet. Showcase your academic and hackathon builds!</p>
                                ) : (
                                    <div className="space-y-3">
                                        {projects.slice(0, 3).map((p: any) => (
                                            <div key={p.id} className="p-3 border border-gray-100 dark:border-gray-800 rounded-xl space-y-1.5 hover:bg-gray-50/50 dark:hover:bg-gray-900/50">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-semibold text-sm">{p.title}</span>
                                                    <Badge variant="outline" className="text-[10px] uppercase">{p.projectCategory}</Badge>
                                                </div>
                                                <p className="text-xs text-[hsl(var(--muted-foreground))] line-clamp-2">{p.description}</p>
                                                <div className="flex flex-wrap gap-1 pt-1">
                                                    {p.technologies?.map((t: string, i: number) => (
                                                        <span key={i} className="px-2 py-0.5 rounded-md text-[10px] bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium">{t}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Academic & Placement Quick Info */}
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Verified Academic Standing</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-xs">
                                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                                    <span className="text-[hsl(var(--muted-foreground))]">Department:</span>
                                    <span className="font-bold">{profile?.department?.name}</span>
                                </div>
                                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                                    <span className="text-[hsl(var(--muted-foreground))]">Regulation:</span>
                                    <span className="font-bold">{profile?.regulation?.code || 'R22'} (Autonomous)</span>
                                </div>
                                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                                    <span className="text-[hsl(var(--muted-foreground))]">Academic Batch:</span>
                                    <span className="font-bold">{profile?.batchStartYear} - {profile?.batchEndYear}</span>
                                </div>
                                <div className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-800">
                                    <span className="text-[hsl(var(--muted-foreground))]">Admission Type:</span>
                                    <span className="font-bold">{profile?.admissionType || 'REGULAR'}</span>
                                </div>
                                <div className="flex justify-between py-1.5">
                                    <span className="text-[hsl(var(--muted-foreground))]">Code Arena Rating:</span>
                                    <span className="font-bold text-blue-600">{profile?.skillProfile?.codingRating || '1200'} Elo</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Top Skills Preview */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle className="text-base">Core Technical Stack</CardTitle>
                                <Button variant="ghost" size="sm" onClick={() => setActiveTab('skills')} className="text-xs">Manage</Button>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-1.5">
                                    {primarySkills.map((s: string, i: number) => (
                                        <Badge key={i} className="bg-blue-600 text-white text-xs">{s}</Badge>
                                    ))}
                                    {secondarySkills.map((s: string, i: number) => (
                                        <Badge key={i} variant="outline" className="text-xs">{s}</Badge>
                                    ))}
                                    {primarySkills.length === 0 && secondarySkills.length === 0 && (
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">No technical skills added yet.</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}

            {/* TAB: Technical Skills Taxonomy */}
            {activeTab === 'skills' && (
                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Technical Skills Taxonomy</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Add Skill Form */}
                            <div className="flex flex-col sm:flex-row gap-3 p-4 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-800">
                                <Input
                                    value={newSkill}
                                    onChange={e => setNewSkill(e.target.value)}
                                    placeholder="Enter skill (e.g. React, Python, PostgreSQL, AWS, Docker)"
                                    className="flex-1"
                                    onKeyDown={e => { if (e.key === 'Enter') addSkillTag(); }}
                                />
                                <select
                                    value={skillType}
                                    onChange={(e: any) => setSkillType(e.target.value)}
                                    className="h-10 px-3 rounded-xl border border-[hsl(var(--input))] bg-transparent text-xs"
                                >
                                    <option value="primary">Primary Expertise</option>
                                    <option value="secondary">Secondary / Emerging</option>
                                </select>
                                <Button onClick={addSkillTag} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                                    <Plus className="w-4 h-4 mr-1" /> Add Skill
                                </Button>
                            </div>

                            {/* Primary Skills */}
                            <div className="space-y-2">
                                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                                    <span>Primary Technical Proficiencies</span>
                                    <span className="text-xs text-[hsl(var(--muted-foreground))]">({primarySkills.length})</span>
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {primarySkills.map((s: string) => (
                                        <span key={s} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                                            {s}
                                            <button onClick={() => removeSkillTag(s, 'primary')} className="text-blue-500 hover:text-red-500">
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                    {primarySkills.length === 0 && <p className="text-xs text-[hsl(var(--muted-foreground))]">No primary skills listed.</p>}
                                </div>
                            </div>

                            {/* Secondary Skills */}
                            <div className="space-y-2 pt-4 border-t border-gray-100 dark:border-gray-800">
                                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                                    <span>Secondary & Familiar Tools / DevOps</span>
                                    <span className="text-xs text-[hsl(var(--muted-foreground))]">({secondarySkills.length})</span>
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {secondarySkills.map((s: string) => (
                                        <span key={s} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700">
                                            {s}
                                            <button onClick={() => removeSkillTag(s, 'secondary')} className="text-gray-400 hover:text-red-500">
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                    {secondarySkills.length === 0 && <p className="text-xs text-[hsl(var(--muted-foreground))]">No secondary skills listed.</p>}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* TAB: Projects */}
            {activeTab === 'projects' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold">Documented Technical Projects ({projects.length})</h2>
                        <Button onClick={() => setProjectModal(true)} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-1" /> Add Project
                        </Button>
                    </div>

                    {projects.length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-12 text-center text-xs text-[hsl(var(--muted-foreground))]">No projects added. Click 'Add Project' to showcase your software builds.</CardContent></Card>
                    ) : (
                        <div className="grid md:grid-cols-2 gap-4">
                            {projects.map((p: any) => (
                                <Card key={p.id} className="border border-gray-200 dark:border-gray-800 hover:shadow-md transition-all">
                                    <CardContent className="p-5 space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h3 className="font-bold text-base text-gray-900 dark:text-gray-100">{p.title}</h3>
                                                <span className="text-[10px] uppercase font-semibold text-blue-600 dark:text-blue-400">
                                                    {p.projectCategory} {p.isTeamProject ? `• Team (${p.teamRole || 'Contributor'})` : '• Individual'}
                                                </span>
                                            </div>
                                            <Button variant="ghost" size="sm" onClick={() => handleDeleteProject(p.id)} className="h-7 w-7 p-0 text-red-500 hover:bg-red-50 dark:hover:bg-red-950">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>

                                        <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">{p.description}</p>
                                        {p.problemStatement && (
                                            <p className="text-[11px] text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 p-2 rounded-lg italic">
                                                "Problem: {p.problemStatement}"
                                            </p>
                                        )}

                                        <div className="flex flex-wrap gap-1">
                                            {p.technologies?.map((t: string, i: number) => (
                                                <Badge key={i} variant="outline" className="text-[10px]">{t}</Badge>
                                            ))}
                                        </div>

                                        <div className="flex gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                                            {p.githubUrl && (
                                                <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-gray-700 hover:text-black dark:text-gray-300 font-medium">
                                                    <Github className="w-3.5 h-3.5" /> Code Repo
                                                </a>
                                            )}
                                            {p.liveUrl && (
                                                <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline font-medium">
                                                    <ExternalLink className="w-3.5 h-3.5" /> Live Demo
                                                </a>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: Certifications */}
            {activeTab === 'certs' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold">Verified Certifications ({certs.length})</h2>
                        <Button onClick={() => setCertModal(true)} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-1" /> Add Certificate
                        </Button>
                    </div>

                    {certs.length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-12 text-center text-xs text-[hsl(var(--muted-foreground))]">No certificates added yet.</CardContent></Card>
                    ) : (
                        <div className="grid sm:grid-cols-2 gap-4">
                            {certs.map((c: any) => (
                                <Card key={c.id}>
                                    <CardContent className="p-4 flex items-start justify-between">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <Award className="w-4 h-4 text-emerald-600" />
                                                <h3 className="font-bold text-sm">{c.title}</h3>
                                            </div>
                                            <p className="text-xs text-[hsl(var(--muted-foreground))]">Issued by: <span className="font-semibold">{c.issuingOrg}</span></p>
                                            {c.credentialId && <p className="text-[11px] font-mono text-gray-500">ID: {c.credentialId}</p>}
                                            {c.credentialUrl && (
                                                <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline pt-1">
                                                    <ExternalLink className="w-3 h-3" /> View Credential
                                                </a>
                                            )}
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={() => handleDeleteCert(c.id)} className="text-red-500 h-7 w-7 p-0">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: Experience & Internships */}
            {activeTab === 'experience' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold">Experience & Internships ({experiences.length})</h2>
                        <Button onClick={() => setExpModal(true)} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-1" /> Add Experience
                        </Button>
                    </div>

                    {experiences.length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-12 text-center text-xs text-[hsl(var(--muted-foreground))]">No internships or experiences logged yet.</CardContent></Card>
                    ) : (
                        <div className="space-y-4">
                            {experiences.map((exp: any) => (
                                <Card key={exp.id}>
                                    <CardContent className="p-5 flex items-start justify-between">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center gap-2">
                                                <Briefcase className="w-4 h-4 text-indigo-600" />
                                                <h3 className="font-bold text-base">{exp.roleTitle}</h3>
                                                <Badge variant="outline" className="text-[10px]">{exp.experienceType}</Badge>
                                            </div>
                                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{exp.companyOrOrg}</p>
                                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                {new Date(exp.startDate).toLocaleDateString()} — {exp.isCurrent ? 'Present' : exp.endDate ? new Date(exp.endDate).toLocaleDateString() : 'Completed'}
                                            </p>
                                            {exp.description && <p className="text-xs text-gray-700 dark:text-gray-300 pt-1">{exp.description}</p>}
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={() => handleDeleteExp(exp.id)} className="text-red-500 h-7 w-7 p-0">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: Achievements & Hackathons */}
            {activeTab === 'achievements' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold">Hackathons & Honors ({achievements.length})</h2>
                        <Button onClick={() => setAchModal(true)} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                            <Plus className="w-4 h-4 mr-1" /> Add Achievement
                        </Button>
                    </div>

                    {achievements.length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-12 text-center text-xs text-[hsl(var(--muted-foreground))]">No hackathons or achievements added yet.</CardContent></Card>
                    ) : (
                        <div className="grid sm:grid-cols-2 gap-4">
                            {achievements.map((ach: any) => (
                                <Card key={ach.id}>
                                    <CardContent className="p-4 flex items-start justify-between">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <Sparkles className="w-4 h-4 text-purple-600" />
                                                <h3 className="font-bold text-sm">{ach.title}</h3>
                                                <Badge className="text-[10px]">{ach.category}</Badge>
                                            </div>
                                            {ach.eventName && <p className="text-xs text-[hsl(var(--muted-foreground))]">Event: <span className="font-semibold">{ach.eventName}</span></p>}
                                            {ach.positionOrRank && <p className="text-xs font-semibold text-emerald-600">Rank: {ach.positionOrRank}</p>}
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={() => handleDeleteAch(ach.id)} className="text-red-500 h-7 w-7 p-0">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: AI Profile Review & Feedback */}
            {activeTab === 'ai_review' && (
                <div className="space-y-6">
                    <Card className="border-2 border-blue-200 dark:border-blue-900 bg-gradient-to-b from-blue-50/40 to-transparent dark:from-blue-950/20">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg text-blue-900 dark:text-blue-300">
                                <Sparkles className="w-5 h-5 text-blue-600" />
                                AI Placement Readiness & Skill-Gap Analysis
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {loadingAi ? (
                                <div className="py-12 text-center space-y-3">
                                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
                                    <p className="text-sm font-medium">Analyzing your skills, projects, and active Vignan placement criteria...</p>
                                </div>
                            ) : aiReview ? (
                                <div className="space-y-6">
                                    {/* Score Card */}
                                    <div className="p-4 bg-white dark:bg-gray-900 rounded-xl border border-blue-100 dark:border-blue-900 flex items-center justify-between">
                                        <div>
                                            <span className="text-xs text-[hsl(var(--muted-foreground))] uppercase font-bold tracking-wider">Placement Readiness Rating</span>
                                            <h3 className="text-3xl font-extrabold text-blue-600 dark:text-blue-400">{aiReview.readinessScore}%</h3>
                                        </div>
                                        <Badge className="bg-emerald-600 text-white text-xs">Evaluated Against Live Drives</Badge>
                                    </div>

                                    {/* Strengths & Gaps */}
                                    <div className="grid md:grid-cols-2 gap-4">
                                        <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-2">
                                            <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Key Profile Strengths
                                            </h4>
                                            <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-1.5 pl-4 list-disc">
                                                {aiReview.strengths?.map((s: string, i: number) => <li key={i}>{s}</li>)}
                                            </ul>
                                        </div>

                                        <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-2">
                                            <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                                                <AlertCircle className="w-4 h-4 text-amber-600" /> Identified Skill Gaps
                                            </h4>
                                            <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-1.5 pl-4 list-disc">
                                                {aiReview.skillGaps?.map((g: string, i: number) => <li key={i}>{g}</li>)}
                                            </ul>
                                        </div>
                                    </div>

                                    {/* Recommended Certifications */}
                                    <div className="space-y-2">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                                            Recommended Learning Paths to Bridge Gaps
                                        </h4>
                                        <div className="grid sm:grid-cols-2 gap-2">
                                            {aiReview.recommendedCertifications?.map((c: string, i: number) => (
                                                <div key={i} className="p-3 border border-gray-200 dark:border-gray-800 rounded-lg text-xs font-medium flex items-center gap-2 bg-white dark:bg-gray-900">
                                                    <BookOpen className="w-4 h-4 text-blue-600 flex-shrink-0" /> {c}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Matching Opportunities */}
                                    {aiReview.eligibleOpportunities?.length > 0 && (
                                        <div className="space-y-2">
                                            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                                                Top Matching Placement Drives in Campus
                                            </h4>
                                            <div className="grid sm:grid-cols-2 gap-3">
                                                {aiReview.eligibleOpportunities.map((opp: any, i: number) => (
                                                    <div key={i} className="p-3 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 flex justify-between items-center text-xs">
                                                        <div>
                                                            <p className="font-bold text-gray-900 dark:text-gray-100">{opp.company}</p>
                                                            <p className="text-[11px] text-[hsl(var(--muted-foreground))]">{opp.role} • {opp.packageLPA} LPA</p>
                                                        </div>
                                                        <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-none font-bold">
                                                            {opp.matchPercentage}% Match
                                                        </Badge>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : null}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* MODAL: Add Project */}
            <Dialog open={projectModal} onOpenChange={setProjectModal}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Portfolio Project</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 text-xs">
                        <div>
                            <label className="font-semibold block mb-1">Project Title</label>
                            <Input value={newProject.title} onChange={e => setNewProject({ ...newProject, title: e.target.value })} placeholder="e.g. Distributed Task Orchestrator" />
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Description</label>
                            <textarea rows={2} className="w-full p-2 border rounded-md bg-transparent" value={newProject.description} onChange={e => setNewProject({ ...newProject, description: e.target.value })} placeholder="Summary of architecture & features..." />
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Technologies (comma-separated)</label>
                            <Input value={newProject.technologies} onChange={e => setNewProject({ ...newProject, technologies: e.target.value })} placeholder="React, Node.js, Redis, Docker" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="font-semibold block mb-1">GitHub Repo URL</label>
                                <Input value={newProject.githubUrl} onChange={e => setNewProject({ ...newProject, githubUrl: e.target.value })} placeholder="https://github.com/..." />
                            </div>
                            <div>
                                <label className="font-semibold block mb-1">Live URL (optional)</label>
                                <Input value={newProject.liveUrl} onChange={e => setNewProject({ ...newProject, liveUrl: e.target.value })} placeholder="https://..." />
                            </div>
                        </div>
                        <Button onClick={handleAddProject} className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-2">Save Project</Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* MODAL: Add Certificate */}
            <Dialog open={certModal} onOpenChange={setCertModal}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Certificate</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 text-xs">
                        <div>
                            <label className="font-semibold block mb-1">Certificate Name</label>
                            <Input value={newCert.title} onChange={e => setNewCert({ ...newCert, title: e.target.value })} placeholder="e.g. AWS Certified Cloud Practitioner" />
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Issuing Organization</label>
                            <Input value={newCert.issuingOrg} onChange={e => setNewCert({ ...newCert, issuingOrg: e.target.value })} placeholder="Amazon Web Services" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="font-semibold block mb-1">Issue Date</label>
                                <Input type="date" value={newCert.issueDate} onChange={e => setNewCert({ ...newCert, issueDate: e.target.value })} />
                            </div>
                            <div>
                                <label className="font-semibold block mb-1">Credential ID (optional)</label>
                                <Input value={newCert.credentialId} onChange={e => setNewCert({ ...newCert, credentialId: e.target.value })} placeholder="AWS-001294" />
                            </div>
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Verification / Certificate URL</label>
                            <Input value={newCert.credentialUrl} onChange={e => setNewCert({ ...newCert, credentialUrl: e.target.value })} placeholder="https://..." />
                        </div>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 p-2 rounded-md">
                            Posted certificates are automatically formatted into your AI Auto-Resume and used to tailor learning recommendations.
                        </p>
                        <Button onClick={handleAddCert} className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-2">Save Certificate</Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* MODAL: Add Experience */}
            <Dialog open={expModal} onOpenChange={setExpModal}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Experience / Internship</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 text-xs">
                        <div>
                            <label className="font-semibold block mb-1">Company / Organization</label>
                            <Input value={newExp.companyOrOrg} onChange={e => setNewExp({ ...newExp, companyOrOrg: e.target.value })} placeholder="e.g. TCS / Cognizant / Startup" />
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Role Title</label>
                            <Input value={newExp.roleTitle} onChange={e => setNewExp({ ...newExp, roleTitle: e.target.value })} placeholder="Software Engineering Intern" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="font-semibold block mb-1">Start Date</label>
                                <Input type="date" value={newExp.startDate} onChange={e => setNewExp({ ...newExp, startDate: e.target.value })} />
                            </div>
                            <div>
                                <label className="font-semibold block mb-1">End Date</label>
                                <Input type="date" value={newExp.endDate} onChange={e => setNewExp({ ...newExp, endDate: e.target.value })} />
                            </div>
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Responsibilities / Learnings</label>
                            <textarea rows={2} className="w-full p-2 border rounded-md bg-transparent" value={newExp.description} onChange={e => setNewExp({ ...newExp, description: e.target.value })} placeholder="Key deliverables..." />
                        </div>
                        <Button onClick={handleAddExp} className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-2">Save Experience</Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* MODAL: Add Achievement */}
            <Dialog open={achModal} onOpenChange={setAchModal}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Hackathon / Achievement</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 text-xs">
                        <div>
                            <label className="font-semibold block mb-1">Title</label>
                            <Input value={newAch.title} onChange={e => setNewAch({ ...newAch, title: e.target.value })} placeholder="e.g. Smart India Hackathon 2024 Finalist" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="font-semibold block mb-1">Category</label>
                                <select value={newAch.category} onChange={e => setNewAch({ ...newAch, category: e.target.value })} className="w-full h-9 border rounded-md bg-transparent px-2">
                                    <option value="HACKATHON">Hackathon</option>
                                    <option value="COMPETITION">Competition</option>
                                    <option value="AWARD">Award / Honor</option>
                                    <option value="PUBLICATION">Research Publication</option>
                                </select>
                            </div>
                            <div>
                                <label className="font-semibold block mb-1">Position / Rank (optional)</label>
                                <Input value={newAch.positionOrRank} onChange={e => setNewAch({ ...newAch, positionOrRank: e.target.value })} placeholder="1st Place / Finalist" />
                            </div>
                        </div>
                        <div>
                            <label className="font-semibold block mb-1">Event / Organizing Body</label>
                            <Input value={newAch.eventName} onChange={e => setNewAch({ ...newAch, eventName: e.target.value })} placeholder="Ministry of Education / IEEE" />
                        </div>
                        <Button onClick={handleAddAch} className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-2">Save Achievement</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
