'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Home, CreditCard, ArrowRight, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export default function HostelPage() {
    return (
        <div className="max-w-3xl mx-auto py-12 px-4 space-y-6 text-center">
            <div className="w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center mx-auto">
                <Home className="w-8 h-8" />
            </div>

            <div className="space-y-2">
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                    Hostel & Residential Operations
                </h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-xl mx-auto">
                    Hostel allocations and fee dues have been consolidated into Institutional Administration and Fee Management.
                    Hostel fees, room dues, and clearance receipts are managed directly through Fee Administration.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto pt-4">
                <Card className="border border-indigo-200/50 dark:border-indigo-900/30 hover:shadow-md transition">
                    <CardContent className="p-5 text-left space-y-3">
                        <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm">
                            <CreditCard className="w-4 h-4" />
                            Fee Management & Dues
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                            Check hostel fee receipts, pending installments, and payment balances.
                        </p>
                        <Link href="/dashboard/fees">
                            <Button size="sm" className="w-full gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-xs">
                                View Fee Dues <ArrowRight className="w-3.5 h-3.5" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/50 dark:border-slate-800 hover:shadow-md transition">
                    <CardContent className="p-5 text-left space-y-3">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm">
                            <ShieldCheck className="w-4 h-4" />
                            Campus Administration
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                            General administrative records, student requests, and campus bonafide.
                        </p>
                        <Link href="/dashboard/admin">
                            <Button size="sm" variant="outline" className="w-full gap-1.5 text-xs">
                                Admin Dashboard <ArrowRight className="w-3.5 h-3.5" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
