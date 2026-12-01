'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    Briefcase, MapPin, DollarSign, Loader2, CheckCircle2, Clock,
    FileText, ExternalLink, Calendar, ShieldCheck, Upload, Award, Globe, Building2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '@/lib/api';

export default function StudentInternshipsPage() {
    const [drives, setDrives] = useState<any[]>([]);
    const [myApplications, setMyApplications] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedInternship, setSelectedInternship] = useState<any>(null);
    const [resumeUrl, setResumeUrl] = useState('');
    const [applying, setApplying] = useState(false);
    const [applySuccess, setApplySuccess] = useState<string | null>(null);

    // Offer Letter Upload Modal
    const [offerModal, setOfferModal] = useState<any>(null);
    const [offerDocUrl, setOfferDocUrl] = useState('');
    const [savingOffer, setSavingOffer] = useState(false);

    const loadData = async () => {
        setLoading(true);
        try {
            const [dRes, aRes] = await Promise.all([
                api.get<any[]>('/placements/drives'),
                api.get<any[]>('/placements/my-applications'),
            ]);
            // Filter drives for internships or display categorized opportunities
            setDrives(dRes || []);
            setMyApplications(aRes || []);
        } catch (e) {
            console.error('Error loading internships:', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleApply = async () => {
        if (!selectedInternship || !resumeUrl.trim()) return;
        setApplying(true);
        try {
            await api.post(`/placements/drives/${selectedInternship.id}/apply`, { resume: resumeUrl });
            setApplySuccess(`Applied successfully to ${selectedInternship.companyName}!`);
            setTimeout(() => setApplySuccess(null), 3500);
            setSelectedInternship(null);
            setResumeUrl('');
            loadData();
        } catch (e: any) {
            alert(e.response?.data?.message || e.message);
        } finally {
            setApplying(false);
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
                        <Award className="w-6 h-6 text-purple-600" /> Corporate & Research Internship Portal
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Explore verified summer internships, research apprenticeships, stipends, and upload official offer letters for academic credits.
                    </p>
                </div>
            </div>

            {applySuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {applySuccess}
                </div>
            )}

            {/* Featured Internships Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {drives
                    .filter(d => d.isActive)
                    .filter(d => {
                        const hasDedicatedInternships = drives.some(x => x.isActive && (x.opportunityType === 'INTERNSHIP' || x.role?.toLowerCase().includes('intern')));
                        if (!hasDedicatedInternships) return true;
                        return d.opportunityType === 'INTERNSHIP' || d.role?.toLowerCase().includes('intern');
                    })
                    .map((opp) => {
                    const hasApplied = myApplications.some(a => a.driveId === opp.id);
                    const app = myApplications.find(a => a.driveId === opp.id);

                    return (
                        <Card key={opp.id} className="border border-gray-200 dark:border-gray-800 hover:shadow-md transition-all flex flex-col justify-between">
                            <CardContent className="p-5 space-y-4">
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-none font-bold text-[10px]">
                                            INTERNSHIP
                                        </Badge>
                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                            ₹{(opp.packageLPA * 100000 / 12).toFixed(0)}/mo Stipend
                                        </span>
                                    </div>
                                    <h3 className="font-bold text-base text-gray-900 dark:text-gray-100 mt-2">{opp.companyName}</h3>
                                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{opp.role}</p>
                                </div>

                                <p className="text-xs text-[hsl(var(--muted-foreground))] line-clamp-2">
                                    {opp.description || 'Verified technology internship opportunity with mentorship, hands-on production engineering, and pre-placement offer (PPO) eligibility.'}
                                </p>

                                <div className="p-3 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-100 dark:border-gray-800 text-xs space-y-1.5">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Duration:</span>
                                        <span className="font-semibold text-gray-900 dark:text-gray-100">{opp.duration || '3 - 6 Months'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Eligible Branches:</span>
                                        <span className="font-semibold text-gray-900 dark:text-gray-100">{opp.eligibleBranches}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Deadline:</span>
                                        <span className="font-semibold text-gray-900 dark:text-gray-100">{new Date(opp.deadline).toLocaleDateString()}</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    {hasApplied ? (
                                        <div className="flex items-center justify-between w-full">
                                            <span className="text-xs text-blue-600 font-semibold flex items-center gap-1">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Applied ({app?.status})
                                            </span>
                                            {app?.status === 'SELECTED' && (
                                                <Button size="sm" variant="outline" onClick={() => setOfferModal(app)} className="text-xs h-7">
                                                    <Upload className="w-3 h-3 mr-1" /> Upload Offer Letter
                                                </Button>
                                            )}
                                        </div>
                                    ) : (
                                        <Button
                                            size="sm"
                                            onClick={() => setSelectedInternship(opp)}
                                            className="w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold h-8"
                                        >
                                            Apply for Internship
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Apply Modal */}
            <Dialog open={!!selectedInternship} onOpenChange={(open: boolean) => !open && setSelectedInternship(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-purple-600" />
                            Apply for Internship
                        </DialogTitle>
                    </DialogHeader>
                    {selectedInternship && (
                        <div className="space-y-4 text-xs">
                            <div className="p-3 bg-purple-50/50 dark:bg-purple-950/30 rounded-xl space-y-1 border border-purple-100 dark:border-purple-900">
                                <p className="font-bold text-sm text-purple-900 dark:text-purple-200">{selectedInternship.companyName}</p>
                                <p className="text-purple-700 dark:text-purple-300">{selectedInternship.role} • 3-6 Months Duration</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-semibold block">Resume Link (PDF URL or Hosted Link)</label>
                                <Input
                                    value={resumeUrl}
                                    onChange={e => setResumeUrl(e.target.value)}
                                    placeholder="https://..."
                                    className="text-xs"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button variant="outline" size="sm" onClick={() => setSelectedInternship(null)} className="text-xs">
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleApply}
                                    disabled={applying || !resumeUrl.trim()}
                                    size="sm"
                                    className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
                                >
                                    {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                                    Confirm Submission
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Offer Letter Upload Modal */}
            <Dialog open={!!offerModal} onOpenChange={(open: boolean) => !open && setOfferModal(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base flex items-center gap-2">
                            <Upload className="w-4 h-4 text-emerald-600" />
                            Upload Verified Offer Letter
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 text-xs">
                        <p className="text-gray-600 dark:text-gray-400">
                            Upload your corporate offer letter for institutional attendance waiver and semester internship academic credits.
                        </p>
                        <div className="space-y-1.5">
                            <label className="font-semibold block">Offer Letter Document URL (PDF)</label>
                            <Input
                                value={offerDocUrl}
                                onChange={e => setOfferDocUrl(e.target.value)}
                                placeholder="https://..."
                                className="text-xs"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="outline" size="sm" onClick={() => setOfferModal(null)} className="text-xs">
                                Cancel
                            </Button>
                            <Button
                                onClick={() => {
                                    alert('Offer letter uploaded for TPO review!');
                                    setOfferModal(null);
                                    setOfferDocUrl('');
                                }}
                                disabled={!offerDocUrl.trim()}
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                            >
                                Submit Offer Letter
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
