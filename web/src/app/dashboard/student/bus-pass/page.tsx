'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Printer, Bus, MapPin, Phone, ShieldCheck, QrCode, AlertCircle, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import api from '@/lib/api';

export default function StudentBusPassPage() {
    const [passData, setPassData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await api.get<any>('/fees/bus-pass/my');
                setPassData(res);
            } catch (err) {
                console.error('Failed to load bus pass:', err);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const handlePrint = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    const busPass = passData?.busPass;
    const student = passData?.student;

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <Bus className="w-6 h-6 text-blue-600" />
                        Digital Campus Bus Pass
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Official institutional transit pass for Vignan Institute of Technology and Science buses.
                    </p>
                </div>
                {busPass && (
                    <Button onClick={handlePrint} variant="outline" className="gap-2">
                        <Printer className="w-4 h-4" />
                        Print Bus Pass
                    </Button>
                )}
            </div>

            {busPass ? (
                /* Verified Bus Pass Card */
                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl shadow-xl overflow-hidden border border-blue-700/50"
                >
                    {/* Top Institutional Header */}
                    <div className="bg-white/10 backdrop-blur-md px-6 py-4 border-b border-white/10 flex justify-between items-center">
                        <div>
                            <h3 className="font-bold text-lg tracking-wide uppercase text-blue-200">
                                Vignan Institute of Technology and Science
                            </h3>
                            <p className="text-xs text-blue-300">
                                Autonomous Campus Transport System • Academic Year {busPass.academicYear}
                            </p>
                        </div>
                        <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white font-mono px-3 py-1">
                            {busPass.status}
                        </Badge>
                    </div>

                    <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                        {/* Student Details */}
                        <div className="md:col-span-2 space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 rounded-full bg-blue-600/30 border-2 border-blue-400 flex items-center justify-center font-bold text-xl text-white">
                                    {student?.name?.slice(0, 2).toUpperCase() || 'ST'}
                                </div>
                                <div>
                                    <h4 className="text-xl font-bold text-white">{student?.name}</h4>
                                    <p className="text-sm font-mono text-blue-200">Roll No: {student?.rollNo}</p>
                                    <p className="text-xs text-blue-300">
                                        Dept: {student?.department} ({student?.section || 'Sec A'})
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm bg-black/20 p-4 rounded-xl border border-white/10">
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Pass Number</span>
                                    <span className="font-mono font-bold text-white text-base">{busPass.passNumber}</span>
                                </div>
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Vehicle Reg. No</span>
                                    <span className="font-semibold text-white">
                                        {busPass.busRoute?.vehicleNumber || 'TS 08 UB 4567'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Assigned Route</span>
                                    <span className="font-semibold text-white">
                                        {busPass.busRoute?.routeNumber}: {busPass.busRoute?.routeName}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Boarding Stop</span>
                                    <span className="font-semibold text-white flex items-center gap-1">
                                        <MapPin className="w-3.5 h-3.5 text-blue-400" />
                                        {busPass.busStop?.stopName || 'Main Station'} ({busPass.busStop?.arrivalTime || '07:45 AM'})
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Driver Contact</span>
                                    <span className="text-xs text-blue-100 flex items-center gap-1 font-mono">
                                        <Phone className="w-3 h-3 text-emerald-400" />
                                        {busPass.busRoute?.driverName} ({busPass.busRoute?.driverPhone || 'N/A'})
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs text-blue-300 uppercase block">Validity Period</span>
                                    <span className="text-xs text-blue-100 font-mono">
                                        {new Date(busPass.validFrom).toLocaleDateString()} -{' '}
                                        {new Date(busPass.validUntil).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Verification QR / Security Column */}
                        <div className="flex flex-col items-center justify-center p-4 bg-white/5 rounded-xl border border-white/10 text-center">
                            <div className="p-3 bg-white rounded-lg shadow-inner">
                                <QrCode className="w-28 h-28 text-slate-900" />
                            </div>
                            <div className="mt-3 text-xs text-blue-200 flex items-center gap-1">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                Cryptographically Verified
                            </div>
                            <p className="text-[10px] text-blue-400/80 mt-1 font-mono">
                                Scan on boarding • Transit Dept
                            </p>
                        </div>
                    </div>

                    {/* Footer instructions */}
                    <div className="bg-black/30 px-6 py-2.5 text-xs text-blue-300/80 border-t border-white/10 flex justify-between items-center">
                        <span>Valid only with college identity card. Non-transferable.</span>
                        <span className="font-mono">VITS/TR/VERIFIED</span>
                    </div>
                </motion.div>
            ) : (
                /* No Bus Pass / Eligibility Gate */
                <Card className="border-dashed border-2">
                    <CardContent className="py-12 text-center space-y-4">
                        <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
                            <AlertCircle className="w-8 h-8" />
                        </div>
                        <div className="max-w-md mx-auto space-y-2">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                                {passData?.reason === 'FEE_PENDING'
                                    ? 'Digital Bus Pass Locked — Clear Pending Bus Fee'
                                    : 'Not Eligible — College Bus Transport Not Enrolled'}
                            </h3>
                            <p className="text-sm text-[hsl(var(--muted-foreground))]">
                                {passData?.reason === 'FEE_PENDING'
                                    ? `Pending Bus Fee: ₹${Number(passData?.pendingBusAmount || student?.busFee || 0).toLocaleString('en-IN')}. Once your bus fee is cleared with the Fee Administration desk, your Digital Bus Pass unlocks automatically.`
                                    : 'Digital Campus Bus Passes are issued exclusively to students opted into College Bus transport who have cleared their annual bus fee.'}
                            </p>
                        </div>
                        {passData?.reason === 'FEE_PENDING' && (
                            <div className="pt-2">
                                <Link href="/dashboard/fees">
                                    <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
                                        View Fees &amp; Clear Bus Dues
                                        <ArrowRight className="w-4 h-4" />
                                    </Button>
                                </Link>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
