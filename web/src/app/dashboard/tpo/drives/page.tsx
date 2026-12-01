'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Briefcase, Plus, Loader2, X, DollarSign, MapPin, ToggleLeft, ToggleRight, Award } from 'lucide-react';
import api from '@/lib/api';

export default function TPODrivesPage() {
    const [drives, setDrives] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [filterType, setFilterType] = useState<'ALL' | 'PLACEMENT' | 'INTERNSHIP'>('ALL');

    const [opportunityType, setOpportunityType] = useState<'PLACEMENT' | 'INTERNSHIP'>('PLACEMENT');
    const [companyName, setCompanyName] = useState('');
    const [role, setRole] = useState('');
    const [packageLPA, setPackageLPA] = useState('');
    const [location, setLocation] = useState('');
    const [eligibleBranches, setEligibleBranches] = useState('CSE,ECE,IT,AIML,AIDS');
    const [minCGPA, setMinCGPA] = useState('6.5');
    const [maxBacklogs, setMaxBacklogs] = useState('0');
    const [duration, setDuration] = useState('6 Months');
    const [description, setDescription] = useState('');
    const [driveDate, setDriveDate] = useState('');
    const [deadline, setDeadline] = useState('');

    const load = async () => {
        try {
            const d = await api.get<any[]>('/placements/drives?all=true');
            setDrives(d || []);
        } catch {}
        setLoading(false);
    };

    useEffect(() => { load(); }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const resolvedDeadline = deadline || driveDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
            const resolvedDriveDate = driveDate || resolvedDeadline;

            await api.post('/placements/drives', {
                companyName: companyName.trim(),
                role: role.trim(),
                packageLPA: parseFloat(packageLPA) || 0,
                eligibleBranches: eligibleBranches.trim() || 'CSE,ECE,IT',
                minCGPA: minCGPA ? parseFloat(minCGPA) : undefined,
                maxBacklogs: maxBacklogs !== '' ? parseInt(maxBacklogs, 10) : 0,
                driveDate: new Date(resolvedDriveDate).toISOString(),
                deadline: new Date(resolvedDeadline).toISOString(),
                location: location.trim() || undefined,
                description: description.trim() || undefined,
                opportunityType,
                duration: opportunityType === 'INTERNSHIP' ? (duration.trim() || '6 Months') : undefined,
            });
            setShowForm(false);
            resetForm();
            await load();
        } catch (err: any) { setError(err.message || 'Failed to publish opportunity'); }
        setSaving(false);
    };

    const resetForm = () => {
        setCompanyName('');
        setRole('');
        setPackageLPA('');
        setLocation('');
        setEligibleBranches('CSE,ECE,IT,AIML,AIDS');
        setMinCGPA('6.5');
        setMaxBacklogs('0');
        setDuration('6 Months');
        setDescription('');
        setDriveDate('');
        setDeadline('');
    };

    const toggleActive = async (id: string) => {
        try { await api.patch(`/placements/drives/${id}/toggle`, {}); await load(); } catch {}
    };

    const displayedDrives = drives.filter(d =>
        filterType === 'ALL' ? true : (d.opportunityType || 'PLACEMENT') === filterType
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold">Placement Drives &amp; Internships</h2>
                    <p className="text-[hsl(var(--muted-foreground))]">Publish campus placement drives and corporate/research internships for students</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={() => { setOpportunityType('INTERNSHIP'); setShowForm(true); }} variant="outline">
                        <Award className="w-4 h-4 mr-1 text-purple-600" /> Add Internship
                    </Button>
                    <Button onClick={() => { setOpportunityType('PLACEMENT'); setShowForm(true); }} variant="gradient">
                        <Plus className="w-4 h-4 mr-1" /> New Placement Drive
                    </Button>
                </div>
            </div>

            <div className="flex gap-2">
                {(['ALL', 'PLACEMENT', 'INTERNSHIP'] as const).map(t => (
                    <Button key={t} size="sm" variant={filterType === t ? 'default' : 'outline'} onClick={() => setFilterType(t)}>
                        {t === 'ALL' ? 'All Opportunities' : t === 'PLACEMENT' ? 'Placement Drives' : 'Internships'}
                    </Button>
                ))}
            </div>

            {showForm && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle>{opportunityType === 'INTERNSHIP' ? 'Post New Internship' : 'Create Placement Drive'}</CardTitle>
                            <Button variant="ghost" size="icon" onClick={() => { setShowForm(false); resetForm(); }}><X className="w-4 h-4" /></Button>
                        </CardHeader>
                        <CardContent>
                            {error && <div className="text-red-500 text-sm mb-3 bg-red-50 dark:bg-red-950/30 p-3 rounded-xl">{error}</div>}
                            <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <Label>Opportunity Type *</Label>
                                    <select value={opportunityType} onChange={e => setOpportunityType(e.target.value as 'PLACEMENT' | 'INTERNSHIP')} className="flex h-10 w-full rounded-xl border border-[hsl(var(--input))] bg-transparent px-3 text-sm">
                                        <option value="PLACEMENT">Campus Placement Drive</option>
                                        <option value="INTERNSHIP">Internship</option>
                                    </select>
                                </div>
                                <div className="space-y-1"><Label>Company / Organization *</Label><Input value={companyName} onChange={e => setCompanyName(e.target.value)} required placeholder="e.g. TCS / Microsoft" /></div>
                                <div className="space-y-1"><Label>{opportunityType === 'INTERNSHIP' ? 'Intern Role *' : 'Job Role *'}</Label><Input value={role} onChange={e => setRole(e.target.value)} required placeholder="e.g. SDE Intern" /></div>
                                <div className="space-y-1"><Label>{opportunityType === 'INTERNSHIP' ? 'Annualized Package / Stipend (LPA) *' : 'Package (LPA) *'}</Label><Input type="number" step="0.1" min="0" value={packageLPA} onChange={e => setPackageLPA(e.target.value)} required placeholder="e.g. 3.6" /></div>
                                <div className="space-y-1"><Label>Eligible Branches *</Label><Input value={eligibleBranches} onChange={e => setEligibleBranches(e.target.value)} required placeholder="CSE,ECE,IT" /></div>
                                <div className="space-y-1"><Label>Min CGPA</Label><Input type="number" step="0.1" value={minCGPA} onChange={e => setMinCGPA(e.target.value)} /></div>
                                <div className="space-y-1"><Label>Max Active Backlogs</Label><Input type="number" min="0" value={maxBacklogs} onChange={e => setMaxBacklogs(e.target.value)} /></div>
                                <div className="space-y-1"><Label>Drive / Start Date *</Label><Input type="date" value={driveDate} onChange={e => setDriveDate(e.target.value)} required /></div>
                                <div className="space-y-1"><Label>Application Deadline *</Label><Input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} required /></div>
                                <div className="space-y-1"><Label>Location</Label><Input value={location} onChange={e => setLocation(e.target.value)} placeholder="Hyderabad / Remote" /></div>
                                {opportunityType === 'INTERNSHIP' && (
                                    <div className="space-y-1"><Label>Duration</Label><Input value={duration} onChange={e => setDuration(e.target.value)} placeholder="6 Months" /></div>
                                )}
                                <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Role details, skills required, PPO info..." /></div>
                                <div className="flex items-end"><Button type="submit" disabled={saving} className="w-full">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (opportunityType === 'INTERNSHIP' ? 'Publish Internship' : 'Create Drive')}</Button></div>
                            </form>
                        </CardContent>
                    </Card>
                </motion.div>
            )}

            {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
            ) : displayedDrives.length === 0 ? (
                <Card><CardContent className="p-12 text-center"><Briefcase className="w-12 h-12 h-12 mx-auto mb-4 text-[hsl(var(--muted-foreground))]" /><h3 className="text-lg font-semibold mb-2">No Opportunities Found</h3><p className="text-[hsl(var(--muted-foreground))]">Create a Placement Drive or Internship above.</p></CardContent></Card>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {displayedDrives.map((d, i) => (
                        <motion.div key={d.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                            <Card className="hover:shadow-soft-lg transition-all overflow-hidden relative">
                                <div className={`absolute top-0 left-0 right-0 h-1 ${d.isActive ? 'bg-gradient-to-r from-green-400 to-emerald-500' : 'bg-gray-300'}`} />
                                <CardContent className="p-5">
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold ${d.opportunityType === 'INTERNSHIP' ? 'bg-gradient-to-br from-purple-500 to-indigo-600' : 'bg-gradient-to-br from-cyan-500 to-teal-600'}`}>{d.companyName?.charAt(0)}</div>
                                            <div>
                                                <p className="font-semibold">{d.companyName}</p>
                                                <p className="text-xs text-[hsl(var(--muted-foreground))]">{d.role}</p>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <Badge variant={d.isActive ? 'default' : 'secondary'}>{d.isActive ? 'Active' : 'Closed'}</Badge>
                                            <span className="text-[10px] font-bold uppercase text-purple-600">{d.opportunityType || 'PLACEMENT'}</span>
                                        </div>
                                    </div>
                                    <div className="space-y-1.5 text-xs text-[hsl(var(--muted-foreground))] mb-3">
                                        <div className="flex items-center gap-2"><DollarSign className="w-3.5 h-3.5" />{d.packageLPA} LPA {d.duration ? `• ${d.duration}` : ''}</div>
                                        <div className="flex items-center gap-2">Branches: {d.eligibleBranches}</div>
                                        {d.location && <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" />{d.location}</div>}
                                        <div className="flex items-center gap-2"><Briefcase className="w-3.5 h-3.5" />{d._count?.applications || d.applications?.length || 0} Applications</div>
                                    </div>
                                    <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => toggleActive(d.id)}>
                                        {d.isActive ? <><ToggleRight className="w-3 h-3 mr-1" /> Close</> : <><ToggleLeft className="w-3 h-3 mr-1" /> Reopen</>}
                                    </Button>
                                </CardContent>
                            </Card>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}
