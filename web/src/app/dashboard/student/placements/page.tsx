'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    Briefcase, MapPin, DollarSign, Loader2, CheckCircle2, AlertCircle, Clock,
    FileText, ExternalLink, Calendar, ShieldCheck, Check, X, Building
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/api';

export default function StudentPlacementsPage() {
    const [drives, setDrives] = useState<any[]>([]);
    const [myApplications, setMyApplications] = useState<any[]>([]);
    const [eligibilityMap, setEligibilityMap] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'drives' | 'applications'>('drives');

    // Apply Modal
    const [selectedDrive, setSelectedDrive] = useState<any>(null);
    const [resumeUrl, setResumeUrl] = useState('');
    const [applying, setApplying] = useState(false);
    const [applySuccess, setApplySuccess] = useState<string | null>(null);

    const loadData = async () => {
        setLoading(true);
        try {
            const [dRes, aRes] = await Promise.all([
                api.get<any[]>('/placements/drives'),
                api.get<any[]>('/placements/my-applications'),
            ]);
            setDrives(dRes || []);
            setMyApplications(aRes || []);

            // Check eligibility for each active drive
            const eMap: Record<string, any> = {};
            await Promise.all(
                (dRes || []).filter((d: any) => d.isActive).map(async (d: any) => {
                    try {
                        const el = await api.get<any>(`/placements/drives/${d.id}/eligibility`);
                        eMap[d.id] = el;
                    } catch {}
                })
            );
            setEligibilityMap(eMap);
        } catch (e: any) {
            console.error('Error loading drives:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleApply = async () => {
        if (!selectedDrive || !resumeUrl.trim()) return;
        setApplying(true);
        try {
            await api.post(`/placements/drives/${selectedDrive.id}/apply`, { resume: resumeUrl });
            setApplySuccess(`Applied successfully to ${selectedDrive.companyName}!`);
            setTimeout(() => setApplySuccess(null), 3500);
            setSelectedDrive(null);
            setResumeUrl('');
            loadData();
        } catch (e: any) {
            alert(e.response?.data?.message || e.message);
        } finally {
            setApplying(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'SELECTED':
                return <Badge className="bg-emerald-600 text-white font-bold">Selected</Badge>;
            case 'SHORTLISTED':
                return <Badge className="bg-blue-600 text-white font-bold">Shortlisted for Interview</Badge>;
            case 'REJECTED':
                return <Badge className="bg-red-600 text-white font-bold">Not Selected</Badge>;
            default:
                return <Badge className="bg-amber-600 text-white font-bold">Under Review</Badge>;
        }
    };

    if (loading) {
        return (
            <div className="py-24 flex justify-center items-center">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-12">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <Briefcase className="w-6 h-6 text-blue-600" /> Campus Placement Drives
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Browse active recruitment drives with real-time academic eligibility evaluation, branch criteria, and application tracking.
                    </p>
                </div>

                <div className="flex gap-2">
                    <Button
                        variant={tab === 'drives' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setTab('drives')}
                        className="text-xs"
                    >
                        Active Drives ({drives.filter(d => d.isActive).length})
                    </Button>
                    <Button
                        variant={tab === 'applications' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setTab('applications')}
                        className="text-xs"
                    >
                        My Applications ({myApplications.length})
                    </Button>
                </div>
            </div>

            {applySuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {applySuccess}
                </div>
            )}

            {/* TAB 1: ACTIVE DRIVES */}
            {tab === 'drives' && (
                <div className="space-y-4">
                    {drives.filter(d => d.isActive).length === 0 ? (
                        <Card className="border-dashed"><CardContent className="py-16 text-center text-xs text-[hsl(var(--muted-foreground))]">No active recruitment drives at the moment.</CardContent></Card>
                    ) : (
                        <div className="grid md:grid-cols-2 gap-5">
                            {drives.filter(d => d.isActive).map((drive) => {
                                const el = eligibilityMap[drive.id];
                                const hasApplied = myApplications.some(a => a.driveId === drive.id);
                                const myApp = myApplications.find(a => a.driveId === drive.id);

                                return (
                                    <Card key={drive.id} className="border border-gray-200 dark:border-gray-800 hover:shadow-md transition-all flex flex-col justify-between">
                                        <CardContent className="p-5 space-y-4">
                                            {/* Top info */}
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                                                        {drive.packageLPA} LPA CTC
                                                    </span>
                                                    <h3 className="font-bold text-lg text-gray-900 dark:text-gray-100">{drive.companyName}</h3>
                                                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">{drive.role}</p>
                                                </div>

                                                {hasApplied ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                                        <CheckCircle2 className="w-3 h-3" /> Applied ({myApp?.status})
                                                    </span>
                                                ) : el?.isEligible ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                                        <Check className="w-3 h-3" /> Eligible to Apply
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">
                                                        <X className="w-3 h-3" /> Not Eligible
                                                    </span>
                                                )}
                                            </div>

                                            {/* Description */}
                                            {drive.description && (
                                                <p className="text-xs text-gray-700 dark:text-gray-300 line-clamp-2 leading-relaxed">
                                                    {drive.description}
                                                </p>
                                            )}

                                            {/* Criteria Breakdown Grid */}
                                            <div className="p-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-800 text-[11px] space-y-2">
                                                <div className="grid grid-cols-2 gap-2 text-gray-600 dark:text-gray-400">
                                                    <div>
                                                        <span className="block text-[10px] font-semibold text-gray-500 uppercase">Branches</span>
                                                        <span className="font-bold text-gray-900 dark:text-gray-100">{drive.eligibleBranches}</span>
                                                    </div>
                                                    <div>
                                                        <span className="block text-[10px] font-semibold text-gray-500 uppercase">Min CGPA</span>
                                                        <span className="font-bold text-gray-900 dark:text-gray-100">{drive.minCGPA ? `${drive.minCGPA} CGPA` : 'No Cutoff'}</span>
                                                    </div>
                                                    <div>
                                                        <span className="block text-[10px] font-semibold text-gray-500 uppercase">Backlog Limit</span>
                                                        <span className="font-bold text-gray-900 dark:text-gray-100">Max {drive.maxBacklogs ?? 0}</span>
                                                    </div>
                                                    <div>
                                                        <span className="block text-[10px] font-semibold text-gray-500 uppercase">Deadline</span>
                                                        <span className="font-bold text-gray-900 dark:text-gray-100">{new Date(drive.deadline).toLocaleDateString()}</span>
                                                    </div>
                                                </div>

                                                {/* Reason indicator */}
                                                {!hasApplied && el && (
                                                    <div className={`pt-2 border-t border-gray-200 dark:border-gray-800 text-[11px] flex items-start gap-1.5 ${el.isEligible ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400 font-medium'}`}>
                                                        {el.isEligible ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />}
                                                        <span>{el.summaryReason}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Action Button */}
                                            <div className="pt-1 flex items-center justify-between">
                                                <span className="text-[11px] text-[hsl(var(--muted-foreground))] flex items-center gap-1">
                                                    <Calendar className="w-3 h-3" /> Drive: {new Date(drive.driveDate).toLocaleDateString()}
                                                </span>

                                                {hasApplied ? (
                                                    <Button size="sm" variant="outline" disabled className="text-xs h-8">
                                                        Already Submitted
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        onClick={() => setSelectedDrive(drive)}
                                                        disabled={!el?.canApply}
                                                        className={`text-xs h-8 px-4 font-semibold ${el?.canApply ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'opacity-50 cursor-not-allowed'}`}
                                                    >
                                                        {el?.canApply ? 'Apply Now' : 'Ineligible'}
                                                    </Button>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: MY APPLICATIONS */}
            {tab === 'applications' && (
                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">My Placement Applications & Interview Status</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {myApplications.length === 0 ? (
                                <p className="text-center py-12 text-xs text-[hsl(var(--muted-foreground))]">
                                    You have not applied to any recruitment drives yet.
                                </p>
                            ) : (
                                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {myApplications.map((app) => (
                                        <div key={app.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-base text-gray-900 dark:text-gray-100">{app.drive?.companyName}</h3>
                                                    {getStatusBadge(app.status)}
                                                </div>
                                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                    Role: <span className="font-semibold text-gray-800 dark:text-gray-200">{app.drive?.role}</span> • Package: <span className="font-semibold text-emerald-600">{app.drive?.packageLPA} LPA</span>
                                                </p>
                                                <p className="text-[11px] text-gray-500">
                                                    Applied on {new Date(app.createdAt).toLocaleDateString()} • Drive Date: {new Date(app.drive?.driveDate).toLocaleDateString()}
                                                </p>
                                            </div>

                                            {app.resume && (
                                                <a href={app.resume} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-800 text-xs font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                                                    <FileText className="w-3.5 h-3.5 text-blue-600" /> Submitted Resume
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* MODAL: Apply to Drive */}
            <Dialog open={!!selectedDrive} onOpenChange={(open: boolean) => !open && setSelectedDrive(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-blue-600" />
                            Submit Placement Application
                        </DialogTitle>
                    </DialogHeader>
                    {selectedDrive && (
                        <div className="space-y-4 text-xs">
                            <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 rounded-xl space-y-1 border border-blue-100 dark:border-blue-900">
                                <p className="font-bold text-sm text-blue-900 dark:text-blue-200">{selectedDrive.companyName}</p>
                                <p className="text-blue-700 dark:text-blue-300">{selectedDrive.role} • {selectedDrive.packageLPA} LPA</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-semibold block">Resume Link (Google Drive / GitHub / Hosted PDF URL)</label>
                                <Input
                                    value={resumeUrl}
                                    onChange={e => setResumeUrl(e.target.value)}
                                    placeholder="https://drive.google.com/... or https://myportfolio.dev/resume.pdf"
                                    className="text-xs"
                                />
                                <p className="text-[10px] text-[hsl(var(--muted-foreground))]">
                                    Ensure the link is publicly accessible to the corporate recruitment team.
                                </p>
                            </div>

                            <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl text-[11px] text-gray-600 dark:text-gray-400 flex items-start gap-2">
                                <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span>By applying, you confirm that all academic credentials, CGPA, and project claims are verified and compliant with Vignan placement cell regulations.</span>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button variant="outline" size="sm" onClick={() => setSelectedDrive(null)} className="text-xs">
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleApply}
                                    disabled={applying || !resumeUrl.trim()}
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                                >
                                    {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                                    Confirm Application
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
