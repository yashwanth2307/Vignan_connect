'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
    Library,
    BookOpen,
    Barcode,
    Clock,
    AlertCircle,
    CheckCircle2,
    Plus,
    Search,
    RotateCcw,
    BookmarkCheck,
    Loader2,
    Users,
} from 'lucide-react';
import api from '@/lib/api';

export default function LibraryAdminDashboard() {
    const [stats, setStats] = useState<any>(null);
    const [borrows, setBorrows] = useState<any[]>([]);
    const [books, setBooks] = useState<any[]>([]);
    const [staffList, setStaffList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Modal state for adding library staff account
    const [showStaffModal, setShowStaffModal] = useState(false);
    const [staffForm, setStaffForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
    });
    const [submittingStaff, setSubmittingStaff] = useState(false);

    const [searchBorrows, setSearchBorrows] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [searchBooks, setSearchBooks] = useState('');

    // Modal state for issue book
    const [showIssueModal, setShowIssueModal] = useState(false);
    const [issueForm, setIssueForm] = useState({
        barcode: '',
        userId: '',
        rollOrEmpNo: '',
        daysAllowed: 14,
    });
    const [submittingIssue, setSubmittingIssue] = useState(false);

    // Modal state for add book
    const [showAddBookModal, setShowAddBookModal] = useState(false);
    const [bookForm, setBookForm] = useState({
        title: '',
        author: '',
        isbn: '',
        publisher: '',
        category: 'Computer Science',
        totalCopies: 3,
        shelfLocation: 'Stack-A2',
    });
    const [submittingBook, setSubmittingBook] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const [statsRes, borrowsRes, booksRes, staffRes] = await Promise.all([
                api.get<any>('/library/admin/stats').catch(() => null),
                api.get<any[]>('/library/admin/borrows').catch(() => []),
                api.get<any[]>('/library/books').catch(() => []),
                api.get<any[]>('/users?role=LIBRARY_ADMIN').catch(() => []),
            ]);

            setStats(statsRes);
            setBorrows(borrowsRes || []);
            setBooks(booksRes || []);
            setStaffList(staffRes || []);
        } catch (err) {
            console.error('Failed to load library data:', err);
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
                role: 'LIBRARY_ADMIN',
                password: staffForm.password || undefined,
            });
            setShowStaffModal(false);
            setStaffForm({ name: '', email: '', phone: '', password: '' });
            await loadData();
            alert('New Library Staff account created successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to create Library Staff account');
        } finally {
            setSubmittingStaff(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleIssueBook = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingIssue(true);
            await api.post('/library/borrow', {
                barcode: issueForm.barcode,
                userId: issueForm.userId || issueForm.rollOrEmpNo,
                rollOrEmpNo: issueForm.rollOrEmpNo,
                daysAllowed: Number(issueForm.daysAllowed),
            });
            setShowIssueModal(false);
            setIssueForm({ barcode: '', userId: '', rollOrEmpNo: '', daysAllowed: 14 });
            await loadData();
            alert('Book issued successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to issue book');
        } finally {
            setSubmittingIssue(false);
        }
    };

    const handleReturnBook = async (borrowId: string) => {
        if (!confirm('Confirm return of this book copy? Any overdue fine will be automatically calculated.')) return;
        try {
            const res: any = await api.post(`/library/return/${borrowId}`);
            if (res.fineAmount > 0) {
                alert(`Book returned successfully! An overdue fine of ₹${res.fineAmount} was assessed.`);
            } else {
                alert('Book returned on time! No fine assessed.');
            }
            await loadData();
        } catch (err: any) {
            alert(err.message || 'Failed to process return');
        }
    };

    const handleAddBook = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmittingBook(true);
            await api.post('/library/books', {
                ...bookForm,
                totalCopies: Number(bookForm.totalCopies),
            });
            setShowAddBookModal(false);
            setBookForm({
                title: '',
                author: '',
                isbn: '',
                publisher: '',
                category: 'Computer Science',
                totalCopies: 3,
                shelfLocation: 'Stack-A2',
            });
            await loadData();
            alert('Book added and barcode copies generated successfully!');
        } catch (err: any) {
            alert(err.message || 'Failed to add book');
        } finally {
            setSubmittingBook(false);
        }
    };

    const filteredBorrows = borrows.filter((b) => {
        const matchesSearch =
            !searchBorrows ||
            b.rollOrEmpNo?.toLowerCase().includes(searchBorrows.toLowerCase()) ||
            b.bookCopy?.barcode?.toLowerCase().includes(searchBorrows.toLowerCase()) ||
            b.bookCopy?.book?.title?.toLowerCase().includes(searchBorrows.toLowerCase());
        const matchesStatus = !statusFilter || b.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const filteredBooks = books.filter(
        (b) =>
            !searchBooks ||
            b.title?.toLowerCase().includes(searchBooks.toLowerCase()) ||
            b.author?.toLowerCase().includes(searchBooks.toLowerCase()) ||
            b.isbn?.toLowerCase().includes(searchBooks.toLowerCase())
    );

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
                        <Library className="w-6 h-6 text-blue-600" />
                        Library Circulation & Inventory Desk
                    </h2>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        Official circulation management, barcode accessioning, checkout, return processing, and overdue tracking.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <Button onClick={() => setShowIssueModal(true)} className="gap-2 bg-blue-600 hover:bg-blue-700">
                        <BookmarkCheck className="w-4 h-4" />
                        Issue Book Copy
                    </Button>
                    <Button onClick={() => setShowAddBookModal(true)} variant="outline" className="gap-2">
                        <Plus className="w-4 h-4" />
                        Add Title & Barcodes
                    </Button>
                    <Button onClick={() => setShowStaffModal(true)} variant="outline" className="gap-2 border-emerald-300 text-emerald-700 dark:text-emerald-300">
                        <Users className="w-4 h-4" />
                        Add Library Staff
                    </Button>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border border-blue-200/50 dark:border-blue-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                            <BookOpen className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Catalog Titles
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {stats?.totalBooks || books.length}
                            </h3>
                            <p className="text-xs text-blue-600 mt-0.5">Unique Subject Volumes</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-emerald-200/50 dark:border-emerald-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                            <Barcode className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Barcode Copies
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {stats?.totalCopies || 0}
                            </h3>
                            <p className="text-xs text-emerald-600 mt-0.5">Total Physical Units</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-purple-200/50 dark:border-purple-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center shrink-0">
                            <BookmarkCheck className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Active Borrows
                            </p>
                            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {stats?.activeBorrows || 0}
                            </h3>
                            <p className="text-xs text-purple-600 mt-0.5">Currently Checked Out</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border border-rose-200/50 dark:border-rose-900/30">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                            <Clock className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">
                                Overdue Items
                            </p>
                            <h3 className="text-2xl font-bold text-rose-600">
                                {stats?.overdueBorrows || 0}
                            </h3>
                            <p className="text-xs text-rose-600/80 mt-0.5">Fines Accruing (₹5/day)</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Tabs */}
            <Tabs defaultValue="circulation" className="space-y-4">
                <TabsList className="bg-[hsl(var(--muted))] p-1 rounded-xl">
                    <TabsTrigger value="circulation" className="gap-2">
                        <RotateCcw className="w-4 h-4" />
                        Circulation Desk ({borrows.length})
                    </TabsTrigger>
                    <TabsTrigger value="inventory" className="gap-2">
                        <BookOpen className="w-4 h-4" />
                        Book Inventory & Accessions ({books.length})
                    </TabsTrigger>
                    <TabsTrigger value="staff" className="gap-2">
                        <Users className="w-4 h-4" />
                        Library Staff Accounts ({staffList.length})
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: Circulation Desk */}
                <TabsContent value="circulation" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <CardTitle className="text-lg font-bold">Active & Past Circulation Records</CardTitle>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Track checkouts, return dates, and execute returns with automatic overdue calculations.
                                </p>
                            </div>
                            <div className="flex items-center gap-3 w-full sm:w-auto">
                                <div className="relative flex-1 sm:w-64">
                                    <Search className="w-4 h-4 absolute left-3 top-3 text-[hsl(var(--muted-foreground))]" />
                                    <Input
                                        placeholder="Search roll, barcode, title..."
                                        value={searchBorrows}
                                        onChange={(e) => setSearchBorrows(e.target.value)}
                                        className="pl-9 h-9"
                                    />
                                </div>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="h-9 px-3 text-xs rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="BORROWED">BORROWED</option>
                                    <option value="RETURNED">RETURNED</option>
                                </select>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] text-xs uppercase font-medium">
                                        <tr>
                                            <th className="px-4 py-3">Borrower / Roll</th>
                                            <th className="px-4 py-3">Book Title</th>
                                            <th className="px-4 py-3">Barcode / Accession</th>
                                            <th className="px-4 py-3">Issue Date</th>
                                            <th className="px-4 py-3">Due Date</th>
                                            <th className="px-4 py-3 text-center">Fine (₹)</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                            <th className="px-4 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[hsl(var(--border))]">
                                        {filteredBorrows.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="text-center py-8 text-[hsl(var(--muted-foreground))]">
                                                    No circulation records found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredBorrows.map((b) => {
                                                const isOverdue =
                                                    b.status === 'BORROWED' && new Date(b.dueDate) < new Date();
                                                return (
                                                    <tr key={b.id} className="hover:bg-[hsl(var(--muted)/0.5)]">
                                                        <td className="px-4 py-3 font-mono font-semibold text-blue-600">
                                                            {b.rollOrEmpNo}
                                                        </td>
                                                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100 max-w-[200px] truncate">
                                                            {b.bookCopy?.book?.title || 'Unknown Title'}
                                                        </td>
                                                        <td className="px-4 py-3 font-mono text-xs">
                                                            <div>{b.bookCopy?.barcode || 'N/A'}</div>
                                                            <div className="text-[10px] text-[hsl(var(--muted-foreground))]">
                                                                {b.bookCopy?.accessionNumber}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 text-xs">
                                                            {new Date(b.issueDate).toLocaleDateString()}
                                                        </td>
                                                        <td className="px-4 py-3 text-xs">
                                                            <span
                                                                className={
                                                                    isOverdue ? 'text-rose-600 font-bold' : 'text-gray-700 dark:text-gray-300'
                                                                }
                                                            >
                                                                {new Date(b.dueDate).toLocaleDateString()}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 text-center font-mono font-semibold">
                                                            {b.fineAmount > 0 ? (
                                                                <span className="text-rose-600">₹{b.fineAmount}</span>
                                                            ) : (
                                                                '₹0'
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            <Badge
                                                                variant={b.status === 'RETURNED' ? 'secondary' : 'default'}
                                                                className={
                                                                    b.status === 'RETURNED'
                                                                        ? 'bg-slate-500 text-white font-mono text-[10px]'
                                                                        : isOverdue
                                                                        ? 'bg-rose-600 text-white font-mono text-[10px]'
                                                                        : 'bg-blue-600 text-white font-mono text-[10px]'
                                                                }
                                                            >
                                                                {isOverdue ? 'OVERDUE' : b.status}
                                                            </Badge>
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            {b.status === 'BORROWED' && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="text-xs h-7 gap-1"
                                                                    onClick={() => handleReturnBook(b.id)}
                                                                >
                                                                    <RotateCcw className="w-3 h-3 text-emerald-600" />
                                                                    Return
                                                                </Button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 2: Book Inventory */}
                <TabsContent value="inventory" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <CardTitle className="text-lg font-bold">Institutional Book Catalog & Physical Copies</CardTitle>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Each book has barcode identifiers and individual accession numbers for circulation scanning.
                                </p>
                            </div>
                            <div className="relative w-full sm:w-64">
                                <Search className="w-4 h-4 absolute left-3 top-3 text-[hsl(var(--muted-foreground))]" />
                                <Input
                                    placeholder="Search title, author, ISBN..."
                                    value={searchBooks}
                                    onChange={(e) => setSearchBooks(e.target.value)}
                                    className="pl-9 h-9"
                                />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {filteredBooks.map((book) => (
                                    <Card key={book.id} className="border border-[hsl(var(--border))]">
                                        <CardContent className="p-4 space-y-3">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                                        {book.title}
                                                    </h4>
                                                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                                        By {book.author}
                                                    </p>
                                                </div>
                                                <Badge variant="outline" className="text-[10px]">
                                                    {book.category}
                                                </Badge>
                                            </div>

                                            <div className="text-xs space-y-1 bg-[hsl(var(--muted))] p-2.5 rounded-lg font-mono">
                                                <div className="flex justify-between">
                                                    <span className="text-[hsl(var(--muted-foreground))]">ISBN:</span>
                                                    <span>{book.isbn || 'N/A'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-[hsl(var(--muted-foreground))]">Shelf:</span>
                                                    <span>{book.shelfLocation || 'Stack-A1'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-[hsl(var(--muted-foreground))]">Availability:</span>
                                                    <span className="font-bold text-emerald-600">
                                                        {book.availableCopies} / {book.totalCopies} Available
                                                    </span>
                                                </div>
                                            </div>

                                            <div>
                                                <p className="text-[11px] font-semibold text-[hsl(var(--muted-foreground))] mb-1">
                                                    Physical Barcode Copies ({book.copies?.length || 0}):
                                                </p>
                                                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                                                    {book.copies?.map((copy: any) => (
                                                        <span
                                                            key={copy.id}
                                                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                                                copy.status === 'AVAILABLE'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40'
                                                                    : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40'
                                                            }`}
                                                        >
                                                            {copy.barcode}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TAB 3: Library Staff Accounts */}
                <TabsContent value="staff" className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3 flex flex-row justify-between items-center">
                            <div>
                                <CardTitle className="text-lg font-bold">Library Administration Team</CardTitle>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    Create separate credentials for librarians and circulation desk assistants.
                                </p>
                            </div>
                            <Button size="sm" onClick={() => setShowStaffModal(true)} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
                                <Plus className="w-4 h-4" />
                                Add Library Staff
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] text-xs uppercase font-medium">
                                        <tr>
                                            <th className="px-4 py-3">Staff Name</th>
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
                                                    No additional library staff accounts created yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            staffList.map((st) => (
                                                <tr key={st.id} className="hover:bg-[hsl(var(--muted)/0.5)]">
                                                    <td className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">
                                                        {st.name}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs text-emerald-600">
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

            {/* Modal: Add Library Staff Account */}
            <Dialog open={showStaffModal} onOpenChange={setShowStaffModal}>
                <DialogContent className="sm:max-w-[440px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Users className="w-5 h-5 text-emerald-600" />
                            Create Library Staff Account
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateStaff} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Librarian / Assistant Full Name *
                            </label>
                            <Input
                                placeholder="e.g. R. Madhavi (Circulation Desk)"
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
                                placeholder="e.g. libdesk2@vignan.edu"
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
                                placeholder="e.g. 9848054321"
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
                            <Button type="submit" disabled={submittingStaff} className="bg-emerald-600 hover:bg-emerald-700">
                                {submittingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Library Account'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: Issue Book */}
            <Dialog open={showIssueModal} onOpenChange={setShowIssueModal}>
                <DialogContent className="sm:max-w-[440px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <BookmarkCheck className="w-5 h-5 text-blue-600" />
                            Issue Book to Student / Faculty
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleIssueBook} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Book Copy Barcode *
                            </label>
                            <Input
                                placeholder="Scan or enter barcode (e.g. BAR-COM-82191)"
                                value={issueForm.barcode}
                                onChange={(e) => setIssueForm({ ...issueForm, barcode: e.target.value })}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Student Roll No or Faculty Emp ID *
                            </label>
                            <Input
                                placeholder="e.g. 21891A0501 / EMP-1042"
                                value={issueForm.rollOrEmpNo}
                                onChange={(e) => setIssueForm({ ...issueForm, rollOrEmpNo: e.target.value })}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Borrow Duration (Days) *
                            </label>
                            <Input
                                type="number"
                                value={issueForm.daysAllowed}
                                onChange={(e) => setIssueForm({ ...issueForm, daysAllowed: Number(e.target.value) })}
                                required
                            />
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowIssueModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingIssue} className="bg-blue-600 hover:bg-blue-700">
                                {submittingIssue ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm & Issue'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal: Add Book */}
            <Dialog open={showAddBookModal} onOpenChange={setShowAddBookModal}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Plus className="w-5 h-5 text-blue-600" />
                            Add Book & Generate Barcode Copies
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleAddBook} className="space-y-4 pt-2">
                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Title *
                            </label>
                            <Input
                                placeholder="e.g. Clean Architecture"
                                value={bookForm.title}
                                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Author *
                                </label>
                                <Input
                                    placeholder="e.g. Robert C. Martin"
                                    value={bookForm.author}
                                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    ISBN
                                </label>
                                <Input
                                    placeholder="e.g. 978-0134494166"
                                    value={bookForm.isbn}
                                    onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Category
                                </label>
                                <Input
                                    value={bookForm.category}
                                    onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                    Total Copies to Generate *
                                </label>
                                <Input
                                    type="number"
                                    value={bookForm.totalCopies}
                                    onChange={(e) => setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })}
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-medium text-[hsl(var(--foreground))] block mb-1">
                                Shelf Location
                            </label>
                            <Input
                                placeholder="e.g. Stack-A3"
                                value={bookForm.shelfLocation}
                                onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-3">
                            <Button type="button" variant="ghost" onClick={() => setShowAddBookModal(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submittingBook} className="bg-blue-600 hover:bg-blue-700">
                                {submittingBook ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Generate Copies'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
