'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Eye, EyeOff, Loader2, ArrowLeft, Award, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function PrincipalLoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.post<{ user: any; tokens: { accessToken: string; refreshToken: string } }>(
        '/auth/login',
        { email, password },
        { skipAuth: true },
      );

      if (data.user?.role !== 'PRINCIPAL') {
        setError('Access restricted to verified Institutional Principal accounts. Use the main portal login for other roles.');
        setLoading(false);
        return;
      }

      localStorage.setItem('accessToken', data.tokens.accessToken);
      localStorage.setItem('refreshToken', data.tokens.refreshToken);
      await refreshUser('/dashboard/principal');
      router.push('/dashboard/principal');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950 text-white">
      {/* Left Institutional Authority Banner */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-12 flex-col justify-between border-r border-slate-800">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs font-semibold">
            <Award className="w-4 h-4" /> Office of the Principal • Autonomous Governance
          </div>
          <div className="flex items-center gap-4 pt-2">
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-lg">
              <Image src="/images/logo.png" alt="Vignan Logo" width={54} height={54} className="object-contain" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Vignan Institute of Technology &amp; Science</h1>
              <p className="text-xs text-slate-400">Deshmukhi, Hyderabad — NAAC A+ Autonomous Campus</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 max-w-md">
          <h2 className="text-3xl font-extrabold leading-tight">
            Executive Academic, Placement &amp; Governance Command
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Real-time institutional telemetry across all departments, examination results, placement packages, financial compliance, multi-admin governance, and Principal approval workflows.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <Building2 className="w-4 h-4 text-amber-400 mb-1" />
              <p className="font-semibold">All Departments</p>
              <p className="text-slate-400 text-[11px]">Attendance, Pass Rate &amp; Risk</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
              <p className="font-semibold">Audit &amp; Approvals</p>
              <p className="text-slate-400 text-[11px]">Granular Multi-Admin PBAC</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">V-Connect 2.0 • Audited Executive Access Only</p>
      </div>

      {/* Right Principal Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition">
            <ArrowLeft className="w-4 h-4" /> Back to Campus Sign-In
          </Link>

          <Card className="bg-slate-900 border-slate-800 text-white shadow-2xl">
            <CardHeader>
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-2 border border-amber-500/30">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <CardTitle className="text-xl">Principal Portal Sign-In</CardTitle>
              <CardDescription className="text-slate-400 text-xs">
                Authenticate with your institutional Principal credentials. All sessions are strictly audited.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-xs">
                    {error}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="principal-email" className="text-xs text-slate-300">Principal Email ID</Label>
                  <Input
                    id="principal-email"
                    type="email"
                    required
                    placeholder="principal@vignan.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-950 border-slate-700 text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="principal-password" className="text-xs text-slate-300">Password</Label>
                  <div className="relative">
                    <Input
                      id="principal-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Enter Principal password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-slate-950 border-slate-700 text-white pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {loading ? 'Verifying Authority...' : 'Sign In to Principal Command'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
