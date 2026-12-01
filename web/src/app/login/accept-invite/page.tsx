'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '@/lib/api';

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token') || '';

  const [invite, setInvite] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token.');
      setLoading(false);
      return;
    }
    api.get(`/auth/invitations/${token}`, { skipAuth: true })
      .then((res) => setInvite(res))
      .catch((err) => setError(err.message || 'Invalid or expired invitation'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await api.post('/auth/invitations/accept', { token, password, phone: phone || undefined }, { skipAuth: true });
      setDone(true);
      setTimeout(() => router.push('/login'), 2000);
    } catch (err: any) {
      setError(err.message || 'Activation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader>
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-2">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <CardTitle>Activate Administrator Account</CardTitle>
          <CardDescription>V-Connect 2.0 Secure Invitation Verification</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" /></div>
          ) : done ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <p className="font-bold">Account Activated!</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Redirecting you to login...</p>
            </div>
          ) : error && !invite ? (
            <div className="py-6 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
              <p className="text-sm text-red-600">{error}</p>
              <Link href="/login"><Button variant="outline" size="sm">Return to Login</Button></Link>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1">
                <p className="font-bold text-sm">{invite?.name}</p>
                <p className="text-[hsl(var(--muted-foreground))]">{invite?.email}</p>
                {invite?.responsibilityLabel && <Badge className="mt-1 text-[10px]">{invite.responsibilityLabel}</Badge>}
              </div>

              {error && <div className="p-2.5 rounded bg-red-50 text-red-700 border border-red-200">{error}</div>}

              <div>
                <label className="font-semibold block mb-1">Phone Number (optional)</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." />
              </div>
              <div>
                <label className="font-semibold block mb-1">Create Personal Password (min 8 chars)</label>
                <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div>
                <label className="font-semibold block mb-1">Confirm Password</label>
                <Input type="password" required value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
              </div>
              <Button type="submit" disabled={submitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null} Activate &amp; Sign In
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>}>
      <AcceptInviteContent />
    </Suspense>
  );
}
