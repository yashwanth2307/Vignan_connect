'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import Image from 'next/image';
import {
    Award,
    Trophy,
    GraduationCap,
    BookOpen,
    Star,
    Sparkles,
    Briefcase,
    Building2,
    CheckCircle2,
    ArrowRight,
    ExternalLink,
    Filter,
} from 'lucide-react';

const achievementData = [
    {
        id: 1,
        title: 'Smart India Hackathon (SIH) 1st Prize — AI in Agriculture',
        category: 'STUDENT',
        date: '2024',
        department: 'CSE / AI&DS',
        description: 'Final-year student team developed an autonomous edge-AI pest detection and drone sprinkler drone guidance platform, winning ₹1,00,000 cash prize.',
        badge: 'National Gold',
        impact: 'Ministry of Agriculture sponsored deployment pilot',
    },
    {
        id: 2,
        title: 'Patent Granted: IoT-Enabled Smart Energy Meter with Real-Time Fault Isolation',
        category: 'FACULTY',
        date: '2024',
        department: 'EEE & ECE',
        description: 'Dr. G. Durga Sukumar & Prof. K. Ramesh received Indian Patent (Grant No. 498214) for self-healing grid topology sensors.',
        badge: 'Indian Patent Granted',
        impact: 'Technology transferred to 2 renewable startups',
    },
    {
        id: 3,
        title: 'Tier-1 Placement Record: ₹44 LPA Dream Offer at Amazon AWS',
        category: 'PLACEMENT',
        date: '2024',
        department: 'CSE',
        description: 'B.Tech CSE student secured Cloud Infrastructure Software Development Engineer position at Amazon Web Services with ₹44 LPA CTC.',
        badge: 'Dream Package',
        impact: 'Over 850+ total student offers across 82 corporate drives',
    },
    {
        id: 4,
        title: 'IEEE Transactions on Neural Networks: Deep Learning for Biomedical Imaging',
        category: 'FACULTY',
        date: '2023',
        department: 'CSE / IT',
        description: 'Published high-impact factor research on early oncology classification using multi-modal transformer architectures.',
        badge: 'IEEE Transactions',
        impact: 'Impact Factor 10.4 • 140+ International Citations',
    },
    {
        id: 5,
        title: 'ACM ICPC Asia-West Regional Finalists',
        category: 'STUDENT',
        date: '2023',
        department: 'CSE',
        description: 'Competitive coding squad "BitMaskers" ranked in the top 15 teams across South Asia in prestigious algorithmic competitive programming.',
        badge: 'Regional Finalist',
        impact: 'Ranked #1 among autonomous private colleges in Telangana',
    },
    {
        id: 6,
        title: 'Institutional Accreditation: NAAC A+ Grade with 3.42 CGPA',
        category: 'INSTITUTION',
        date: '2022-2027',
        department: 'All Departments',
        description: 'National Assessment and Accreditation Council evaluated VGNT Deshmukhi on teaching-learning, research, infrastructure, and student support.',
        badge: 'NAAC A+ Autonomous',
        impact: 'Autonomous status granted by UGC & JNTU Hyderabad',
    },
];

export default function AchievementsPage() {
    const [selectedCategory, setSelectedCategory] = useState('ALL');

    const filtered = achievementData.filter(
        (a) => selectedCategory === 'ALL' || a.category === selectedCategory
    );

    return (
        <div className="min-h-screen bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
            {/* Header */}
            <header className="sticky top-0 z-50 bg-white/90 dark:bg-gray-950/90 backdrop-blur-md border-b border-[hsl(var(--border))]">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white border border-blue-100 flex items-center justify-center p-1">
                            <Image src="/images/logo.png" alt="VGNT Logo" width={32} height={32} className="object-contain" />
                        </div>
                        <div>
                            <span className="text-base font-bold text-gray-900 dark:text-white">VGNT Achievements</span>
                            <span className="text-[11px] text-[hsl(var(--muted-foreground))] block -mt-1">
                                Research, Awards & Credibility
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4">
                        <Link href="/admissions" className="text-sm font-medium hover:text-blue-600 transition">
                            Admissions 2026-27
                        </Link>
                        <Link href="/login">
                            <Button size="sm" variant="outline">
                                Portal Login
                            </Button>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Hero */}
            <section className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white py-16 px-6">
                <div className="max-w-7xl mx-auto text-center space-y-4">
                    <Badge className="bg-amber-500/30 text-amber-300 border-amber-400/30 px-3 py-1 text-xs">
                        <Trophy className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
                        Excellence in Innovation, Research & Careers
                    </Badge>
                    <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                        Verified Institutional Achievements
                    </h1>
                    <p className="text-blue-200/90 max-w-2xl mx-auto text-sm sm:text-base">
                        Discover the research outcomes, national competition triumphs, patent grants, and corporate
                        milestones that make Vignan Institute of Technology and Science a beacon of autonomous engineering excellence.
                    </p>
                </div>
            </section>

            {/* Filter Tabs & Achievements Grid */}
            <main className="max-w-7xl mx-auto px-6 py-12 space-y-8">
                {/* Category Filter Pills */}
                <div className="flex items-center justify-center gap-2 flex-wrap">
                    {[
                        { id: 'ALL', label: 'All Achievements' },
                        { id: 'STUDENT', label: 'Student Triumphs & Hackathons' },
                        { id: 'FACULTY', label: 'Faculty Research & Patents' },
                        { id: 'PLACEMENT', label: 'Placement Records' },
                        { id: 'INSTITUTION', label: 'Accreditation & Autonomy' },
                    ].map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
                                selectedCategory === cat.id
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted)/0.8)]'
                            }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map((item) => (
                        <Card
                            key={item.id}
                            className="border border-[hsl(var(--border))] hover:shadow-lg transition-all flex flex-col justify-between"
                        >
                            <CardHeader className="pb-3 space-y-2">
                                <div className="flex justify-between items-start">
                                    <Badge
                                        className={
                                            item.category === 'STUDENT'
                                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                                : item.category === 'FACULTY'
                                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                                : item.category === 'PLACEMENT'
                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                        }
                                    >
                                        {item.badge}
                                    </Badge>
                                    <span className="text-xs font-mono text-[hsl(var(--muted-foreground))]">
                                        {item.date}
                                    </span>
                                </div>
                                <CardTitle className="text-base font-bold text-gray-900 dark:text-gray-100 leading-snug">
                                    {item.title}
                                </CardTitle>
                                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                    Dept: {item.department}
                                </p>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <p className="text-xs text-[hsl(var(--muted-foreground))] leading-relaxed">
                                    {item.description}
                                </p>
                                <div className="p-3 bg-[hsl(var(--muted))] rounded-lg text-xs font-medium space-y-1">
                                    <span className="text-[10px] uppercase text-[hsl(var(--muted-foreground))] block font-bold">
                                        Verified Impact:
                                    </span>
                                    <span className="text-gray-800 dark:text-gray-200">{item.impact}</span>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Call to Action Banner */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl p-8 text-center space-y-4 shadow-xl">
                    <h3 className="text-2xl font-bold">Be Part of Vignan&apos;s Next Success Story</h3>
                    <p className="text-blue-100 text-sm max-w-xl mx-auto">
                        Apply today for admissions in Academic Year 2026-2027 and build your career alongside national
                        hackathon champions and top researchers.
                    </p>
                    <div className="pt-2">
                        <Link href="/admissions">
                            <Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50 font-bold gap-2">
                                Apply for Admission Now <ArrowRight className="w-4 h-4" />
                            </Button>
                        </Link>
                    </div>
                </div>
            </main>
        </div>
    );
}
