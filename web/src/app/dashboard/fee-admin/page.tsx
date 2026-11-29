'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
    CreditCard,
    DollarSign,
    Users,
    Clock,
    Plus,
    Search,
    CheckCircle2,
    AlertCircle,
    FileSpreadsheet,
    Receipt,
    Bus,
    Loader2,
    Filter,
} from 'lucide-react';
import api from '@/lib/api';

export default function FeeAdminDashboard() {
    const [overview, setOverview] = useState<any>(null);
    const [dues, setDues] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [structures, setStructures] = useState<any[]>([]);
    const [staffList, setStaffList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    // Modal state for adding fee staff account
    const [showStaffModal, setShowStaffModal] = useState(false);
    const [staffForm, setStaffForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
    });
    const [submittingStaff, setSubmittingStaff] = useState(false);

    // Modal state for recording payment
    const [showRecordModal, setShowRecordModal] = useState(false);
    const [recordForm, setRecordForm] = useState({
        studentId: '',
        amountPaid: '',
        paymentMode: 'ONLINE',
        feeStructureId: '',
        transactionRef: '',
    });
    const [submittingPayment, setSubmittingPayment] = useState(false);

    // Modal state for creating structure
    const [showStructureModal, setShowStructureModal] = useState(false);
    const [structureForm, setStructureForm] = useState({
        name: '',
        academicYear: '2026-2027',
        category: 'TUITION',
        totalAmount: '',
        installmentsCount: 2,
    });
    const [submittingStructure, setSubmittingStructure] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [overviewRes, duesRes, paymentsRes, structuresRes, staffRes] = await Promise.all([
                api.get<any>('/fees/admin/overview').catch(() => null),
                api.get<any[]>('/fees/admin/dues').catch(() => []),
                api.get<any[]>('/fees/admin/payments').catch(() => []),
                api.get<any[]>('/fees/structures').catch(() => []),
                api.get<any[]>('/users?role=FEE_ADMIN').catch(() => []),
            ]);

            setOverview(overviewRes);
            setDues(duesRes || []);
            setPayments(paymentsRes || []);
            setStructures(structuresRes || []);
            setStaffList(staffRes || []);
        } catch (err) {
            console.error('Failed to load fee admin data:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingStaff(true);
            await api.post('/users/staff', {
                name: staffForm.name,
                email: staffForm.email,
                phone: staffForm.phone || undefined,
                role: 'FEE_ADMIN',
                password: staffForm.password || undefined,
            });
            setShowStaffModal(false);
            setStaffForm({ name: '', email: '', phone: '', password: '' });
            await loadData();
            alert('New Fee Management account created successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to create Fee Admin account');
        } finally {
            setSubmittingStaff(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingPayment(true);
            await api.post('/fees/pay', {
                studentId: recordForm.studentId,
                amountPaid: Number(recordForm.amountPaid),
                paymentMode: recordForm.paymentMode,
                feeStructureId: recordForm.feeStructureId || undefined,
                transactionRef: recordForm.transactionRef || undefined,
            });
            setShowRecordModal(false);
            setRecordForm({
                studentId: '',
                amountPaid: '',
                paymentMode: 'ONLINE',
                feeStructureId: '',
                transactionRef: '',
            });
            await loadData();
            alert('Payment recorded successfully! Ledger and receipts updated.');
        } catch (err: any) {
            alert(err.message || 'Failed to record payment');
        } finally {
            setSubmittingPayment(false);
        }
    };

    const handleCreateStructure = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingStructure(true);
            const total = Number(structureForm.totalAmount);
            const instCount = Math.max(1, structureForm.installmentsCount);
            const perInst = Math.round(total / instCount);

            const installments = [];
            for (let i = 1; i <= instCount; i++) {
                const dueDate = new Date();
                dueDate.setMonth(dueDate.getMonth() + i * 3);
                installments.push({
                    installmentNumber: i,
                    dueDate,
                    amount: i === instCount ? total - perInst * (instCount - 1) : perInst,
                    lateFinePerDay: 50,
                });
            }

            await api.post('/fees/structures', {
                name: structureForm.name,
                academicYear: structureForm.academicYear,
                category: structureForm.category,
                totalAmount: total,
                installments,
            });

            setShowStructureModal(false);
            setStructureForm({
                name: '',
                academicYear: '2026-2027',
                category: 'TUITION',
                totalAmount: '',
                installmentsCount: 2,
            });
            await loadData();
            alert('Fee structure configured successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to create fee structure');
        } finally {
            setSubmittingStructure(false);
        }
    };

    const handleActivateBusPass = async (studentId: string) => {
        try {
            await api.post(`/fees/bus-pass/activate/${studentId}`, {
                academicYear: '2026-2027',
            });
            alert('Bus Pass successfully activated for this student!');
            await loadData();
        } catch (err: any) {
            alert(err.message || 'Failed to activate bus pass');
        }
    };

    const filteredDues = dues.filter((d) => {
        const matchesSearch =
            !searchQuery ||
            d.student?.rollNo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            d.student?.user?.name?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = !statusFilter || d.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    if (loading) {
        return (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <CreditCard className="w-6 h-6 text-blue-600" />
                        Institutional Fee Administration
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Autonomous financial control, collection reconciliation, student dues ledgers, and transit pass clearance.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <Button onClick={() => setShowRecordModal(true)} className="gap-2 bg-blue-600 hover:bg-blue-700">
                        <Receipt className="w-4 h-4" />
                        Record Fee Payment
                    </Button>
                    <Button onClick={() => setShowStructureModal(true)} variant="outline" className="gap-2">
                        <Plus className="w-4 h-4" />
                        New Fee Structure
                    </Button>
                    <Button onClick={() => setShowStaffModal(true)} variant="outline" className="gap-2 border-indigo-300 text-indigo-700 dark:text-indigo-300">
                        <Users className="w-4 h-4" />
                        Add Fee Staff Account
                    </Button>
                </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border border-blue-200/50 dark:border-blue-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                            <DollarSign className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Total Fees Collected
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 font-mono">
                                ₹{(overview?.totalCollected || 0).toLocaleString()}
                            </h3>
                            <p className="text-xs text-emerald-600 mt-0.5">Verified Institutional Revenue</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-amber-200/50 dark:border-amber-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
                            <Clock className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Total Pending Dues
                            </p>
                            <h3 className="text-2xl font-bold text-amber-600 font-mono">
                                ₹{(overview?.totalDues || 0).toLocaleString()}
                            </h3>
                            <p className="text-xs text-amber-600/80 mt-0.5">Across All Batches & Streams</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-emerald-200/50 dark:border-emerald-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                            <Users className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Fully Paid Students
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {overview?.paidStudentsCount || 0}
                            </h3>
                            <p className="text-xs text-emerald-600 mt-0.5">No Clearance Restrictions</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-purple-200/50 dark:border-purple-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center shrink-0">
                            <Receipt className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Verified Receipts
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {overview?.recentTransactionsCount || 0}
                            </h3>
                            <p className="text-xs text-purple-600 mt-0.5">Total System Receipts</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Navigation Tabs */}
            <Tabs defaultValue="dues" className="space-y-4">
                <TabsList className="bg-[hsl(var(--muted))] p-1 rounded-xl">
                    <TabsTrigger value="dues" className="gap-2">
                        <Users className="w-4 h-4" />
                        Student Dues Ledgers ({dues.length})
                    </TabsTrigger>
                    <TabsTrigger value="payments" className="gap-2">
                        <Receipt className="w-4 h-4" />
                        Payment Reconciliation ({payments.length})
                    </TabsTrigger>
                    <TabsTrigger value="structures" className="gap-2">
                        <FileSpreadsheet className="w-4 h-4" />
                        Fee Structures ({structures.length})
                    </TabsTrigger>
                    <TabsTrigger value="staff" className="gap-2">
                        <Users className="w-4 h-4" />
                        Fee Staff Accounts ({staffList.length})
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: Student Dues Ledgers */}
                <TabsContent value="dues" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <CardTitle className="text-lg font-bold">Student Dues Ledger</CardTitle>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Filter balances by student roll number, clearance status, or department.
                                </p>
                            </div>
                            <div className="flex items-center gap-3 w-full sm:w-auto">
                                <div className="relative flex-1 sm:w-64">
                                    <Search className="w-4 h-4 absolute left-3 top-3 text-[hsl(var(--muted-foreground))]" />
                                    <Input
                                        placeholder="Search roll no or name..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-9 h-9"
                                    />
                                </div>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="h-9 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="DUE">DUE</option>
                                    <option value="PARTIAL">PARTIAL</option>
                                    <option value="PAID">PAID</option>
                                </select>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] text-xs uppercase font-medium">
                                        <tr>
                                            <th className="px-4 py-3">Student / Roll No</th>
                                            <th className="px-4 py-3">Department</th>
                                            <th className="px-4 py-3">Academic Year</th>
                                            <th className="px-4 py-3 text-right">Total Fee</th>
                                            <th className="px-4 py-3 text-right">Amount Paid</th>
                                            <th className="px-4 py-3 text-right">Balance Due</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                            <th className="px-4 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[hsl(var(--border))]">
                                        {filteredDues.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="text-center py-8 text-[hsl(var(--muted-foreground))]">
                                                    No student dues records found matching criteria.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredDues.map((due) => (
                                                <tr key={due.id} className="hover:bg-[hsl(var(--muted)/0.5)]">
                                                    <td className="px-4 py-3">
                                                        <div className="font-semibold text-gray-900 dark:text-gray-100">
                                                            {due.student?.user?.name || 'N/A'}
                                                        </div>
                                                        <div className="text-xs font-mono text-[hsl(var(--muted-foreground))]">
                                                            {due.student?.rollNo}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs">
                                                        {due.student?.department?.code || due.student?.department?.name || 'N/A'}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-mono">{due.academicYear}</td>
                                                    <td className="px-4 py-3 text-right font-mono font-medium">
                                                        ₹{due.totalFee?.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono text-emerald-600 font-medium">
                                                        ₹{due.amountPaid?.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono text-amber-600 font-bold">
                                                        ₹{due.balanceDue?.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <Badge
                                                            variant={
                                                                due.status === 'PAID'
                                                                    ? 'default'
                                                                    : due.status === 'PARTIAL'
                                                                    ? 'secondary'
                                                                    : 'outline'
                                                            }
                                                            className={
                                                                due.status === 'PAID'
                                                                    ? 'bg-emerald-600 text-white font-mono text-[10px]'
                                                                    : due.status === 'PARTIAL'
                                                                    ? 'bg-amber-500 text-white font-mono text-[10px]'
                                                                    : 'text-rose-600 border-rose-300 font-mono text-[10px]'
                                                            }
                                                        >
                                                            {due.status}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="text-xs h-7 gap-1"
                                                            onClick={() => handleActivateBusPass(due.studentId)}
                                                            title="Authorize and allocate digital campus bus pass"
                                                        >
                                                            <Bus className="w-3 h-3 text-blue-600" />
                                                            Issue Bus Pass
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 2: Payment Reconciliation */}
                <TabsContent value="payments" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg font-bold">Verified Payment Transactions</CardTitle>
                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                All online, cash, and bank transfer receipts recorded into the institutional ledger.
                            </p>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] text-xs uppercase font-medium">
                                        <tr>
                                            <th className="px-4 py-3">Receipt No</th>
                                            <th className="px-4 py-3">Student Name / Roll</th>
                                            <th className="px-4 py-3">Category</th>
                                            <th className="px-4 py-3">Payment Mode</th>
                                            <th className="px-4 py-3">Transaction Ref</th>
                                            <th className="px-4 py-3 text-right">Amount</th>
                                            <th className="px-4 py-3">Date & Time</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[hsl(var(--border))]">
                                        {payments.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="text-center py-8 text-[hsl(var(--muted-foreground))]">
                                                    No payment transactions recorded yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            payments.map((p) => (
                                                <tr key={p.id} className="hover:bg-[hsl(var(--muted)/0.5)]">
                                                    <td className="px-4 py-3 font-mono font-bold text-blue-600 text-xs">
                                                        {p.receiptNumber}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="font-semibold text-gray-900 dark:text-gray-100">
                                                            {p.student?.user?.name || 'N/A'}
                                                        </div>
                                                        <div className="text-xs font-mono text-[hsl(var(--muted-foreground))]">
                                                            {p.student?.rollNo}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs">
                                                        {p.feeStructure?.category || 'TUITION'}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs">
                                                        <Badge variant="outline" className="font-mono text-[10px]">
                                                            {p.paymentMode}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-mono text-[hsl(var(--muted-foreground))]">
                                                        {p.transactionRef || 'N/A'}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600">
                                                        ₹{p.amountPaid?.toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-[hsl(var(--muted-foreground))]">
                                                        {new Date(p.paidAt).toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
                                                            {p.status}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 3: Fee Structures */}
                <TabsContent value="structures" className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {structures.map((s) => (
                            <Card key={s.id} className="border border-[hsl(var(--border))] hover:shadow-md transition">
                                <CardHeader className="pb-2">
                                    <div className="flex justify-between items-start">
                                        <CardTitle className="text-base font-bold">{s.name}</CardTitle>
                                        <Badge variant="outline" className="font-mono text-[10px]">
                                            {s.category}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                        Academic Year: {s.academicYear} • Dept: {s.department?.name || 'All Departments'}
                                    </p>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="flex justify-between items-center bg-[hsl(var(--muted))] p-3 rounded-lg">
                                        <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
                                            Total Annual Fee
                                        </span>
                                        <span className="text-lg font-bold font-mono text-gray-900 dark:text-gray-100">
                                            ₹{s.totalAmount?.toLocaleString()}
                                        </span>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] mb-1.5 uppercase tracking-wide">
                                            Installment Breakdown ({s.installments?.length || 0})
                                        </p>
                                        <div className="space-y-1">
                                            {s.installments?.map((inst: any) => (
                                                <div
                                                    key={inst.id}
                                                    className="flex justify-between items-center text-xs p-1.5 rounded bg-[hsl(var(--background))] border border-[hsl(var(--border))]"
                                                >
                                                    <span className="font-medium">Installment {inst.installmentNumber}</span>
                                                    <span className="font-mono font-semibold">
                                                        ₹{inst.amount?.toLocaleString()}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </TabsContent>

                {/* TAB 4: Fee Staff Accounts */}
                <TabsContent value="staff" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3 flex flex-row justify-between items-center">
                            <div>
                                <CardTitle className="text-lg font-bold">Fee Management Team Accounts</CardTitle>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Create individual credentials for accountants, fee clerks, and finance officers who operate the Fee Administration portal.
                                </p>
                            </div>
                            <Button size="sm" onClick={() => setShowStaffModal(true)} className="gap-1.5 bg-blue-600 hover:bg-blue-700">
                                <Plus className="w-4 h-4" />
                                Add Fee Officer
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] text-xs uppercase font-medium">
                                        <tr>
                                            <th className="px-4 py-3">Officer Name</th>
                                            <th className="px-4 py-3">Email</th>
                                            <th className="px-4 py-3">Phone</th>
                                            <th className="px-4 py-3 text-center">Role</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[hsl(var(--border))]">
                                        {staffList.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="text-center py-8 text-[hsl(var(--muted-foreground))]">
                                                    No additional fee staff accounts created yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            staffList.map((st) => (
                                                <tr key={st.id} className="hover:bg-[hsl(var(--muted)/0.5)]">
                                                    <td className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">
                                                        {st.name}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs text-blue-600">
                                                        {st.email}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-mono">
                                                        {st.phone || 'N/A'}
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <Badge variant="outline" className="font-mono text-[10px]">
                                                            {st.role}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <Badge className={st.isActive ? 'bg-emerald-600 text-white text-[10px]' : 'bg-slate-500 text-white text-[10px]'}>
                                                            {st.isActive ? 'ACTIVE' : 'INACTIVE'}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Modal: Add Fee Staff Account */}
            <Dialog open={showStaffModal} onOpenChange={setShowStaffModal}>
                <DialogContent className="sm:max-w-[440px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Users className="w-5 h-5 text-blue-600" />
                            Create Fee Management Account
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateStaff} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Officer / Clerk Full Name *
                            </label>
                            <Input
                                placeholder="e.g. K. Suresh (Accounts Clerk)"
                                value={staffForm.name}
                                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                                required
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Official Email Address *
                            </label>
                            <Input
                                type="email"
                                placeholder="e.g. accounts2@vignan.edu"
                                value={staffForm.email}
                                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                                required
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Phone Number
                            </label>
                            <Input
                                type="tel"
                                placeholder="e.g. 9848012345"
                                value={staffForm.phone}
                                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Account Password *
                            </label>
                            <Input
                                type="password"
                                placeholder="Set initial password..."
                                value={staffForm.password}
                                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                                required
                            />
                        </div>
                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowStaffModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingStaff} className="bg-blue-600 hover:bg-blue-700">
                                {submittingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Fee Account'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: Record Fee Payment */}
            <Dialog open={showRecordModal} onOpenChange={setShowRecordModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Receipt className="w-5 h-5 text-blue-600" />
                            Record Fee Payment
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleRecordPayment} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Student ID / UUID *
                            </label>
                            <Input
                                placeholder="Paste student UUID or choose from list..."
                                value={recordForm.studentId}
                                onChange={(e) => setRecordForm({ ...recordForm, studentId: e.target.value })}
                                required
                            />
                            {dues.length > 0 && (
                                <div className="mt-1">
                                    <span className="text-[11px] text-[hsl(var(--muted-foreground))]">Quick select: </span>
                                    <select
                                        className="text-xs p-1 rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                        onChange={(e) => setRecordForm({ ...recordForm, studentId: e.target.value })}
                                        value={recordForm.studentId}
                                    >
                                        <option value="">Select student...</option>
                                        {dues.map((d) => (
                                            <option key={d.studentId} value={d.studentId}>
                                                {d.student?.rollNo} - {d.student?.user?.name} (Due: ₹{d.balanceDue})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Amount Paid (₹) *
                                </label>
                                <Input
                                    type="number"
                                    placeholder="e.g. 50000"
                                    value={recordForm.amountPaid}
                                    onChange={(e) => setRecordForm({ ...recordForm, amountPaid: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Payment Mode *
                                </label>
                                <select
                                    value={recordForm.paymentMode}
                                    onChange={(e) => setRecordForm({ ...recordForm, paymentMode: e.target.value })}
                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="ONLINE">ONLINE / GATEWAY</option>
                                    <option value="UPI">UPI / QR SCAN</option>
                                    <option value="CASH">CASH AT COUNTER</option>
                                    <option value="NET_BANKING">NET BANKING / NEFT</option>
                                    <option value="DD">DEMAND DRAFT</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Associated Fee Structure (Optional)
                            </label>
                            <select
                                value={recordForm.feeStructureId}
                                onChange={(e) => setRecordForm({ ...recordForm, feeStructureId: e.target.value })}
                                className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                            >
                                <option value="">General Academic Dues</option>
                                {structures.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name} ({s.category} - ₹{s.totalAmount})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Bank Transaction / Reference Number
                            </label>
                            <Input
                                placeholder="e.g. UTR1289472198 / CHQ-98124"
                                value={recordForm.transactionRef}
                                onChange={(e) => setRecordForm({ ...recordForm, transactionRef: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowRecordModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingPayment} className="bg-blue-600 hover:bg-blue-700">
                                {submittingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Record & Issue Receipt'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: New Fee Structure */}
            <Dialog open={showStructureModal} onOpenChange={setShowStructureModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Plus className="w-5 h-5 text-blue-600" />
                            Create Institutional Fee Structure
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateStructure} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Structure Name *
                            </label>
                            <Input
                                placeholder="e.g. B.Tech Tuition Fee 2026-2027"
                                value={structureForm.name}
                                onChange={(e) => setStructureForm({ ...structureForm, name: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Academic Year *
                                </label>
                                <Input
                                    value={structureForm.academicYear}
                                    onChange={(e) => setStructureForm({ ...structureForm, academicYear: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Category *
                                </label>
                                <select
                                    value={structureForm.category}
                                    onChange={(e) => setStructureForm({ ...structureForm, category: e.target.value })}
                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="TUITION">TUITION</option>
                                    <option value="TRANSPORT">TRANSPORT / BUS</option>
                                    <option value="HOSTEL">HOSTEL</option>
                                    <option value="EXAMINATION">EXAMINATION</option>
                                    <option value="LAB">SPECIAL LAB / CERTIFICATION</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Total Amount (₹) *
                                </label>
                                <Input
                                    type="number"
                                    placeholder="e.g. 115000"
                                    value={structureForm.totalAmount}
                                    onChange={(e) => setStructureForm({ ...structureForm, totalAmount: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Installments Count *
                                </label>
                                <select
                                    value={structureForm.installmentsCount}
                                    onChange={(e) =>
                                        setStructureForm({ ...structureForm, installmentsCount: Number(e.target.value) })
                                    }
                                    className="w-full h-10 px-3 text-sm rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value={1}>1 (Full Single Payment)</option>
                                    <option value={2}>2 (Bi-annual / Semester)</option>
                                    <option value={4}>4 (Quarterly)</option>
                                </select>
                            </div>
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowStructureModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingStructure} className="bg-blue-600 hover:bg-blue-700">
                                {submittingStructure ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Structure'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
