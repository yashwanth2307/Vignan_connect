'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, Printer, Ticket, Calendar, FileText, CheckCircle2, ShieldCheck, QrCode } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '@/lib/api';

export default function StudentHallTicketsPage() {
    const [tickets, setTickets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewTicket, setViewTicket] = useState<any>(null);

    useEffect(() => {
        (async () => {
            try {
                const req = await api.get<any[]>('/exam/hall-tickets/my');
                setTickets(req || []);
            } catch (e) {
                console.error('Failed to load hall tickets:', e);
            }
            setLoading(false);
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

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                        Official Examination Hall Tickets
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Verified Autonomous Examination Cell hall tickets with registered subjects, schedules, and digital Controller validation.
                    </p>
                </div>
            </div>

            {tickets.length === 0 ? (
                <Card className="border-dashed">
                    <CardContent className="py-16 text-center text-[hsl(var(--muted-foreground))] space-y-3">
                        <Ticket className="w-12 h-12 mx-auto opacity-30 text-blue-500" />
                        <p className="text-base font-medium">No published examination hall tickets found.</p>
                        <p className="text-xs max-w-md mx-auto">
                            Hall tickets are published by the Examination Cell once semester examination sessions and student eligibility are locked.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {tickets.map((t, i) => (
                        <motion.div
                            key={t.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.08 }}
                        >
                            <Card className="hover:shadow-md transition-all border border-blue-200 dark:border-blue-900/60 overflow-hidden relative group">
                                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 to-indigo-600" />
                                <CardContent className="p-6 space-y-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900">
                                            <FileText className="w-5 h-5" />
                                        </div>
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                            <CheckCircle2 className="w-3 h-3" /> Published
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="font-bold text-lg text-gray-900 dark:text-gray-100">
                                            Semester {t.semester?.number} Examinations
                                        </h3>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                            Regulation: <span className="font-semibold text-gray-800 dark:text-gray-200">{t.student?.regulation?.code || t.semester?.regulation?.code || 'R22'}</span> | Department: <span className="font-semibold text-gray-800 dark:text-gray-200">{t.student?.department?.code}</span>
                                        </p>
                                    </div>

                                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 text-xs space-y-1.5 text-gray-600 dark:text-gray-400">
                                        <div className="flex justify-between">
                                            <span>Ticket No:</span>
                                            <span className="font-mono font-bold text-gray-900 dark:text-gray-100">{t.ticketNumber || `HT-${t.student?.rollNo}`}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Registered Subjects:</span>
                                            <span className="font-semibold text-blue-600 dark:text-blue-400">{t.subjects?.length || 0} Papers</span>
                                        </div>
                                        <div className="flex justify-between items-center text-[11px] text-[hsl(var(--muted-foreground))]">
                                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Issued</span>
                                            <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>

                                    <Button
                                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs h-9 shadow-sm"
                                        onClick={() => setViewTicket(t)}
                                    >
                                        <Printer className="w-3.5 h-3.5 mr-1.5" /> View & Print Hall Ticket
                                    </Button>
                                </CardContent>
                            </Card>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Complete Autonomous Print-Ready Hall Ticket Dialog */}
            <Dialog open={!!viewTicket} onOpenChange={(open: boolean) => !open && setViewTicket(null)}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white text-gray-900 p-0 border border-gray-300 shadow-2xl">
                    <DialogHeader className="p-4 border-b bg-gray-50 flex flex-row items-center justify-between no-print sticky top-0 z-10">
                        <DialogTitle className="text-gray-900 text-base font-semibold flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-blue-600" /> Official Autonomous Hall Ticket
                        </DialogTitle>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handlePrint}
                                className="no-print bg-blue-600 text-white hover:bg-blue-700 border-none px-4 h-8 text-xs font-medium"
                            >
                                <Printer className="w-3.5 h-3.5 mr-1.5" /> Print / Save as PDF
                            </Button>
                        </div>
                    </DialogHeader>

                    {/* Printable Section */}
                    <div className="p-8 print-section bg-white text-gray-900 font-sans" id="printable-hall-ticket">
                        {/* Header Area */}
                        <div className="border-b-2 border-gray-900 pb-4 mb-5">
                            <div className="flex items-center justify-between gap-4">
                                <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center">
                                    <div className="w-16 h-16 rounded-full border-2 border-blue-900 flex flex-col items-center justify-center font-serif text-blue-900 font-bold text-center leading-none p-1">
                                        <span className="text-[10px] tracking-widest">VGNT</span>
                                        <span className="text-[7px] mt-0.5">ESTD 1999</span>
                                    </div>
                                </div>
                                <div className="text-center flex-1">
                                    <h1 className="text-xl font-extrabold uppercase tracking-tight text-gray-900 font-serif">
                                        {viewTicket?.examConfig?.institutionName || 'Vignan Institute of Technology and Science'}
                                    </h1>
                                    <p className="text-xs font-semibold text-gray-700 mt-0.5">
                                        {viewTicket?.examConfig?.autonomousNotice || '(An Autonomous Institution - Accredited by NAAC with A+ Grade, Approved by AICTE, Affiliated to JNTUH)'}
                                    </p>
                                    <p className="text-[11px] text-gray-600 mt-0.5">
                                        Deshmukhi (V), Pochampally (M), Yadadri Bhuvanagiri Dist., Telangana - 508284
                                    </p>
                                    <div className="inline-block bg-blue-900 text-white px-5 py-0.5 rounded mt-2 font-bold tracking-widest text-xs uppercase shadow-sm">
                                        EXAMINATION HALL TICKET — {viewTicket?.examConfig?.academicYear || '2024-2025'}
                                    </div>
                                </div>
                                <div className="w-24 h-28 border-2 border-gray-400 flex flex-col items-center justify-center bg-gray-50 rounded overflow-hidden flex-shrink-0">
                                    {viewTicket?.student?.photoUrl ? (
                                        <img src={viewTicket.student.photoUrl} alt="Student" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="text-center p-1 text-[9px] text-gray-500 font-medium">
                                            PASSPORT<br />PHOTO<br />HERE
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Student Details Grid */}
                        <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 mb-6 text-xs border border-gray-300 p-3.5 bg-gray-50/50 rounded">
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Hall Ticket Number:</span>
                                <span className="uppercase font-mono font-bold text-blue-900 text-sm">
                                    {viewTicket?.ticketNumber || `HT-${viewTicket?.student?.rollNo}`}
                                </span>
                            </div>
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Course / Branch:</span>
                                <span className="uppercase font-semibold text-gray-900">
                                    B.Tech / {viewTicket?.student?.department?.code || 'CSE'} ({viewTicket?.student?.department?.name || 'Computer Science & Engineering'})
                                </span>
                            </div>
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Student Name:</span>
                                <span className="uppercase font-bold text-gray-900">
                                    {viewTicket?.student?.user?.name || 'STUDENT NAME'}
                                </span>
                            </div>
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Academic Regulation:</span>
                                <span className="uppercase font-semibold text-gray-900">
                                    {viewTicket?.student?.regulation?.code || viewTicket?.semester?.regulation?.code || 'R22'} (Autonomous)
                                </span>
                            </div>
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Father's Name:</span>
                                <span className="uppercase text-gray-900">
                                    {viewTicket?.student?.fatherName || 'NOT REGISTERED'}
                                </span>
                            </div>
                            <div className="flex">
                                <span className="font-bold w-36 text-gray-700">Semester / Year:</span>
                                <span className="uppercase font-semibold text-gray-900">
                                    Semester {viewTicket?.semester?.number} / Year {Math.ceil((viewTicket?.semester?.number || 1) / 2)}
                                </span>
                            </div>
                            <div className="col-span-2 flex border-t border-gray-200 pt-2 mt-1">
                                <span className="font-bold w-36 text-gray-700">Examination Centre:</span>
                                <span className="text-gray-900 font-medium">
                                    {viewTicket?.examCenter || viewTicket?.examConfig?.examCenter || 'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad'}
                                </span>
                            </div>
                        </div>

                        {/* Subjects Appearing Table */}
                        <div className="mb-6">
                            <h3 className="font-bold text-xs uppercase tracking-wider mb-2 text-gray-900 flex items-center justify-between">
                                <span>Course / Subjects Appearing</span>
                                <span className="text-[10px] text-gray-500 font-normal">Session Timings: FN = 09:30 AM - 12:30 PM | AN = 02:00 PM - 05:00 PM</span>
                            </h3>
                            <table className="w-full border-collapse border border-gray-800 text-xs">
                                <thead>
                                    <tr className="bg-gray-100 border-b border-gray-800 font-bold text-gray-900">
                                        <th className="border border-gray-800 px-2.5 py-1.5 text-center w-10">S.No</th>
                                        <th className="border border-gray-800 px-3 py-1.5 text-left w-28">Subject Code</th>
                                        <th className="border border-gray-800 px-3 py-1.5 text-left">Subject Title</th>
                                        <th className="border border-gray-800 px-3 py-1.5 text-center w-36">Exam Date & Session</th>
                                        <th className="border border-gray-800 px-3 py-1.5 text-center w-32">Invigilator Sign</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(viewTicket?.subjects || []).map((sub: any, idx: number) => (
                                        <tr key={idx} className="border-b border-gray-400">
                                            <td className="border border-gray-800 px-2 py-2 text-center font-medium">{idx + 1}</td>
                                            <td className="border border-gray-800 px-3 py-2 font-mono font-bold text-gray-900">{sub.subjectCode}</td>
                                            <td className="border border-gray-800 px-3 py-2 font-medium">{sub.subjectName}</td>
                                            <td className="border border-gray-800 px-2 py-2 text-center">
                                                <div className="font-semibold text-gray-900">
                                                    {sub.date ? new Date(sub.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'As Scheduled'}
                                                </div>
                                                <div className="text-[10px] text-gray-600">{sub.slot || 'FN'} ({sub.timeString || '09:30 AM - 12:30 PM'})</div>
                                            </td>
                                            <td className="border border-gray-800 px-2 py-2 text-center bg-gray-50/50"></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Signatures & Institutional Seal */}
                        <div className="flex justify-between items-end mt-10 pt-4 px-2">
                            <div className="text-center w-40">
                                <div className="h-14 flex items-end justify-center mb-1">
                                    <div className="w-28 border-b border-dashed border-gray-400 text-[10px] text-gray-400 italic">Candidate Sign</div>
                                </div>
                                <div className="border-t-2 border-gray-800 pt-1 font-bold text-[11px] text-gray-800">
                                    Signature of Candidate
                                </div>
                            </div>

                            <div className="text-center w-44">
                                <div className="h-14 flex items-center justify-center mb-1">
                                    {viewTicket?.examConfig?.institutionSealUrl ? (
                                        <img src={viewTicket.examConfig.institutionSealUrl} alt="Seal" className="h-12 object-contain" />
                                    ) : (
                                        <div className="w-14 h-14 rounded-full border border-blue-900 flex flex-col items-center justify-center text-[7px] text-blue-900 font-bold text-center leading-tight">
                                            <span>AUTONOMOUS</span>
                                            <span>EXAM CELL</span>
                                            <span>VGNT</span>
                                        </div>
                                    )}
                                </div>
                                <div className="border-t-2 border-gray-800 pt-1 font-bold text-[11px] text-gray-800">
                                    Institutional Seal
                                </div>
                            </div>

                            <div className="text-center w-48">
                                <div className="h-14 flex flex-col items-center justify-center mb-1">
                                    {viewTicket?.examConfig?.controllerSignatureUrl ? (
                                        <img src={viewTicket.examConfig.controllerSignatureUrl} alt="Controller Signature" className="h-12 object-contain" />
                                    ) : viewTicket?.examConfig?.controllerName ? (
                                        <div className="font-serif text-blue-950 font-bold text-xs tracking-wide text-center">
                                            <div>{viewTicket.examConfig.controllerName}</div>
                                            <div className="text-[9px] font-normal text-gray-500">Digitally Authorised (No Physical Image)</div>
                                        </div>
                                    ) : (
                                        <div className="text-[10px] text-amber-700 font-semibold text-center">
                                            Authorisation Pending Signature Configuration
                                        </div>
                                    )}
                                </div>
                                <div className="border-t-2 border-gray-800 pt-1 font-bold text-[11px] text-gray-800">
                                    Controller of Examinations
                                </div>
                            </div>
                        </div>

                        {/* QR Verification Barcode & Instructions */}
                        <div className="mt-8 pt-3 border-t border-gray-300 flex items-start gap-4">
                            <div className="p-2 border border-gray-300 rounded bg-gray-50 flex flex-col items-center flex-shrink-0">
                                <QrCode className="w-12 h-12 text-gray-800" />
                                <span className="text-[8px] font-mono text-gray-600 mt-1 uppercase">VERIFIED SECURE</span>
                            </div>
                            <div className="text-[9.5px] text-gray-600 space-y-1 leading-relaxed flex-1">
                                <p className="font-bold text-gray-900 uppercase tracking-wide">Instructions to Candidate:</p>
                                <ol className="list-decimal pl-4 space-y-0.5">
                                    <li>Candidate must produce this original Hall Ticket along with valid Institute Photo ID Card to gain admission into the examination hall.</li>
                                    <li>Candidates must occupy allotted seats at least 15 minutes prior to the commencement of the exam. No candidate will be admitted 15 minutes after start.</li>
                                    <li>Electronic devices, smartphones, smartwatches, and programmable calculators are strictly prohibited in the exam hall.</li>
                                    <li>Any malpractice, possession of unauthorized material, or impersonation will lead to cancellation of all examinations and disciplinary referral.</li>
                                </ol>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <style dangerouslySetInnerHTML={{__html: `
                @media print {
                    .no-print { display: none !important; }
                    body { visibility: hidden; background: white !important; }
                    .print-section { 
                        visibility: visible; 
                        position: absolute; 
                        left: 0; 
                        top: 0; 
                        width: 100% !important;
                        padding: 10mm 15mm !important;
                        margin: 0 !important;
                        color: black !important;
                        background: white !important;
                    }
                }
            `}} />
        </div>
    );
}
