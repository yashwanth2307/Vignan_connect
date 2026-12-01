'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Download, Ticket, Calendar, FileText, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { jsPDF } from 'jspdf';
import api from '@/lib/api';

async function loadImageAsDataUrl(src?: string | null): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
    if (!src) return null;
    try {
        const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');
        const resolved = src.startsWith('/uploads') ? `${backendOrigin}${src}` : src;
        if (resolved.startsWith('data:image/')) {
            return {
                dataUrl: resolved,
                format: resolved.includes('image/png') ? 'PNG' : 'JPEG',
            };
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Image load failed'));
            img.src = resolved;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 200;
        canvas.height = img.naturalHeight || 240;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), format: 'JPEG' };
    } catch {
        return null;
    }
}

export default function StudentHallTicketsPage() {
    const [tickets, setTickets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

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

    const downloadHallTicketPdf = async (t: any) => {
        setDownloadingId(t.id);
        try {
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const margin = 14;

            // Outer border
            doc.setDrawColor(30, 58, 138);
            doc.setLineWidth(0.8);
            doc.rect(8, 8, pageW - 16, 281);
            doc.setLineWidth(0.3);
            doc.rect(10, 10, pageW - 20, 277);

            // College Header
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(17, 24, 39);
            doc.text(
                (t.examConfig?.institutionName || 'VIGNAN INSTITUTE OF TECHNOLOGY AND SCIENCE').toUpperCase(),
                pageW / 2,
                19,
                { align: 'center' },
            );

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(75, 85, 99);
            doc.text(
                t.examConfig?.autonomousNotice || '(An Autonomous Institution • Accredited by NAAC with A+ Grade • Affiliated to JNTUH)',
                pageW / 2,
                24,
                { align: 'center' },
            );
            doc.text('Deshmukhi (V), Pochampally (M), Yadadri Bhuvanagiri Dist., Telangana - 508284', pageW / 2, 28.5, { align: 'center' });

            // Title Ribbon
            doc.setFillColor(30, 58, 138);
            doc.rect(margin, 32, pageW - margin * 2, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            const yearNum = t.student?.currentYear || Math.ceil((t.semester?.number || 1) / 2);
            doc.text(
                `EXAMINATION HALL TICKET — B.TECH YEAR ${yearNum} / SEMESTER ${t.semester?.number || 1} (${t.examConfig?.academicYear || '2026-2027'})`,
                pageW / 2,
                37.5,
                { align: 'center' },
            );

            // Profile Photo Box (top-right inside details area)
            const photoX = pageW - margin - 28;
            const photoY = 44;
            const photoW = 28;
            const photoH = 34;
            doc.setDrawColor(100, 116, 139);
            doc.rect(photoX, photoY, photoW, photoH);
            const photoImg = await loadImageAsDataUrl(t.student?.photoUrl);
            if (photoImg) {
                doc.addImage(photoImg.dataUrl, photoImg.format, photoX + 0.5, photoY + 0.5, photoW - 1, photoH - 1);
            } else {
                doc.setFontSize(7.5);
                doc.setTextColor(100, 116, 139);
                doc.text('STUDENT\nPHOTO', photoX + photoW / 2, photoY + photoH / 2 - 2, { align: 'center' });
            }

            // Student Info Block (left of photo)
            const infoRows: Array<[string, string]> = [
                ['Hall Ticket No:', t.ticketNumber || `HT-${t.student?.rollNo || ''}`],
                ['Roll Number:', t.student?.rollNo || '—'],
                ['Student Name:', (t.student?.user?.name || 'STUDENT').toUpperCase()],
                ['Father Name:', (t.student?.fatherName || 'NOT REGISTERED').toUpperCase()],
                ['Branch / Dept:', `${t.student?.department?.code || 'CSE'} — ${t.student?.department?.name || 'Engineering'}`],
                ['Year / Semester:', `Year ${yearNum} • Semester ${t.semester?.number || 1} (Sec ${t.student?.section?.name || 'A'})`],
                ['Regulation:', `${t.student?.regulation?.code || t.semester?.regulation?.code || 'R22'} (Autonomous)`],
                ['Exam Centre:', t.examCenter || t.examConfig?.examCenter || 'VITS Autonomous Examination Center'],
            ];

            let y = 46;
            const labelX = margin;
            const valueX = margin + 33;
            for (const [label, val] of infoRows) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8.8);
                doc.setTextColor(55, 65, 81);
                doc.text(label, labelX, y);
                doc.setFont('helvetica', label === 'Hall Ticket No:' || label === 'Student Name:' ? 'bold' : 'normal');
                doc.setTextColor(17, 24, 39);
                const maxLineW = (label === 'Exam Centre:' ? pageW - margin - valueX : photoX - valueX - 4);
                const lines = doc.splitTextToSize(String(val), maxLineW);
                doc.text(lines[0] || '', valueX, y);
                y += 5.2;
            }

            y = Math.max(y + 4, photoY + photoH + 6);

            // Registered Subjects & Examination Timetable Header
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(17, 24, 39);
            doc.text('REGISTERED SEMESTER SUBJECTS & EXAMINATION TIMETABLE', margin, y);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(107, 114, 128);
            doc.text('FN: 09:30 AM - 12:30 PM | AN: 02:00 PM - 05:00 PM', pageW - margin, y, { align: 'right' });

            y += 3;

            // Table Header
            const cols = [
                { title: 'S.No', w: 11 },
                { title: 'Code', w: 24 },
                { title: 'Subject Name', w: 73 },
                { title: 'Exam Date', w: 28 },
                { title: 'Slot & Time', w: 28 },
                { title: 'Invigilator', w: 18 },
            ];
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(51, 65, 85);
            doc.rect(margin, y, pageW - margin * 2, 7.5, 'FD');

            let cx = margin;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(17, 24, 39);
            for (const col of cols) {
                doc.text(col.title, cx + 2, y + 5);
                cx += col.w;
                if (cx < pageW - margin) doc.line(cx, y, cx, y + 7.5);
            }
            y += 7.5;

            const subjects = t.subjects || [];
            if (subjects.length === 0) {
                doc.rect(margin, y, pageW - margin * 2, 10);
                doc.setFont('helvetica', 'italic');
                doc.text('No subjects mapped for this semester yet.', margin + 4, y + 6.5);
                y += 10;
            } else {
                for (let idx = 0; idx < subjects.length; idx++) {
                    const sub = subjects[idx];
                    const rowH = 8.5;
                    if (y + rowH > 245) {
                        doc.addPage();
                        y = 20;
                    }
                    doc.setDrawColor(148, 163, 184);
                    doc.rect(margin, y, pageW - margin * 2, rowH);

                    const dateLabel = sub.date
                        ? new Date(sub.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                        : 'As Notified';
                    const slotLabel = sub.slot === 'AN' ? 'AN (02:00 PM)' : 'FN (09:30 AM)';
                    const cells = [
                        String(idx + 1),
                        String(sub.subjectCode || '—'),
                        String(sub.subjectName || '—').slice(0, 42),
                        dateLabel,
                        slotLabel,
                        '',
                    ];

                    let cellX = margin;
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(7.8);
                    doc.setTextColor(17, 24, 39);
                    for (let c = 0; c < cols.length; c++) {
                        if (c === 1) doc.setFont('helvetica', 'bold');
                        else doc.setFont('helvetica', 'normal');
                        doc.text(cells[c], cellX + 1.8, y + 5.5);
                        cellX += cols[c].w;
                        if (cellX < pageW - margin) doc.line(cellX, y, cellX, y + rowH);
                    }
                    y += rowH;
                }
            }

            // Signatures Area
            const signY = Math.max(y + 18, 232);
            doc.setDrawColor(51, 65, 85);
            doc.line(margin, signY, margin + 46, signY);
            doc.line(pageW / 2 - 22, signY, pageW / 2 + 22, signY);
            doc.line(pageW - margin - 52, signY, pageW - margin, signY);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.2);
            doc.setTextColor(31, 41, 55);
            doc.text('Signature of Candidate', margin + 23, signY + 4.5, { align: 'center' });
            doc.text('Institutional Seal', pageW / 2, signY + 4.5, { align: 'center' });
            doc.text('Controller of Examinations', pageW - margin - 26, signY + 4.5, { align: 'center' });

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(30, 58, 138);
            doc.text(
                t.examConfig?.controllerName || 'Controller of Examinations (Verified Digital Issue)',
                pageW - margin - 26,
                signY - 3,
                { align: 'center' },
            );

            // Instructions Footer
            const instY = signY + 12;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(17, 24, 39);
            doc.text('INSTRUCTIONS TO CANDIDATE:', margin, instY);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.2);
            doc.setTextColor(75, 85, 99);
            doc.text(
                [
                    '1. Produce this Hall Ticket along with valid College Photo Identity Card at the examination hall.',
                    '2. Report 15 minutes before exam start. Electronic gadgets, smartwatches, and phones are prohibited.',
                    '3. Issued electronically by Vignan Institute of Technology and Science Examination Cell.',
                ],
                margin,
                instY + 4.2,
            );

            const roll = t.student?.rollNo || 'Student';
            const semNo = t.semester?.number || 1;
            doc.save(`HallTicket_${roll}_Sem${semNo}.pdf`);
        } catch (err: any) {
            alert(err?.message || 'Failed to generate Hall Ticket PDF');
        }
        setDownloadingId(null);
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
            <div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                    Examination Hall Tickets (PDF Download)
                </h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    Download your official Examination Hall Ticket in PDF format including your name, profile photo, semester subjects, and exam timetable.
                </p>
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
                                            <CheckCircle2 className="w-3 h-3" /> PDF Ready
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="font-bold text-lg text-gray-900 dark:text-gray-100">
                                            Year {t.student?.currentYear || Math.ceil((t.semester?.number || 1) / 2)} • Semester {t.semester?.number}
                                        </h3>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                            {t.student?.user?.name} • {t.student?.department?.code} ({t.student?.regulation?.code || t.semester?.regulation?.code || 'R22'})
                                        </p>
                                    </div>

                                    <div className="pt-2 border-t border-gray-100 dark:border-gray-800 text-xs space-y-1.5 text-gray-600 dark:text-gray-400">
                                        <div className="flex justify-between">
                                            <span>Ticket No:</span>
                                            <span className="font-mono font-bold text-gray-900 dark:text-gray-100">{t.ticketNumber || `HT-${t.student?.rollNo}`}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Subjects &amp; Timetable:</span>
                                            <span className="font-semibold text-blue-600 dark:text-blue-400">{t.subjects?.length || 0} Papers</span>
                                        </div>
                                        <div className="flex justify-between items-center text-[11px] text-[hsl(var(--muted-foreground))]">
                                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Issued</span>
                                            <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>

                                    <Button
                                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs h-9 shadow-sm"
                                        onClick={() => downloadHallTicketPdf(t)}
                                        disabled={downloadingId === t.id}
                                    >
                                        {downloadingId === t.id ? (
                                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                        ) : (
                                            <Download className="w-3.5 h-3.5 mr-1.5" />
                                        )}
                                        Download Hall Ticket (.PDF)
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
