'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bus, CreditCard, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function TransportPage() {
    return (
        <div className="max-w-3xl mx-auto py-12 px-4 space-y-6 text-center">
            <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center mx-auto">
                <Bus className="w-8 h-8" />
            </div>

            <div className="space-y-2">
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                    Campus Transit & Bus Pass System
                </h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-xl mx-auto">
                    In V-Connect 2.0, standalone transport allocation is unified with institutional Fee Administration.
                    Digital bus passes are automatically allocated upon verified clearance of campus bus transportation fees.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto pt-4">
                <Card className="border border-blue-200/50 dark:border-blue-900/30 hover:shadow-md transition">
                    <CardContent className="p-5 text-left space-y-3">
                        <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                            <Bus className="w-4 h-4" />
                            Digital Bus Pass
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                            View, verify, and print your active transit pass with QR code and driver contacts.
                        </p>
                        <Link href="/dashboard/student/bus-pass">
                            <Button size="sm" className="w-full gap-1.5 bg-blue-600 hover:bg-blue-700 text-xs">
                                View Bus Pass <ArrowRight className="w-3.5 h-3.5" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>

                <Card className="border border-emerald-200/50 dark:border-emerald-900/30 hover:shadow-md transition">
                    <CardContent className="p-5 text-left space-y-3">
                        <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm">
                            <CreditCard className="w-4 h-4" />
                            Fee Administration
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                            Manage fee structures, reconcile receipts, and trigger transit clearances.
                        </p>
                        <Link href="/dashboard/fee-admin">
                            <Button size="sm" variant="outline" className="w-full gap-1.5 text-xs">
                                Fee Administration <ArrowRight className="w-3.5 h-3.5" />
                            </Button>
                        </Link>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
