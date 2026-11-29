'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CreditCard, Eye, EyeOff, Loader2, ArrowLeft, ShieldCheck, DollarSign, Building2, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import api from '@/lib/api';

export default function FeeAdminLoginPage() {
    const { refreshUser } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const data = await api.post<{ user: any; tokens: { accessToken: string; refreshToken: string } }>(
                '/auth/login',
                { email, password },
                { skipAuth: true }
            );

            // Verify role is authorized for Fee Administration
            if (data.user.role !== 'FEE_ADMIN' && data.user.role !== 'ADMIN') {
                api.clearTokens();
                throw new Error('Access Denied: This portal is strictly for Fee & Finance Officers. Students and faculty must use the general Campus Login.');
            }

            localStorage.setItem('accessToken', data.tokens.accessToken);
            localStorage.setItem('refreshToken', data.tokens.refreshToken);
            await refreshUser('/dashboard/fee-admin');
            router.push('/dashboard/fee-admin');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Authentication failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-[hsl(var(--background))]">
            <div className="flex-1 flex">
                {/* Left Visual Panel: Financial & Campus */}
                <motion.div
                    initial={{ opacity: 0, x: -40 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.7 }}
                    className="hidden lg:flex flex-col justify-center items-center w-1/2 relative overflow-hidden p-12"
                >
                    <img src="/images/campus2.jpg" alt="Vignan Campus" className="absolute inset-0 w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-br from-slate-950/95 via-indigo-950/90 to-blue-950/85" />
                    
                    <div className="relative text-center text-white z-10 max-w-md space-y-6">
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', delay: 0.2 }}
                            className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-2xl flex items-center justify-center mx-auto p-3 border border-white/20"
                        >
                            <CreditCard className="w-10 h-10 text-white" />
                        </motion.div>

                        <div className="space-y-2">
                            <Badge className="bg-blue-500/20 text-blue-300 border-blue-400/30 text-xs px-3 py-1 font-mono uppercase">
                                Institutional Finance & Accounts
                            </Badge>
                            <h1 className="text-3xl font-extrabold tracking-tight">
                                Fee Administration Portal
                            </h1>
                            <p className="text-blue-200/80 text-sm leading-relaxed">
                                Vignan Institute of Technology & Science (Autonomous)
                            </p>
                        </div>

                        <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/10 text-left text-xs space-y-2">
                            <div className="flex items-center gap-2 text-blue-200 font-semibold">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                Authorized Capabilities:
                            </div>
                            <ul className="space-y-1 text-blue-100/70 list-disc list-inside">
                                <li>Institutional Fee Collection & Receipts</li>
                                <li>Departmental & Batch Student Dues Ledgers</li>
                                <li>Automatic Transit Bus Pass Allocation on Clearance</li>
                                <li>Bank Transaction Reconciliation & Installments</li>
                            </ul>
                        </div>
                    </div>
                </motion.div>

                {/* Right Panel: Login Form */}
                <motion.div
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.7 }}
                    className="flex-1 flex items-center justify-center p-6"
                >
                    <div className="w-full max-w-md space-y-6">
                        <div className="flex items-center justify-between">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
                            </Link>
                            <Link
                                href="/login"
                                className="text-xs text-blue-600 hover:text-blue-700 font-semibold transition"
                            >
                                General Campus Login &rarr;
                            </Link>
                        </div>

                        {/* Portal Switcher Tabs */}
                        <div className="grid grid-cols-2 p-1 bg-[hsl(var(--muted))] rounded-xl text-xs font-medium">
                            <button
                                type="button"
                                className="py-2 text-center rounded-lg bg-[hsl(var(--background))] text-blue-600 font-bold shadow-sm flex items-center justify-center gap-1.5"
                            >
                                <CreditCard className="w-3.5 h-3.5" /> Fee Admin
                            </button>
                            <Link
                                href="/login/library-admin"
                                className="py-2 text-center rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] flex items-center justify-center gap-1.5 transition"
                            >
                                <BookOpen className="w-3.5 h-3.5" /> Library Admin
                            </Link>
                        </div>

                        <Card className="border border-blue-200/50 dark:border-blue-900/30 shadow-xl">
                            <CardHeader className="space-y-1 pb-4">
                                <div className="flex items-center gap-2 mb-1">
                                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                                        <CreditCard className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-sm tracking-wide uppercase text-blue-600">
                                        Finance Office
                                    </span>
                                </div>
                                <CardTitle className="text-xl font-bold">Fee Admin Sign In</CardTitle>
                                <CardDescription className="text-xs">
                                    Enter your official finance staff credentials to access financial ledgers.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    {error && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs rounded-lg p-3"
                                        >
                                            {error}
                                        </motion.div>
                                    )}

                                    <div className="space-y-1.5">
                                        <Label htmlFor="email" className="text-xs">
                                            Finance Office Email
                                        </Label>
                                        <Input
                                            id="email"
                                            type="email"
                                            placeholder="feeadmin@vignan.edu"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            autoFocus
                                            className="h-10 text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="password" className="text-xs">
                                            Account Password
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                placeholder="••••••••••••"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                required
                                                className="h-10 text-sm"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                                            >
                                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full bg-blue-600 hover:bg-blue-700 h-10 text-sm font-semibold gap-2"
                                        disabled={loading}
                                    >
                                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign In to Fee Dashboard'}
                                    </Button>
                                </form>

                                <div className="mt-5 p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/50 dark:border-blue-900/30 text-xs text-blue-900 dark:text-blue-300 space-y-1">
                                    <p className="font-semibold flex items-center gap-1.5">
                                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                                        Administrative Credentials Hint:
                                    </p>
                                    <p className="font-mono text-[11px]">
                                        feeadmin@vignan.edu / Feeadmin@123
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
