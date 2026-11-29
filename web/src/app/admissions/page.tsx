'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import Image from 'next/image';
import {
    GraduationCap,
    CheckCircle2,
    ArrowRight,
    Building2,
    Award,
    FileCheck,
    Phone,
    Mail,
    Send,
    Loader2,
    Calendar,
    Sparkles,
    ShieldCheck,
} from 'lucide-react';
import api from '@/lib/api';

const programs = [
    {
        code: 'CSE',
        name: 'Computer Science & Engineering',
        seats: 480,
        eligibility: 'Pass in 10+2 with Physics, Mathematics & Chemistry (Min 60%) + TG EAPCET / JEE',
        highlight: 'Specializations in AI/ML, Cloud Computing & Cyber Security',
    },
    {
        code: 'AI&DS',
        name: 'Artificial Intelligence & Data Science',
        seats: 180,
        eligibility: 'Pass in 10+2 with PCM (Min 60%) + TG EAPCET / JEE',
        highlight: 'Dedicated High-Performance GPU Labs & Big Data Analytics',
    },
    {
        code: 'ECE',
        name: 'Electronics & Communication Engineering',
        seats: 360,
        eligibility: 'Pass in 10+2 with PCM (Min 60%) + TG EAPCET / JEE',
        highlight: 'Embedded Systems, IoT & VLSI Design Centers of Excellence',
    },
    {
        code: 'IT',
        name: 'Information Technology',
        seats: 240,
        eligibility: 'Pass in 10+2 with PCM (Min 60%) + TG EAPCET / JEE',
        highlight: 'Full Stack Development, DevOps & Enterprise Architecture',
    },
    {
        code: 'EEE',
        name: 'Electrical & Electronics Engineering',
        seats: 240,
        eligibility: 'Pass in 10+2 with PCM (Min 60%) + TG EAPCET / JEE',
        highlight: 'Electric Vehicles, Smart Grid & Renewable Energy Systems',
    },
    {
        code: 'MECH',
        name: 'Mechanical Engineering',
        seats: 300,
        eligibility: 'Pass in 10+2 with PCM (Min 60%) + TG EAPCET / JEE',
        highlight: 'Robotics, Automation, CAD/CAM & 3D Prototyping Labs',
    },
];

export default function PublicAdmissionsPage() {
    const [form, setForm] = useState({
        candidateName: '',
        email: '',
        phone: '',
        programApplied: 'B.Tech',
        departmentCode: 'CSE',
        category: 'OC',
        tenthPercentage: '',
        twelfthPercentage: '',
        entranceExamName: 'TG EAPCET',
        entranceRank: '',
        address: '',
    });

    const [submitting, setSubmitting] = useState(false);
    const [submittedApplication, setSubmittedApplication] = useState<any>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmitting(true);
            const res: any = await api.post('/admissions/apply', {
                candidateName: form.candidateName,
                email: form.email,
                phone: form.phone,
                programApplied: form.programApplied,
                departmentCode: form.departmentCode,
                category: form.category,
                tenthPercentage: Number(form.tenthPercentage) || undefined,
                twelfthPercentage: Number(form.twelfthPercentage) || undefined,
                entranceExamName: form.entranceExamName,
                entranceRank: Number(form.entranceRank) || undefined,
                address: form.address,
            });

            setSubmittedApplication(res);
        } catch (err: any) {
            alert(err.message || 'Failed to submit admission application');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
            {/* Navigation Header */}
            <header className="sticky top-0 z-50 bg-white/90 dark:bg-gray-950/90 backdrop-blur-md border-b border-[hsl(var(--border))]">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white border border-blue-100 flex items-center justify-center p-1">
                            <Image src="/images/logo.png" alt="VGNT Logo" width={32} height={32} className="object-contain" />
                        </div>
                        <div>
                            <span className="text-base font-bold text-gray-900 dark:text-white">VGNT Admissions</span>
                            <span className="text-[11px] text-[hsl(var(--muted-foreground))] block -mt-1">
                                Academic Year 2026-2027
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4">
                        <Link href="/achievements" className="text-sm font-medium hover:text-blue-600 transition">
                            Achievements
                        </Link>
                        <Link href="/login">
                            <Button size="sm" variant="outline">
                                Portal Login
                            </Button>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Hero Banner */}
            <section className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white py-16 px-6">
                <div className="max-w-7xl mx-auto text-center space-y-4">
                    <Badge className="bg-blue-600/30 text-blue-200 border-blue-400/30 px-3 py-1 text-xs">
                        Autonomous • NAAC A+ Grade • NBA Accredited
                    </Badge>
                    <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                        Admissions Open for 2026-2027
                    </h1>
                    <p className="text-blue-200/90 max-w-2xl mx-auto text-sm sm:text-base">
                        Join Vignan Institute of Technology and Science. Empowering over 5,000 future engineers with
                        autonomous industry-aligned curricula, 95%+ marquee placements, and modern innovation labs.
                    </p>
                </div>
            </section>

            {/* Content Body */}
            <main className="max-w-7xl mx-auto px-6 py-12 space-y-12">
                {/* Application Confirmation View */}
                {submittedApplication ? (
                    <Card className="border-2 border-emerald-500/50 shadow-xl max-w-2xl mx-auto">
                        <CardHeader className="text-center pb-2">
                            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <CardTitle className="text-2xl font-bold text-emerald-600">
                                Application Submitted Successfully!
                            </CardTitle>
                            <p className="text-sm text-[hsl(var(--muted-foreground))]">
                                Your application has been logged into the VGNT Admissions Office pipeline.
                            </p>
                        </CardHeader>
                        <CardContent className="space-y-6 pt-4">
                            <div className="bg-[hsl(var(--muted))] p-4 rounded-xl space-y-2 text-center font-mono">
                                <span className="text-xs uppercase text-[hsl(var(--muted-foreground))] block">
                                    Official Application Number
                                </span>
                                <span className="text-2xl font-bold text-blue-600">
                                    {submittedApplication.applicationNumber}
                                </span>
                            </div>

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between border-b pb-1.5">
                                    <span className="text-[hsl(var(--muted-foreground))]">Candidate:</span>
                                    <span className="font-semibold">{submittedApplication.candidateName}</span>
                                </div>
                                <div className="flex justify-between border-b pb-1.5">
                                    <span className="text-[hsl(var(--muted-foreground))]">Program Applied:</span>
                                    <span className="font-semibold">
                                        {submittedApplication.programApplied} in {submittedApplication.departmentCode}
                                    </span>
                                </div>
                                <div className="flex justify-between border-b pb-1.5">
                                    <span className="text-[hsl(var(--muted-foreground))]">Email & Phone:</span>
                                    <span className="font-mono">
                                        {submittedApplication.email} | {submittedApplication.phone}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[hsl(var(--muted-foreground))]">Status:</span>
                                    <Badge className="bg-blue-600 text-white font-mono text-xs">
                                        {submittedApplication.status}
                                    </Badge>
                                </div>
                            </div>

                            <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-xl text-xs text-blue-800 dark:text-blue-300 space-y-1">
                                <p className="font-bold flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-blue-600" /> Next Steps:
                                </p>
                                <p>
                                    Our Admissions Committee will verify your credentials and contact you via email/phone
                                    for counseling and document physical verification. Keep your application number for reference.
                                </p>
                            </div>

                            <div className="text-center pt-2">
                                <Button
                                    onClick={() => setSubmittedApplication(null)}
                                    variant="outline"
                                    className="gap-2"
                                >
                                    Submit Another Application
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    /* Two-Column Form & Programs Grid */
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        {/* Programs Offered (Left Col) */}
                        <div className="lg:col-span-7 space-y-6">
                            <div>
                                <h2 className="text-2xl font-bold tracking-tight">Academic Programs (B.Tech)</h2>
                                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                                    Autonomous four-year undergraduate programs approved by AICTE & accredited by NBA.
                                </p>
                            </div>

                            <div className="space-y-4">
                                {programs.map((prog) => (
                                    <Card key={prog.code} className="border border-[hsl(var(--border))] hover:shadow-md transition">
                                        <CardContent className="p-5 space-y-2">
                                            <div className="flex justify-between items-start">
                                                <h3 className="font-bold text-base text-gray-900 dark:text-gray-100 flex items-center gap-2">
                                                    <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                                                    {prog.name}
                                                </h3>
                                                <Badge variant="outline" className="font-mono text-xs shrink-0">
                                                    {prog.code} • {prog.seats} Seats
                                                </Badge>
                                            </div>
                                            <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                                {prog.highlight}
                                            </p>
                                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                <strong>Eligibility:</strong> {prog.eligibility}
                                            </p>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>

                        {/* Admissions Application Form (Right Col) */}
                        <div className="lg:col-span-5">
                            <Card className="border border-blue-200/50 dark:border-blue-900/30 shadow-lg sticky top-24">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-xl font-bold flex items-center gap-2">
                                        <FileCheck className="w-5 h-5 text-blue-600" />
                                        Apply for Admission
                                    </CardTitle>
                                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                        Fill in your credentials to register with the VGNT Admissions Office.
                                    </p>
                                </CardHeader>
                                <CardContent>
                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <div>
                                            <label className="text-xs font-medium block mb-1">Full Candidate Name *</label>
                                            <Input
                                                placeholder="e.g. S. Venkat Reddy"
                                                value={form.candidateName}
                                                onChange={(e) => setForm({ ...form, candidateName: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Email Address *</label>
                                                <Input
                                                    type="email"
                                                    placeholder="candidate@gmail.com"
                                                    value={form.email}
                                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Phone Number *</label>
                                                <Input
                                                    type="tel"
                                                    placeholder="+91 98480..."
                                                    value={form.phone}
                                                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Desired Branch *</label>
                                                <select
                                                    value={form.departmentCode}
                                                    onChange={(e) => setForm({ ...form, departmentCode: e.target.value })}
                                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                                >
                                                    <option value="CSE">CSE</option>
                                                    <option value="AI&DS">AI & DS</option>
                                                    <option value="ECE">ECE</option>
                                                    <option value="IT">IT</option>
                                                    <option value="EEE">EEE</option>
                                                    <option value="MECH">MECH</option>
                                                    <option value="CIVIL">CIVIL</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Category</label>
                                                <select
                                                    value={form.category}
                                                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                                >
                                                    <option value="OC">OC / General</option>
                                                    <option value="BC-A">BC-A</option>
                                                    <option value="BC-B">BC-B</option>
                                                    <option value="BC-C">BC-C</option>
                                                    <option value="BC-D">BC-D</option>
                                                    <option value="BC-E">BC-E</option>
                                                    <option value="SC">SC</option>
                                                    <option value="ST">ST</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-medium block mb-1">10th Class (%)</label>
                                                <Input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 92.5"
                                                    value={form.tenthPercentage}
                                                    onChange={(e) => setForm({ ...form, tenthPercentage: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium block mb-1">12th / Inter (%)</label>
                                                <Input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 94.0"
                                                    value={form.twelfthPercentage}
                                                    onChange={(e) => setForm({ ...form, twelfthPercentage: e.target.value })}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Entrance Exam</label>
                                                <select
                                                    value={form.entranceExamName}
                                                    onChange={(e) => setForm({ ...form, entranceExamName: e.target.value })}
                                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                                >
                                                    <option value="TG EAPCET">TG EAPCET</option>
                                                    <option value="JEE Main">JEE Main</option>
                                                    <option value="Management Quota">Management Quota</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-xs font-medium block mb-1">Entrance Rank</label>
                                                <Input
                                                    type="number"
                                                    placeholder="e.g. 14205"
                                                    value={form.entranceRank}
                                                    onChange={(e) => setForm({ ...form, entranceRank: e.target.value })}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-xs font-medium block mb-1">Residential Address</label>
                                            <Input
                                                placeholder="City, District, State, PIN"
                                                value={form.address}
                                                onChange={(e) => setForm({ ...form, address: e.target.value })}
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={submitting}
                                            className="w-full gap-2 bg-blue-600 hover:bg-blue-700 h-11"
                                        >
                                            {submitting ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <>
                                                    Submit Application <ArrowRight className="w-4 h-4" />
                                                </>
                                            )}
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
