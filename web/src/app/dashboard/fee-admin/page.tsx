'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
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
    RefreshCw,
    Download,
    Edit3,
    Trash2,
    GraduationCap,
    Landmark,
    ShieldAlert,
    Building,
    Check,
    Mail,
    MapPin,
    X,
} from 'lucide-react';
import api from '@/lib/api';

export default function FeeAdminDashboard() {
    const [overview, setOverview] = useState<any>(null);
    const [dues, setDues] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [structures, setStructures] = useState<any[]>([]);
    const [staffList, setStaffList] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [busRoutes, setBusRoutes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);

    // Multi-dimensional Filters
    const [yearFilter, setYearFilter] = useState('ALL'); // ALL, 1, 2, 3, 4
    const [branchFilter, setBranchFilter] = useState('ALL'); // Department ID or ALL
    const [sectionFilter, setSectionFilter] = useState('ALL'); // ALL, Sec A, Sec B, Sec C, etc.
    const [quotaFilter, setQuotaFilter] = useState('ALL'); // ALL, CONVENER, MANAGEMENT
    const [transitFilter, setTransitFilter] = useState('ALL'); // ALL, BUS_ONLY, NO_BUS
    const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, DUE, PARTIAL, PAID
    const [searchQuery, setSearchQuery] = useState('');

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
        studentRoll: '',
        studentName: '',
        studentEmail: '',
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
        yearLevel: 1,
        quota: 'ALL',
        departmentId: '',
        totalAmount: '',
        installmentsCount: 2,
    });
    const [submittingStructure, setSubmittingStructure] = useState(false);

    // Modal state for editing fee structure
    const [showEditStructureModal, setShowEditStructureModal] = useState(false);
    const [editingStructure, setEditingStructure] = useState<any>(null);
    const [submittingEditStructure, setSubmittingEditStructure] = useState(false);

    // Modal state for editing student fee & quota profile
    const [showEditStudentModal, setShowEditStudentModal] = useState(false);
    const [editingStudent, setEditingStudent] = useState<any>(null);
    const [studentProfileForm, setStudentProfileForm] = useState({
        admissionQuota: 'CONVENER',
        govtReimbursementStatus: 'PENDING',
        govtReimbursementAmount: '35000',
        totalFee: '95000',
        balanceDue: '95000',
    });
    const [submittingStudentProfile, setSubmittingStudentProfile] = useState(false);

    // Modal state for assigning separate bus fee to students
    const [showBusModal, setShowBusModal] = useState(false);
    const [busForm, setBusForm] = useState({
        studentId: '',
        studentRoll: '',
        studentName: '',
        busRouteId: '',
        busStopId: '',
        busFeeAmount: '18000',
        academicYear: '2026-2027',
    });
    const [submittingBusFee, setSubmittingBusFee] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            if (yearFilter !== 'ALL') queryParams.append('year', yearFilter);
            if (branchFilter !== 'ALL') queryParams.append('departmentId', branchFilter);
            if (sectionFilter !== 'ALL') queryParams.append('sectionId', sectionFilter);
            if (quotaFilter !== 'ALL') queryParams.append('quota', quotaFilter);
            if (transitFilter !== 'ALL') queryParams.append('transit', transitFilter);
            if (statusFilter !== 'ALL') queryParams.append('status', statusFilter);
            if (searchQuery.trim()) queryParams.append('search', searchQuery.trim());

            const [overviewRes, duesRes, paymentsRes, structuresRes, staffRes, deptsRes, routesRes] = await Promise.all([
                api.get<any>('/fees/admin/overview').catch(() => null),
                api.get<any[]>(`/fees/admin/dues?${queryParams.toString()}`).catch(() => []),
                api.get<any[]>('/fees/admin/payments').catch(() => []),
                api.get<any[]>('/fees/structures').catch(() => []),
                api.get<any[]>('/users?role=FEE_ADMIN').catch(() => []),
                api.get<any[]>('/departments').catch(() => []),
                api.get<any[]>('/fees/bus-routes').catch(() => []),
            ]);

            setOverview(overviewRes);
            setDues(duesRes || []);
            setPayments(paymentsRes || []);
            setStructures(structuresRes || []);
            setStaffList(staffRes || []);
            setDepartments(deptsRes || []);
            setBusRoutes(routesRes || []);
        } catch (err) {
            console.error('Failed to load fee admin data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [yearFilter, branchFilter, sectionFilter, quotaFilter, transitFilter, statusFilter]);

    // Handle Search with debounce or Enter
    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        loadData();
    };

    // Auto-Sync Promoted Students with Fees
    const handleSyncPromotedStudents = async () => {
        try {
            setSyncing(true);
            const res = await api.post<{ syncedCount: number; academicYear: string }>('/fees/admin/sync-dues', {
                academicYear: '2026-2027',
            });
            alert(`Successfully synchronized fee records for ${res.syncedCount} students according to their promoted academic year & semester!`);
            await loadData();
        } catch (err: any) {
            alert(err.message || 'Failed to sync promoted students fees');
        } finally {
            setSyncing(false);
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

    // Record fee payment with automatic email receipt dispatch
    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingPayment(true);
            const res = await api.post<{ payment: any; receiptNumber: string; emailSentTo?: string }>('/fees/pay', {
                studentId: recordForm.studentId,
                amountPaid: Number(recordForm.amountPaid),
                paymentMode: recordForm.paymentMode,
                feeStructureId: recordForm.feeStructureId || undefined,
                transactionRef: recordForm.transactionRef || undefined,
            });
            setShowRecordModal(false);
            setRecordForm({
                studentId: '',
                studentRoll: '',
                studentName: '',
                studentEmail: '',
                amountPaid: '',
                paymentMode: 'ONLINE',
                feeStructureId: '',
                transactionRef: '',
            });
            await loadData();
            alert(`Payment recorded successfully!\nReceipt: ${res.receiptNumber}\nAn official payment receipt has been emailed to ${res.emailSentTo || 'the student'}.`);
        } catch (err: any) {
            alert(err.message || 'Failed to record payment');
        } finally {
            setSubmittingPayment(false);
        }
    };

    const openRecordModalForStudent = (item: any) => {
        setRecordForm({
            studentId: item.studentId,
            studentRoll: item.student?.rollNo || '',
            studentName: item.student?.user?.name || '',
            studentEmail: item.student?.user?.email || '',
            amountPaid: item.balanceDue > 0 ? String(item.balanceDue) : '',
            paymentMode: 'ONLINE',
            feeStructureId: '',
            transactionRef: '',
        });
        setShowRecordModal(true);
    };

    const openEditStudentModal = (item: any) => {
        setEditingStudent(item);
        setStudentProfileForm({
            admissionQuota: item.student?.admissionQuota || item.quota || 'CONVENER',
            govtReimbursementStatus: item.student?.govtReimbursementStatus || item.govtStatus || 'PENDING',
            govtReimbursementAmount: String(item.student?.govtReimbursementAmount ?? item.govtAmount ?? 35000),
            totalFee: String(item.totalFee || 85000),
            balanceDue: String(item.balanceDue || 85000),
        });
        setShowEditStudentModal(true);
    };

    const handleUpdateStudentProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent) return;
        try {
            setSubmittingStudentProfile(true);
            await api.patch(`/fees/admin/students/${editingStudent.studentId}`, {
                admissionQuota: studentProfileForm.admissionQuota,
                govtReimbursementStatus: studentProfileForm.govtReimbursementStatus,
                govtReimbursementAmount: Number(studentProfileForm.govtReimbursementAmount),
                totalFee: Number(studentProfileForm.totalFee),
                balanceDue: Number(studentProfileForm.balanceDue),
            });
            setShowEditStudentModal(false);
            await loadData();
            alert('Student admission quota and fee record updated successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to update student profile');
        } finally {
            setSubmittingStudentProfile(false);
        }
    };

    // Open Assign Bus Fee Modal
    const openAssignBusModal = (student?: any) => {
        if (student) {
            setBusForm({
                studentId: student.studentId || student.id,
                studentRoll: student.student?.rollNo || student.rollNo || '',
                studentName: student.student?.user?.name || student.user?.name || '',
                busRouteId: student.busRouteId || (busRoutes[0]?.id || ''),
                busStopId: student.busStopId || '',
                busFeeAmount: String(student.busFee || 18000),
                academicYear: '2026-2027',
            });
        } else {
            setBusForm({
                studentId: '',
                studentRoll: '',
                studentName: '',
                busRouteId: busRoutes[0]?.id || '',
                busStopId: '',
                busFeeAmount: '18000',
                academicYear: '2026-2027',
            });
        }
        setShowBusModal(true);
    };

    // Handle Assigning Bus Fee
    const handleAssignBusFee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!busForm.studentId) {
            alert('Please select a student.');
            return;
        }
        try {
            setSubmittingBusFee(true);
            const res = await api.post<{ success: boolean; message: string }>('/fees/admin/assign-bus-fee', {
                studentIds: [busForm.studentId],
                busRouteId: busForm.busRouteId || undefined,
                busStopId: busForm.busStopId || undefined,
                busFeeAmount: Number(busForm.busFeeAmount),
                academicYear: busForm.academicYear,
            });
            setShowBusModal(false);
            await loadData();
            alert(res.message || 'Bus transportation fee assigned successfully! Student dues updated.');
        } catch (err: any) {
            alert(err.message || 'Failed to assign bus fee');
        } finally {
            setSubmittingBusFee(false);
        }
    };

    // Handle Removing Bus Fee
    const handleRemoveBusFee = async (studentId: string) => {
        if (!confirm('Are you sure you want to remove the bus transit fee for this student? Their dues will be adjusted and bus pass cancelled.')) {
            return;
        }
        try {
            await api.delete(`/fees/admin/remove-bus-fee/${studentId}`);
            await loadData();
            alert('Bus transit fee removed and dues adjusted successfully.');
        } catch (err: any) {
            alert(err.message || 'Failed to remove bus fee');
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
                yearLevel: Number(structureForm.yearLevel),
                quota: structureForm.quota,
                departmentId: structureForm.departmentId || undefined,
                totalAmount: total,
                installments,
            });

            setShowStructureModal(false);
            setStructureForm({
                name: '',
                academicYear: '2026-2027',
                category: 'TUITION',
                yearLevel: 1,
                quota: 'ALL',
                departmentId: '',
                totalAmount: '',
                installmentsCount: 2,
            });
            await loadData();
            alert('Fee structure configured successfully for the selected year!');
        } catch (err: any) {
            alert(err.message || 'Failed to create fee structure');
        } finally {
            setSubmittingStructure(false);
        }
    };

    const openEditStructureModal = (st: any) => {
        setEditingStructure(st);
        setShowEditStructureModal(true);
    };

    const handleUpdateStructure = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStructure) return;
        try {
            setSubmittingEditStructure(true);
            await api.put(`/fees/structures/${editingStructure.id}`, {
                name: editingStructure.name,
                academicYear: editingStructure.academicYear,
                category: editingStructure.category,
                yearLevel: Number(editingStructure.yearLevel),
                quota: editingStructure.quota || 'ALL',
                totalAmount: Number(editingStructure.totalAmount),
            });
            setShowEditStructureModal(false);
            await loadData();
            alert('Fee structure updated successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to update fee structure');
        } finally {
            setSubmittingEditStructure(false);
        }
    };

    const handleDeleteStructure = async (id: string) => {
        if (!confirm('Are you sure you want to delete this fee structure?')) return;
        try {
            await api.delete(`/fees/structures/${id}`);
            await loadData();
            alert('Fee structure deleted successfully.');
        } catch (err: any) {
            alert(err.message || 'Failed to delete fee structure');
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

    const exportToCSV = () => {
        if (!dues.length) {
            alert('No student dues records to export.');
            return;
        }
        const headers = ['Roll No', 'Name', 'Year', 'Semester', 'Branch', 'Section', 'Admission Quota', 'Bus Commuter', 'Bus Fee', 'Govt Share', 'Total Fee', 'Amount Paid', 'Balance Due', 'Status'];
        const rows = dues.map((d) => [
            d.student?.rollNo || '',
            `"${d.student?.user?.name || ''}"`,
            `Year ${d.yearLevel || 1}`,
            d.student?.currentSemester || 1,
            d.student?.department?.code || '',
            d.student?.section?.name || '',
            d.quota || 'CONVENER',
            d.usesBus ? 'YES' : 'NO',
            d.busFee || 0,
            d.govtAmount || 0,
            d.totalFee || 0,
            d.amountPaid || 0,
            d.balanceDue || 0,
            d.status || 'DUE',
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `Vignan_Fee_Dues_${yearFilter === 'ALL' ? 'All_Years' : `Year_${yearFilter}`}_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Filtered dues based on client search if needed
    const displayedDues = useMemo(() => {
        if (!searchQuery.trim()) return dues;
        const q = searchQuery.toLowerCase();
        return dues.filter(
            (d) =>
                d.student?.rollNo?.toLowerCase().includes(q) ||
                d.student?.user?.name?.toLowerCase().includes(q) ||
                d.student?.department?.name?.toLowerCase().includes(q)
        );
    }, [dues, searchQuery]);

    if (loading && !dues.length) {
        return (
            <div className="flex flex-col justify-center items-center py-28 space-y-3">
                <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
                <p className="text-sm text-[hsl(var(--muted-foreground))]">Loading Institutional Fee Portal & Dues Ledgers...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">
            {/* Header & Quick Action Buttons */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white dark:bg-gray-900 p-5 rounded-2xl border border-[hsl(var(--border))] shadow-xs">
                <div>
                    <h2 className="text-2xl font-black tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2.5">
                        <CreditCard className="w-7 h-7 text-blue-600" />
                        Institutional Fee Administration & Dues Portal
                    </h2>
                    <p className="text-xs sm:text-sm text-[hsl(var(--muted-foreground))] mt-1">
                        4-Year B.Tech Accounting, Separate Bus Fee Allocation, Convener (Govt) vs. Donation Quota, and Automated Email Payment Receipts.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <Button
                        onClick={() => openAssignBusModal()}
                        className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                    >
                        <Bus className="w-4 h-4" />
                        Assign Bus Fee
                    </Button>
                    <Button
                        onClick={handleSyncPromotedStudents}
                        disabled={syncing}
                        variant="outline"
                        className="gap-2 border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                        <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                        {syncing ? 'Syncing...' : 'Sync Promoted Students'}
                    </Button>
                    <Button onClick={() => setShowRecordModal(true)} className="gap-2 bg-blue-600 hover:bg-blue-700 shadow-sm">
                        <Receipt className="w-4 h-4" />
                        Record Fee Payment
                    </Button>
                    <Button onClick={() => setShowStructureModal(true)} variant="outline" className="gap-2">
                        <Plus className="w-4 h-4" />
                        New Fee Structure
                    </Button>
                    <Button
                        onClick={() => setShowStaffModal(true)}
                        variant="outline"
                        className="gap-2 border-indigo-300 text-indigo-700 dark:text-indigo-300"
                    >
                        <Users className="w-4 h-4" />
                        Staff Accounts
                    </Button>
                </div>
            </div>

            {/* Comprehensive Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card className="border-blue-100 dark:border-blue-900/40 bg-gradient-to-br from-blue-50/50 via-white to-blue-50/20 dark:from-blue-950/20 dark:via-gray-900 dark:to-transparent">
                    <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Total Fee Collected</p>
                                <h3 className="text-xl font-black text-gray-900 dark:text-gray-100 mt-1">
                                    ₹{(overview?.totalCollected || 0).toLocaleString('en-IN')}
                                </h3>
                                <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1">
                                    {overview?.recentTransactionsCount || 0} reconciled payments
                                </p>
                            </div>
                            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600">
                                <DollarSign className="w-4 h-4" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-red-100 dark:border-red-900/40 bg-gradient-to-br from-red-50/50 via-white to-red-50/20 dark:from-red-950/20 dark:via-gray-900 dark:to-transparent">
                    <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">Total Outstanding Dues</p>
                                <h3 className="text-xl font-black text-red-600 dark:text-red-400 mt-1">
                                    ₹{(overview?.totalDues || 0).toLocaleString('en-IN')}
                                </h3>
                                <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1">
                                    {overview?.pendingStudentsCount || 0} pending student ledgers
                                </p>
                            </div>
                            <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-900/50 flex items-center justify-center text-red-600">
                                <AlertCircle className="w-4 h-4" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-amber-100 dark:border-amber-900/40 bg-gradient-to-br from-amber-50/50 via-white to-amber-50/20 dark:from-amber-950/20 dark:via-gray-900 dark:to-transparent">
                    <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">College Bus Commuters</p>
                                <h3 className="text-xl font-black text-gray-900 dark:text-gray-100 mt-1">
                                    {overview?.busStats?.busCommutersCount || 0} Students
                                </h3>
                                <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold mt-1">
                                    Bus Fees: ₹{(overview?.busStats?.totalBusFeeAllocated || 0).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600">
                                <Bus className="w-4 h-4" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-emerald-100 dark:border-emerald-900/40 bg-gradient-to-br from-emerald-50/50 via-white to-emerald-50/20 dark:from-emerald-950/20 dark:via-gray-900 dark:to-transparent">
                    <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Convener Quota (Govt)</p>
                                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                                    {overview?.byQuota?.CONVENER?.studentCount || 0} Students
                                </h3>
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium mt-1">
                                    Govt Pending: ₹{(overview?.byQuota?.CONVENER?.govtReimbursementPending || 0).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600">
                                <Landmark className="w-4 h-4" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-purple-100 dark:border-purple-900/40 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/20 dark:from-purple-950/20 dark:via-gray-900 dark:to-transparent">
                    <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400">Management Quota</p>
                                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                                    {overview?.byQuota?.MANAGEMENT?.studentCount || 0} Students
                                </h3>
                                <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1">
                                    Dues: ₹{(overview?.byQuota?.MANAGEMENT?.dues || 0).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-purple-600">
                                <Building className="w-4 h-4" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Year-by-Year B.Tech Dues Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                    { year: 1, label: '1st Year (Sem 1-2)', stats: overview?.byYear?.[1], color: 'blue' },
                    { year: 2, label: '2nd Year (Sem 3-4)', stats: overview?.byYear?.[2], color: 'indigo' },
                    { year: 3, label: '3rd Year (Sem 5-6)', stats: overview?.byYear?.[3], color: 'amber' },
                    { year: 4, label: '4th Year (Sem 7-8)', stats: overview?.byYear?.[4], color: 'teal' },
                ].map((item) => (
                    <div
                        key={item.year}
                        onClick={() => setYearFilter(yearFilter === String(item.year) ? 'ALL' : String(item.year))}
                        className={`cursor-pointer p-4 rounded-xl border transition-all ${
                            yearFilter === String(item.year)
                                ? 'bg-blue-50/80 border-blue-500 shadow-sm dark:bg-blue-950/40'
                                : 'bg-white dark:bg-gray-900 border-[hsl(var(--border))] hover:border-blue-300'
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[hsl(var(--foreground))]">{item.label}</span>
                            <Badge variant={yearFilter === String(item.year) ? 'default' : 'secondary'} className="text-[10px]">
                                {item.stats?.studentCount || 0} Students
                            </Badge>
                        </div>
                        <div className="mt-2">
                            <div className="text-xs text-[hsl(var(--muted-foreground))]">Outstanding Dues:</div>
                            <div className="text-base font-extrabold text-red-600 dark:text-red-400">
                                ₹{(item.stats?.dues || 0).toLocaleString('en-IN')}
                            </div>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-[hsl(var(--muted-foreground))]">
                            <span>Paid: ₹{(item.stats?.collected || 0).toLocaleString('en-IN')}</span>
                            {yearFilter === String(item.year) && <Check className="w-3.5 h-3.5 text-blue-600" />}
                        </div>
                    </div>
                ))}
            </div>

            {/* Filter Bar with Year, Branch, Section, Quota, Transit, Status & Search */}
            <Card className="border-[hsl(var(--border))] bg-white dark:bg-gray-900 shadow-xs">
                <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
                            <Filter className="w-4 h-4 text-blue-600" />
                            <span>Filters & Multi-Criteria Discovery</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setYearFilter('ALL');
                                    setBranchFilter('ALL');
                                    setSectionFilter('ALL');
                                    setQuotaFilter('ALL');
                                    setTransitFilter('ALL');
                                    setStatusFilter('ALL');
                                    setSearchQuery('');
                                }}
                                className="text-xs h-8"
                            >
                                Reset All Filters
                            </Button>
                            <Button size="sm" variant="outline" onClick={exportToCSV} className="text-xs h-8 gap-1.5 text-blue-600">
                                <Download className="w-3.5 h-3.5" />
                                Export CSV
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                        {/* 1. Year Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Academic Year
                            </label>
                            <select
                                value={yearFilter}
                                onChange={(e) => setYearFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-medium"
                            >
                                <option value="ALL">All Years (1st - 4th)</option>
                                <option value="1">1st Year (Sem 1-2)</option>
                                <option value="2">2nd Year (Sem 3-4)</option>
                                <option value="3">3rd Year (Sem 5-6)</option>
                                <option value="4">4th Year (Sem 7-8)</option>
                            </select>
                        </div>

                        {/* 2. Branch Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Branch / Dept
                            </label>
                            <select
                                value={branchFilter}
                                onChange={(e) => setBranchFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-medium"
                            >
                                <option value="ALL">All Branches</option>
                                {departments.map((dept) => (
                                    <option key={dept.id} value={dept.id}>
                                        {dept.code} - {dept.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* 3. Section Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Section
                            </label>
                            <select
                                value={sectionFilter}
                                onChange={(e) => setSectionFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-medium"
                            >
                                <option value="ALL">All Sections</option>
                                <option value="Section A">Section A</option>
                                <option value="Section B">Section B</option>
                                <option value="Section C">Section C</option>
                                <option value="Section D">Section D</option>
                            </select>
                        </div>

                        {/* 4. Quota Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Admission Quota
                            </label>
                            <select
                                value={quotaFilter}
                                onChange={(e) => setQuotaFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-medium"
                            >
                                <option value="ALL">All Quotas</option>
                                <option value="CONVENER">Convener (Govt)</option>
                                <option value="MANAGEMENT">Management / Donation</option>
                            </select>
                        </div>

                        {/* 5. Transit / Bus Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Transit / Bus Commute
                            </label>
                            <select
                                value={transitFilter}
                                onChange={(e) => setTransitFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-amber-300 bg-[hsl(var(--background))] font-medium text-amber-800 dark:text-amber-300"
                            >
                                <option value="ALL">All Students</option>
                                <option value="BUS_ONLY">🚌 Bus Commuters Only</option>
                                <option value="NO_BUS">Non-Bus Students</option>
                            </select>
                        </div>

                        {/* 6. Dues Status Filter */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Dues Clearance
                            </label>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="w-full h-9 px-2 text-xs rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-medium"
                            >
                                <option value="ALL">All Dues Statuses</option>
                                <option value="DUE">Outstanding Dues Only</option>
                                <option value="PARTIAL">Partially Paid</option>
                                <option value="PAID">Fully Cleared (Paid)</option>
                            </select>
                        </div>

                        {/* 7. Roll Number / Name Search */}
                        <div>
                            <label className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] block mb-1">
                                Search Student
                            </label>
                            <form onSubmit={handleSearch} className="relative">
                                <Search className="w-3.5 h-3.5 absolute left-2.5 top-3 text-[hsl(var(--muted-foreground))]" />
                                <Input
                                    placeholder="Roll or name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 h-9 text-xs"
                                />
                            </form>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Main Tabs */}
            <Tabs defaultValue="dues" className="space-y-4">
                <TabsList className="bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
                    <TabsTrigger value="dues" className="gap-2 text-xs font-semibold">
                        <Users className="w-4 h-4" />
                        Student Ledgers & Dues ({displayedDues.length})
                    </TabsTrigger>
                    <TabsTrigger value="structures" className="gap-2 text-xs font-semibold">
                        <FileSpreadsheet className="w-4 h-4" />
                        Per-Year Fee Structures ({structures.length})
                    </TabsTrigger>
                    <TabsTrigger value="payments" className="gap-2 text-xs font-semibold">
                        <Receipt className="w-4 h-4" />
                        Payment Reconciliation ({payments.length})
                    </TabsTrigger>
                    <TabsTrigger value="staff" className="gap-2 text-xs font-semibold">
                        <Landmark className="w-4 h-4" />
                        Fee Staff Accounts ({staffList.length})
                    </TabsTrigger>
                </TabsList>

                {/* ── TAB 1: Student Ledgers & Dues ── */}
                <TabsContent value="dues" className="space-y-4">
                    <Card className="border-[hsl(var(--border))] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-gray-50 dark:bg-gray-800/60 text-[hsl(var(--muted-foreground))] uppercase font-semibold border-b border-[hsl(var(--border))]">
                                    <tr>
                                        <th className="py-3 px-4">Student Details</th>
                                        <th className="py-3 px-3">Year & Semester</th>
                                        <th className="py-3 px-3">Branch & Sec</th>
                                        <th className="py-3 px-3">Admission Quota</th>
                                        <th className="py-3 px-3">Transit / Bus Fee</th>
                                        <th className="py-3 px-3">Total Annual Fee</th>
                                        <th className="py-3 px-3">Amount Paid</th>
                                        <th className="py-3 px-3">Balance Due</th>
                                        <th className="py-3 px-3">Status</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[hsl(var(--border))]">
                                    {displayedDues.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="py-12 text-center text-sm text-[hsl(var(--muted-foreground))]">
                                                No student dues records found matching the active filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        displayedDues.map((item) => {
                                            const isConvener = (item.student?.admissionQuota || item.quota) === 'CONVENER';
                                            return (
                                                <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30 transition">
                                                    <td className="py-3 px-4">
                                                        <div className="font-bold text-gray-900 dark:text-gray-100">
                                                            {item.student?.user?.name || 'Student'}
                                                        </div>
                                                        <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                                                            {item.student?.rollNo}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <Badge variant="outline" className="text-[10px] font-semibold border-blue-200 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                                                            Year {item.yearLevel || 1} (Sem {item.student?.currentSemester || 1})
                                                        </Badge>
                                                    </td>
                                                    <td className="py-3 px-3 font-medium">
                                                        <div>{item.student?.department?.code || 'CSE'}</div>
                                                        <div className="text-[11px] text-[hsl(var(--muted-foreground))]">
                                                            {item.student?.section?.name || 'Sec A'}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        {isConvener ? (
                                                            <div>
                                                                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300 font-semibold text-[10px]">
                                                                    Convener (Govt)
                                                                </Badge>
                                                                <div className="text-[10px] text-[hsl(var(--muted-foreground))] mt-0.5">
                                                                    Govt: ₹{(item.govtAmount || item.student?.govtReimbursementAmount || 35000).toLocaleString('en-IN')}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-300 font-semibold text-[10px]">
                                                                Management / Donation
                                                            </Badge>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        {item.usesBus ? (
                                                            <div>
                                                                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 font-semibold text-[10px] flex items-center gap-1 w-fit">
                                                                    <Bus className="w-3 h-3" />
                                                                    ₹{(item.busFee || 18000).toLocaleString('en-IN')}
                                                                </Badge>
                                                                <div className="flex items-center gap-1 mt-0.5">
                                                                    <span className={`text-[10px] font-bold ${
                                                                        item.busPassStatus === 'ACTIVE'
                                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                                            : 'text-amber-600 dark:text-amber-400'
                                                                    }`}>
                                                                        Pass: {item.busPassStatus}
                                                                    </span>
                                                                    <button
                                                                        onClick={() => handleRemoveBusFee(item.studentId)}
                                                                        className="text-red-500 hover:text-red-700 text-[10px]"
                                                                        title="Remove Bus Fee"
                                                                    >
                                                                        <X className="w-3 h-3 inline" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => openAssignBusModal(item)}
                                                                className="h-6 text-[10px] px-1.5 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 gap-1 border border-dashed border-amber-300"
                                                            >
                                                                <Plus className="w-3 h-3" /> Add Bus
                                                            </Button>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-3 font-semibold text-gray-900 dark:text-gray-100">
                                                        ₹{(item.totalFee || 0).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="py-3 px-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                                                        ₹{(item.amountPaid || 0).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="py-3 px-3 font-bold text-red-600 dark:text-red-400">
                                                        ₹{(item.balanceDue || 0).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <Badge
                                                            variant="outline"
                                                            className={`text-[10px] font-bold ${
                                                                item.status === 'PAID'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                                                                    : item.status === 'PARTIAL'
                                                                    ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950 dark:text-amber-300'
                                                                    : 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950 dark:text-red-300'
                                                            }`}
                                                        >
                                                            {item.status}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => openRecordModalForStudent(item)}
                                                                className="h-7 text-[11px] px-2 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200"
                                                            >
                                                                Pay
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => openAssignBusModal(item)}
                                                                className="h-7 w-7 p-0 text-amber-600 hover:text-amber-800"
                                                                title="Assign/Edit Bus Fee"
                                                            >
                                                                <Bus className="w-3.5 h-3.5" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => openEditStudentModal(item)}
                                                                className="h-7 w-7 p-0 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                                                                title="Edit Quota & Fee Record"
                                                            >
                                                                <Edit3 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </TabsContent>

                {/* ── TAB 2: Per-Year Fee Structures ── */}
                <TabsContent value="structures" className="space-y-4">
                    <div className="flex justify-between items-center flex-wrap gap-2">
                        <div>
                            <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                                Institutional Fee Structures by Academic Year
                            </h3>
                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                Configure separate annual tuition and auxiliary fees for 1st, 2nd, 3rd, and 4th Year B.Tech batches.
                            </p>
                        </div>
                        <Button onClick={() => setShowStructureModal(true)} size="sm" className="gap-2 bg-blue-600 hover:bg-blue-700">
                            <Plus className="w-4 h-4" />
                            Add Year Fee Structure
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {structures.map((st) => (
                            <Card key={st.id} className="border-[hsl(var(--border))] hover:border-blue-400 transition shadow-xs">
                                <CardHeader className="pb-3">
                                    <div className="flex justify-between items-start">
                                        <Badge variant="outline" className="font-bold text-[10px] border-blue-300 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40">
                                            {st.yearLevel && st.yearLevel > 0 ? `Year ${st.yearLevel} B.Tech` : 'All Years'}
                                        </Badge>
                                        <Badge variant="secondary" className="text-[10px]">
                                            {st.category}
                                        </Badge>
                                    </div>
                                    <CardTitle className="text-base font-bold mt-2">{st.name}</CardTitle>
                                    <CardDescription className="text-xs">
                                        Academic Year: {st.academicYear} | Quota: {st.quota || 'ALL'}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 pt-0">
                                    <div className="flex items-baseline justify-between border-t border-[hsl(var(--border))] pt-3">
                                        <span className="text-xs text-[hsl(var(--muted-foreground))]">Total Fee Amount</span>
                                        <span className="text-xl font-black text-gray-900 dark:text-gray-100">
                                            ₹{(st.totalAmount || 0).toLocaleString('en-IN')}
                                        </span>
                                    </div>

                                    {st.installments && st.installments.length > 0 && (
                                        <div className="space-y-1.5 bg-gray-50 dark:bg-gray-800/50 p-2.5 rounded-lg text-xs">
                                            <div className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                                                Installment Schedule
                                            </div>
                                            {st.installments.map((inst: any) => (
                                                <div key={inst.id} className="flex justify-between items-center text-[11px]">
                                                    <span>Inst #{inst.installmentNumber}</span>
                                                    <span className="font-semibold">₹{inst.amount.toLocaleString('en-IN')}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[hsl(var(--border))]">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => openEditStructureModal(st)}
                                            className="h-8 text-xs gap-1"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleDeleteStructure(st.id)}
                                            className="h-8 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 dark:hover:bg-red-950/40"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </TabsContent>

                {/* ── TAB 3: Payment Reconciliation ── */}
                <TabsContent value="payments" className="space-y-4">
                    <Card className="border-[hsl(var(--border))] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-gray-50 dark:bg-gray-800/60 text-[hsl(var(--muted-foreground))] uppercase font-semibold border-b border-[hsl(var(--border))]">
                                    <tr>
                                        <th className="py-3 px-4">Receipt #</th>
                                        <th className="py-3 px-3">Student</th>
                                        <th className="py-3 px-3">Branch</th>
                                        <th className="py-3 px-3">Amount Paid</th>
                                        <th className="py-3 px-3">Mode</th>
                                        <th className="py-3 px-3">Transaction Ref</th>
                                        <th className="py-3 px-3">Payment Date</th>
                                        <th className="py-3 px-4 text-right">Email Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[hsl(var(--border))]">
                                    {payments.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-8 text-center text-sm text-[hsl(var(--muted-foreground))]">
                                                No payment reconciliation transactions recorded yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        payments.map((p) => (
                                            <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                                                <td className="py-3 px-4 font-mono font-bold text-blue-600">
                                                    {p.receiptNumber}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <div className="font-semibold text-gray-900 dark:text-gray-100">{p.student?.user?.name}</div>
                                                    <div className="text-[11px] font-mono text-[hsl(var(--muted-foreground))]">{p.student?.rollNo}</div>
                                                </td>
                                                <td className="py-3 px-3">{p.student?.department?.code || 'CSE'}</td>
                                                <td className="py-3 px-3 font-bold text-emerald-600 text-sm">
                                                    ₹{p.amountPaid.toLocaleString('en-IN')}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <Badge variant="secondary" className="text-[10px]">{p.paymentMode}</Badge>
                                                </td>
                                                <td className="py-3 px-3 font-mono text-[11px] text-[hsl(var(--muted-foreground))]">
                                                    {p.transactionRef}
                                                </td>
                                                <td className="py-3 px-3 text-[11px] text-[hsl(var(--muted-foreground))]">
                                                    {new Date(p.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </td>
                                                <td className="py-3 px-4 text-right">
                                                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 text-[10px] gap-1">
                                                        <Mail className="w-3 h-3" /> Emailed
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </TabsContent>

                {/* ── TAB 4: Fee Staff Accounts ── */}
                <TabsContent value="staff" className="space-y-4">
                    <div className="flex justify-between items-center flex-wrap gap-2">
                        <div>
                            <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                                Institutional Fee Management Staff Accounts
                            </h3>
                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                Multiple accounts can operate the institutional fee and finance portal independently.
                            </p>
                        </div>
                        <Button onClick={() => setShowStaffModal(true)} size="sm" className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                            <Plus className="w-4 h-4" />
                            Add Staff Account
                        </Button>
                    </div>

                    <Card className="border-[hsl(var(--border))] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-gray-50 dark:bg-gray-800/60 text-[hsl(var(--muted-foreground))] uppercase font-semibold border-b border-[hsl(var(--border))]">
                                    <tr>
                                        <th className="py-3 px-4">Officer Name</th>
                                        <th className="py-3 px-3">Login Email</th>
                                        <th className="py-3 px-3">Contact Phone</th>
                                        <th className="py-3 px-3">Role</th>
                                        <th className="py-3 px-4 text-right">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[hsl(var(--border))]">
                                    {staffList.map((st) => (
                                        <tr key={st.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                                            <td className="py-3 px-4 font-bold text-gray-900 dark:text-gray-100">{st.name}</td>
                                            <td className="py-3 px-3 font-mono">{st.email}</td>
                                            <td className="py-3 px-3">{st.phone || '—'}</td>
                                            <td className="py-3 px-3">
                                                <Badge variant="outline" className="border-indigo-300 text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 text-[10px]">
                                                    FEE_ADMIN
                                                </Badge>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px]">
                                                    ACTIVE
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Modal: Assign Additional Bus Fee */}
            <Dialog open={showBusModal} onOpenChange={setShowBusModal}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Bus className="w-5 h-5 text-amber-600" />
                            Assign Additional College Bus Transportation Fee
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Select students commuting by bus to allocate an additional transportation fee to their dues.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAssignBusFee} className="space-y-4 pt-2">
                        {busForm.studentRoll ? (
                            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl text-xs space-y-0.5 border border-amber-200">
                                <div className="font-bold text-amber-900 dark:text-amber-200">{busForm.studentName}</div>
                                <div className="font-mono text-amber-700 dark:text-amber-400">Roll No: {busForm.studentRoll}</div>
                            </div>
                        ) : (
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Select Student *
                                </label>
                                <select
                                    value={busForm.studentId}
                                    onChange={(e) => {
                                        const selected = dues.find(d => d.studentId === e.target.value);
                                        setBusForm({
                                            ...busForm,
                                            studentId: e.target.value,
                                            studentRoll: selected?.student?.rollNo || '',
                                            studentName: selected?.student?.user?.name || '',
                                        });
                                    }}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                    required
                                >
                                    <option value="">-- Choose Student from Roster --</option>
                                    {dues.map((d) => (
                                        <option key={d.studentId} value={d.studentId}>
                                            {d.student?.rollNo} - {d.student?.user?.name} ({d.student?.department?.code}) {d.usesBus ? '✓ [Already Bus]' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Bus Route *
                                </label>
                                <select
                                    value={busForm.busRouteId}
                                    onChange={(e) => {
                                        const routeId = e.target.value;
                                        const route = busRoutes.find(r => r.id === routeId);
                                        const defaultStop = route?.stops?.[0];
                                        setBusForm({
                                            ...busForm,
                                            busRouteId: routeId,
                                            busStopId: defaultStop?.id || '',
                                            busFeeAmount: String(defaultStop?.pickupFee || 18000),
                                        });
                                    }}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                    required
                                >
                                    <option value="">-- Select Route --</option>
                                    {busRoutes.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.routeNumber}: {r.routeName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Pickup Stop
                                </label>
                                <select
                                    value={busForm.busStopId}
                                    onChange={(e) => {
                                        const stopId = e.target.value;
                                        const currentRoute = busRoutes.find(r => r.id === busForm.busRouteId);
                                        const stop = currentRoute?.stops?.find((s: any) => s.id === stopId);
                                        setBusForm({
                                            ...busForm,
                                            busStopId: stopId,
                                            busFeeAmount: stop?.pickupFee ? String(stop.pickupFee) : busForm.busFeeAmount,
                                        });
                                    }}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="">-- Standard Campus Stop --</option>
                                    {busRoutes
                                        .find(r => r.id === busForm.busRouteId)
                                        ?.stops?.map((s: any) => (
                                            <option key={s.id} value={s.id}>
                                                {s.stopName} (₹{s.pickupFee})
                                            </option>
                                        ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Annual Bus Fee Amount (₹) *
                                </label>
                                <Input
                                    type="number"
                                    value={busForm.busFeeAmount}
                                    onChange={(e) => setBusForm({ ...busForm, busFeeAmount: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Academic Year *
                                </label>
                                <Input
                                    value={busForm.academicYear}
                                    onChange={(e) => setBusForm({ ...busForm, academicYear: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-xl text-xs text-blue-800 dark:text-blue-300 border border-blue-200">
                            <strong>Note:</strong> Allocating this bus fee will add <strong>₹{Number(busForm.busFeeAmount || 0).toLocaleString('en-IN')}</strong> to the student's annual fee dues and prepare their digital transit pass upon fee clearance.
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowBusModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingBusFee} className="bg-amber-600 hover:bg-amber-700 text-white">
                                {submittingBusFee ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Allocate Bus Fee'}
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
                            Record Fee Payment & Email Receipt
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Post payments directly to student ledger. An official receipt will be instantly emailed to the student.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleRecordPayment} className="space-y-4 pt-2">
                        {recordForm.studentRoll && (
                            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-xs space-y-0.5 border border-blue-200">
                                <div className="font-bold text-blue-900 dark:text-blue-200">{recordForm.studentName}</div>
                                <div className="font-mono text-blue-600 dark:text-blue-400">Roll No: {recordForm.studentRoll}</div>
                                {recordForm.studentEmail && (
                                    <div className="text-[11px] text-[hsl(var(--muted-foreground))] flex items-center gap-1 mt-1">
                                        <Mail className="w-3 h-3 text-blue-600" /> Receipt will be sent to: {recordForm.studentEmail}
                                    </div>
                                )}
                            </div>
                        )}

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Student ID or Select Student *
                            </label>
                            <Input
                                placeholder="Student UUID"
                                value={recordForm.studentId}
                                onChange={(e) => setRecordForm({ ...recordForm, studentId: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Amount Paid (₹) *
                                </label>
                                <Input
                                    type="number"
                                    placeholder="e.g. 45000"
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
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="ONLINE">ONLINE / UPI / NETBANKING</option>
                                    <option value="CASH">CASH (CAMPUS COUNTER)</option>
                                    <option value="DD">DEMAND DRAFT (DD)</option>
                                    <option value="CHALLAN">BANK CHALLAN</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Linked Fee Structure (Optional)
                            </label>
                            <select
                                value={recordForm.feeStructureId}
                                onChange={(e) => setRecordForm({ ...recordForm, feeStructureId: e.target.value })}
                                className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                            >
                                <option value="">General Academic Dues</option>
                                {structures.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name} (Year {s.yearLevel || 1} - ₹{s.totalAmount})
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
                                {submittingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Record & Email Receipt'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: Create Fee Structure */}
            <Dialog open={showStructureModal} onOpenChange={setShowStructureModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Plus className="w-5 h-5 text-blue-600" />
                            Create Per-Year Fee Structure
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Set up tuition or institutional fees for specific B.Tech years (1st, 2nd, 3rd, 4th).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateStructure} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Structure Name *
                            </label>
                            <Input
                                placeholder="e.g. 1st Year B.Tech Tuition Fee 2026-2027"
                                value={structureForm.name}
                                onChange={(e) => setStructureForm({ ...structureForm, name: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    B.Tech Year *
                                </label>
                                <select
                                    value={structureForm.yearLevel}
                                    onChange={(e) => setStructureForm({ ...structureForm, yearLevel: Number(e.target.value) })}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value={1}>1st Year (Sem 1-2)</option>
                                    <option value={2}>2nd Year (Sem 3-4)</option>
                                    <option value={3}>3rd Year (Sem 5-6)</option>
                                    <option value={4}>4th Year (Sem 7-8)</option>
                                    <option value={0}>All Years (Transit / Hostel)</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Quota Applicability *
                                </label>
                                <select
                                    value={structureForm.quota}
                                    onChange={(e) => setStructureForm({ ...structureForm, quota: e.target.value })}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="ALL">All Quotas</option>
                                    <option value="CONVENER">Convener Quota (Govt)</option>
                                    <option value="MANAGEMENT">Management / Donation Quota</option>
                                </select>
                            </div>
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
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="TUITION">TUITION</option>
                                    <option value="TRANSPORT">TRANSPORT / BUS</option>
                                    <option value="HOSTEL">HOSTEL & MESS</option>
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
                                    placeholder="e.g. 95000"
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
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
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

            {/* Modal: Edit Fee Structure */}
            <Dialog open={showEditStructureModal} onOpenChange={setShowEditStructureModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Edit3 className="w-5 h-5 text-blue-600" />
                            Edit Fee Structure
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Modify fee amounts and year settings for this structure.
                        </DialogDescription>
                    </DialogHeader>
                    {editingStructure && (
                        <form onSubmit={handleUpdateStructure} className="space-y-4 pt-2">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Structure Name *
                                </label>
                                <Input
                                    value={editingStructure.name}
                                    onChange={(e) => setEditingStructure({ ...editingStructure, name: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                        B.Tech Year *
                                    </label>
                                    <select
                                        value={editingStructure.yearLevel || 1}
                                        onChange={(e) => setEditingStructure({ ...editingStructure, yearLevel: Number(e.target.value) })}
                                        className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                    >
                                        <option value={1}>1st Year (Sem 1-2)</option>
                                        <option value={2}>2nd Year (Sem 3-4)</option>
                                        <option value={3}>3rd Year (Sem 5-6)</option>
                                        <option value={4}>4th Year (Sem 7-8)</option>
                                        <option value={0}>All Years</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                        Total Amount (₹) *
                                    </label>
                                    <Input
                                        type="number"
                                        value={editingStructure.totalAmount}
                                        onChange={(e) => setEditingStructure({ ...editingStructure, totalAmount: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>

                            <DialogFooter className="pt-3">
                                <Button type="button" variant="ghost" onClick={() => setShowEditStructureModal(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={submittingEditStructure} className="bg-blue-600 hover:bg-blue-700">
                                    {submittingEditStructure ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Structure'}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Modal: Edit Student Admission Quota & Govt Record */}
            <Dialog open={showEditStudentModal} onOpenChange={setShowEditStudentModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Landmark className="w-5 h-5 text-emerald-600" />
                            Update Student Admission Quota & Govt Record
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Differentiate between Convener Quota (Govt Scholarship eligible) and Management/Donation seats.
                        </DialogDescription>
                    </DialogHeader>
                    {editingStudent && (
                        <form onSubmit={handleUpdateStudentProfile} className="space-y-4 pt-2">
                            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-xs space-y-0.5 border border-[hsl(var(--border))]">
                                <div className="font-bold text-gray-900 dark:text-gray-100">{editingStudent.student?.user?.name}</div>
                                <div className="font-mono text-blue-600 dark:text-blue-400">Roll: {editingStudent.student?.rollNo}</div>
                                <div className="text-[11px] text-[hsl(var(--muted-foreground))]">
                                    {editingStudent.student?.department?.name} | Year {editingStudent.yearLevel} (Sem {editingStudent.student?.currentSemester})
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Admission Quota Type *
                                </label>
                                <select
                                    value={studentProfileForm.admissionQuota}
                                    onChange={(e) => setStudentProfileForm({ ...studentProfileForm, admissionQuota: e.target.value })}
                                    className="w-full h-10 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] font-semibold"
                                >
                                    <option value="CONVENER">Convener Quota (Govt Counselling / TG EAMCET)</option>
                                    <option value="MANAGEMENT">Management / Donation / NRI Quota</option>
                                </select>
                            </div>

                            {studentProfileForm.admissionQuota === 'CONVENER' && (
                                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl space-y-3 border border-emerald-200">
                                    <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                                        Government Fee Reimbursement (JVD / ePASS)
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-medium text-[hsl(var(--foreground))] block mb-1">
                                                Reimbursement Status
                                            </label>
                                            <select
                                                value={studentProfileForm.govtReimbursementStatus}
                                                onChange={(e) =>
                                                    setStudentProfileForm({ ...studentProfileForm, govtReimbursementStatus: e.target.value })
                                                }
                                                className="w-full h-9 px-2 text-xs rounded border border-emerald-300 bg-[hsl(var(--background))]"
                                            >
                                                <option value="PENDING">PENDING SANCTION</option>
                                                <option value="APPROVED">APPROVED / IN PROCESS</option>
                                                <option value="RELEASED">FUNDS RELEASED</option>
                                                <option value="REJECTED">REJECTED / INELIGIBLE</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-medium text-[hsl(var(--foreground))] block mb-1">
                                                Govt Reimbursement Share (₹)
                                            </label>
                                            <Input
                                                type="number"
                                                value={studentProfileForm.govtReimbursementAmount}
                                                onChange={(e) =>
                                                    setStudentProfileForm({ ...studentProfileForm, govtReimbursementAmount: e.target.value })
                                                }
                                                className="h-9 text-xs"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                        Annual Total Fee (₹) *
                                    </label>
                                    <Input
                                        type="number"
                                        value={studentProfileForm.totalFee}
                                        onChange={(e) => setStudentProfileForm({ ...studentProfileForm, totalFee: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                        Remaining Balance Due (₹) *
                                    </label>
                                    <Input
                                        type="number"
                                        value={studentProfileForm.balanceDue}
                                        onChange={(e) => setStudentProfileForm({ ...studentProfileForm, balanceDue: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>

                            <DialogFooter className="pt-3">
                                <Button type="button" variant="ghost" onClick={() => setShowEditStudentModal(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={submittingStudentProfile} className="bg-emerald-600 hover:bg-emerald-700">
                                    {submittingStudentProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Quota & Record'}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Modal: Add Fee Staff Account */}
            <Dialog open={showStaffModal} onOpenChange={setShowStaffModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Users className="w-5 h-5 text-indigo-600" />
                            Add Fee Management Staff Account
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Create an independent operator account for accounts officers and fee clerks.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateStaff} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Full Name *
                            </label>
                            <Input
                                placeholder="e.g. Accounts Officer"
                                value={staffForm.name}
                                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Email Address *
                            </label>
                            <Input
                                type="email"
                                placeholder="finance.officer@vignan.edu"
                                value={staffForm.email}
                                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Contact Phone
                            </label>
                            <Input
                                placeholder="+91 98480 11223"
                                value={staffForm.phone}
                                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Password (leave empty for default Feeadmin@123)
                            </label>
                            <Input
                                type="password"
                                placeholder="Feeadmin@123"
                                value={staffForm.password}
                                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowStaffModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingStaff} className="bg-indigo-600 hover:bg-indigo-700">
                                {submittingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Fee Staff'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
