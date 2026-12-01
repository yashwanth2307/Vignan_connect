'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth, UserRole } from '@/contexts/auth-context';
import { useTheme } from 'next-themes';
import {
    LayoutDashboard, Users, Building2, BookOpen, Calendar, ClipboardCheck,
    GraduationCap, FileText, BarChart3, LogOut, Key, X, Loader2, Bell,
    ChevronLeft, ChevronRight, Sun, Moon, Menu,
    UserCircle, Layers, Award, ClipboardList, Video, Code2, Trophy, Upload, MessageCircle, Briefcase,
    CalendarDays, ArrowUpCircle, Ticket, FileSpreadsheet, Camera, Send, Sparkles,
    Bot, CreditCard, Library, Bus, Home, Activity, FileCheck, ShieldCheck, Search
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getInitials } from '@/lib/utils';
import api from '@/lib/api';
import { InstallAppBanner } from '@/components/install-app-banner';

interface NavItem {
    label: string;
    href: string;
    icon: React.ElementType;
    badge?: string;
    requiredPerm?: string;
}

const principalNav: NavItem[] = [
    { label: 'Principal Overview', href: '/dashboard/principal', icon: LayoutDashboard },
    { label: 'Principal AI Advisor', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'Admin Accounts & PBAC', href: '/dashboard/admin/users?tab=admins', icon: ShieldCheck, badge: 'Gov' },
    { label: 'Academic Intelligence', href: '/dashboard/academic-intelligence', icon: Activity },
    { label: 'Accreditation (NAAC/NBA)', href: '/dashboard/admin/accreditation', icon: Award },
    { label: 'Admissions CRM', href: '/dashboard/admin/admissions', icon: FileCheck },
    { label: 'Fee Collection Reports', href: '/dashboard/fee-admin', icon: CreditCard },
    { label: 'Library Overview', href: '/dashboard/library-admin', icon: Library },
    { label: 'Student Talent Discovery', href: '/dashboard/faculty/talent', icon: Sparkles },
    { label: 'Departments', href: '/dashboard/admin/departments', icon: Building2 },
    { label: 'Announcements', href: '/dashboard/admin/announcements', icon: Bell },
    { label: 'Reports', href: '/dashboard/admin/reports', icon: BarChart3 },
];

const adminNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/admin', icon: LayoutDashboard },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'LMS Courses', href: '/dashboard/lms', icon: BookOpen },
    { label: 'Academic Intelligence', href: '/dashboard/academic-intelligence', icon: ShieldCheck, badge: 'New', requiredPerm: 'VIEW_REPORTS' },
    { label: 'Accreditation (NAAC/NBA)', href: '/dashboard/admin/accreditation', icon: Award, requiredPerm: 'VIEW_REPORTS' },
    { label: 'Admissions Pipeline', href: '/dashboard/admin/admissions', icon: FileCheck, requiredPerm: 'MANAGE_ADMISSIONS' },
    { label: 'Fee Administration', href: '/dashboard/fee-admin', icon: CreditCard, requiredPerm: 'MANAGE_FEES' },
    { label: 'Library Circulation', href: '/dashboard/library-admin', icon: Library, requiredPerm: 'MANAGE_LIBRARY' },
    { label: 'Departments', href: '/dashboard/admin/departments', icon: Building2, requiredPerm: 'MANAGE_DEPARTMENTS' },
    { label: 'Sections', href: '/dashboard/admin/sections', icon: Layers, requiredPerm: 'MANAGE_DEPARTMENTS' },
    { label: 'Regulations', href: '/dashboard/admin/regulations', icon: FileText, requiredPerm: 'MANAGE_SUBJECTS' },
    { label: 'Subjects', href: '/dashboard/admin/subjects', icon: BookOpen, requiredPerm: 'MANAGE_SUBJECTS' },
    { label: 'Users & Multi-Admin', href: '/dashboard/admin/users', icon: Users, requiredPerm: 'ADD_STUDENTS' },
    { label: 'Course Offerings', href: '/dashboard/admin/course-offerings', icon: GraduationCap, requiredPerm: 'MANAGE_SUBJECTS' },
    { label: 'Timetable', href: '/dashboard/admin/timetable', icon: Calendar, requiredPerm: 'MANAGE_TIMETABLE' },
    { label: 'Attendance', href: '/dashboard/admin/attendance', icon: ClipboardCheck, requiredPerm: 'MANAGE_ATTENDANCE' },
    { label: 'Online Classes', href: '/dashboard/admin/online-classes', icon: Video },
    { label: 'Academic Calendar', href: '/dashboard/admin/academic-calendar', icon: CalendarDays, requiredPerm: 'MANAGE_TIMETABLE' },
    { label: 'Semester Promotion', href: '/dashboard/admin/semester-promotion', icon: ArrowUpCircle, requiredPerm: 'EDIT_STUDENTS' },
    { label: 'Groups', href: '/dashboard/faculty/groups', icon: MessageCircle },
    { label: 'Code Arena', href: '/dashboard/code-arena', icon: Code2 },
    { label: 'Clubs', href: '/dashboard/admin/clubs', icon: Sparkles },
    { label: 'Magazine', href: '/dashboard/admin/magazine', icon: FileText },
    { label: 'Gallery', href: '/dashboard/admin/gallery', icon: Camera },
    { label: 'Announcements', href: '/dashboard/admin/announcements', icon: Bell },
    { label: 'Events', href: '/dashboard/admin/events', icon: Sparkles },
    { label: 'Requests', href: '/dashboard/requests', icon: Send },
    { label: 'Reports', href: '/dashboard/admin/reports', icon: BarChart3, requiredPerm: 'VIEW_REPORTS' },
];

const hodNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/hod', icon: LayoutDashboard },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'LMS Courses', href: '/dashboard/lms', icon: BookOpen },
    { label: 'Academic Intelligence', href: '/dashboard/academic-intelligence', icon: ShieldCheck },
    { label: 'Accreditation Metrics', href: '/dashboard/admin/accreditation', icon: Award },
    { label: 'Sections', href: '/dashboard/admin/sections', icon: Layers },
    { label: 'Faculty Workload', href: '/dashboard/faculty/workload', icon: Activity },
    { label: 'Faculty Directory', href: '/dashboard/admin/users', icon: Users },
    { label: 'Subjects', href: '/dashboard/admin/subjects', icon: BookOpen },
    { label: 'Course Offerings', href: '/dashboard/admin/course-offerings', icon: GraduationCap },
    { label: 'Timetable', href: '/dashboard/admin/timetable', icon: Calendar },
    { label: 'Attendance', href: '/dashboard/admin/attendance', icon: ClipboardCheck },
    { label: 'Library Catalog', href: '/dashboard/library', icon: Library },
    { label: 'Online Classes', href: '/dashboard/admin/online-classes', icon: Video },
    { label: 'Academic Calendar', href: '/dashboard/admin/academic-calendar', icon: CalendarDays },
    { label: 'Semester Promotion', href: '/dashboard/admin/semester-promotion', icon: ArrowUpCircle },
    { label: 'Groups', href: '/dashboard/faculty/groups', icon: MessageCircle },
    { label: 'Code Arena', href: '/dashboard/code-arena', icon: Code2 },
    { label: 'Clubs', href: '/dashboard/admin/clubs', icon: Sparkles },
    { label: 'Requests', href: '/dashboard/requests', icon: Send },
    { label: 'Marks Upload', href: '/dashboard/faculty/marks', icon: FileSpreadsheet },
    { label: 'Reports', href: '/dashboard/admin/reports', icon: BarChart3 },
];

const examCellNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/exam-cell', icon: LayoutDashboard },
    { label: 'AI Exam Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'Exam Sessions', href: '/dashboard/exam-cell/sessions', icon: Calendar },
    { label: 'Marks Verification', href: '/dashboard/exam-cell/evaluation', icon: ClipboardCheck },
    { label: 'Results', href: '/dashboard/exam-cell/results', icon: Award },
    { label: 'Hall Tickets', href: '/dashboard/exam-cell/scripts', icon: Ticket },
    { label: 'Subjects', href: '/dashboard/admin/subjects', icon: BookOpen },
    { label: 'Reports', href: '/dashboard/admin/reports', icon: BarChart3 },
];

const facultyNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/faculty', icon: LayoutDashboard },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'Student Talent Discovery', href: '/dashboard/faculty/talent', icon: Sparkles, badge: 'AI' },
    { label: 'Course LMS', href: '/dashboard/lms', icon: BookOpen },
    { label: 'Workload & Leave', href: '/dashboard/faculty/workload', icon: Activity },
    { label: 'Academic Risk Alerts', href: '/dashboard/academic-intelligence', icon: ShieldCheck },
    { label: 'My Classes', href: '/dashboard/faculty/classes', icon: BookOpen },
    { label: 'Timetable', href: '/dashboard/faculty/timetable', icon: Calendar },
    { label: 'Attendance', href: '/dashboard/faculty/attendance', icon: ClipboardCheck },
    { label: 'Marks Upload', href: '/dashboard/faculty/marks', icon: FileSpreadsheet },
    { label: 'Topics Taught', href: '/dashboard/faculty/topics', icon: ClipboardList },
    { label: 'Library Catalog', href: '/dashboard/library', icon: Library },
    { label: 'Online Classes', href: '/dashboard/admin/online-classes', icon: Video },
    { label: 'Academic Calendar', href: '/dashboard/admin/academic-calendar', icon: CalendarDays },
    { label: 'Groups', href: '/dashboard/faculty/groups', icon: MessageCircle },
    { label: 'Code Arena', href: '/dashboard/code-arena', icon: Code2 },
    { label: 'Clubs', href: '/dashboard/faculty/clubs', icon: Sparkles },
    { label: 'Magazine', href: '/dashboard/admin/magazine', icon: FileText },
    { label: 'Gallery', href: '/dashboard/admin/gallery', icon: Camera },
    { label: 'Evaluation', href: '/dashboard/faculty/evaluation', icon: Award },
    { label: 'Requests', href: '/dashboard/requests', icon: Send },
];

const studentNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/student', icon: LayoutDashboard },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'Professional Profile', href: '/dashboard/student/profile', icon: Code2, badge: 'Career' },
    { label: 'Course LMS', href: '/dashboard/lms', icon: BookOpen },
    { label: 'Placement Drives', href: '/dashboard/student/placements', icon: Briefcase },
    { label: 'Internship Portal', href: '/dashboard/student/internships', icon: Award, badge: 'New' },
    { label: 'Fee Dues & Receipts', href: '/dashboard/fees', icon: CreditCard },
    { label: 'Digital Bus Pass', href: '/dashboard/student/bus-pass', icon: Bus },
    { label: 'Library Books', href: '/dashboard/library', icon: Library },
    { label: 'Timetable', href: '/dashboard/student/timetable', icon: Calendar },
    { label: 'Attendance', href: '/dashboard/student/attendance', icon: ClipboardCheck },
    { label: 'Marks & Results', href: '/dashboard/student/marks', icon: BarChart3 },
    { label: 'Hall Tickets', href: '/dashboard/student/hall-tickets', icon: FileText },
    { label: 'Code Arena', href: '/dashboard/code-arena', icon: Code2 },
    { label: 'Online Classes', href: '/dashboard/admin/online-classes', icon: Video },
    { label: 'Groups', href: '/dashboard/student/groups', icon: MessageCircle },
    { label: 'Clubs', href: '/dashboard/student/clubs', icon: Sparkles },
    { label: 'Requests', href: '/dashboard/requests', icon: Send },
];

const feeAdminNav: NavItem[] = [
    { label: 'Fee Administration', href: '/dashboard/fee-admin', icon: CreditCard },
    { label: 'Fee Structures & Ledgers', href: '/dashboard/fee-admin', icon: FileSpreadsheet },
];

const libraryAdminNav: NavItem[] = [
    { label: 'Library Circulation Desk', href: '/dashboard/library-admin', icon: Library },
    { label: 'Book Inventory & Barcodes', href: '/dashboard/library', icon: BookOpen },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
];

const tpoNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard/tpo', icon: LayoutDashboard },
    { label: 'Placement Drives', href: '/dashboard/tpo/drives', icon: Briefcase },
    { label: 'Applications', href: '/dashboard/tpo/applications', icon: ClipboardList },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot },
    { label: 'Announcements', href: '/dashboard/admin/announcements', icon: FileText },
    { label: 'Reports', href: '/dashboard/tpo/reports', icon: BarChart3 },
];

const parentNav: NavItem[] = [
    { label: 'Ward Academic Overview', href: '/dashboard/parent', icon: LayoutDashboard },
    { label: 'Fee Dues & Receipts', href: '/dashboard/fees', icon: CreditCard },
    { label: 'AI Campus Assistant', href: '/dashboard/ai-assistant', icon: Bot, badge: 'AI' },
    { label: 'Campus Notices', href: '/dashboard/admin/announcements', icon: Bell },
];

function getNavItems(role: UserRole, permissions?: string[]): NavItem[] {
    switch (role) {
        case 'PRINCIPAL': return principalNav;
        case 'ADMIN': {
            const perms = permissions || [];
            // Wildcard '*' or legacy empty perms => full admin navigation
            if (perms.includes('*') || perms.length === 0) return adminNav;
            return adminNav.filter((item) => {
                if (!item.requiredPerm) return true;
                if (item.href === '/dashboard/admin/users' && (perms.includes('MANAGE_ADMINS') || perms.includes('ADD_FACULTY') || perms.includes('EDIT_STUDENTS'))) {
                    return true;
                }
                return perms.includes(item.requiredPerm);
            });
        }
        case 'HOD': return hodNav;
        case 'EXAM_CELL': return examCellNav;
        case 'FACULTY': return facultyNav;
        case 'STUDENT': return studentNav;
        case 'TPO': return tpoNav;
        case 'PARENT': return parentNav;
        case 'FEE_ADMIN': return feeAdminNav;
        case 'LIBRARY_ADMIN': return libraryAdminNav;
        case 'ALUMNI': return studentNav;
        default: return [];
    }
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const { user, logout } = useAuth();
    const pathname = usePathname();
    const { theme, setTheme } = useTheme();

    const [showChangePassword, setShowChangePassword] = useState(false);
    const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '' });
    const [passLoading, setPassLoading] = useState(false);

    const handleChangePassword = async () => {
        try {
            setPassLoading(true);
            await api.post('/auth/change-password', passForm);
            alert('Password changed successfully! You will be logged out dynamically to re-authenticate.');
            setShowChangePassword(false);
            setTimeout(() => logout(), 500);
        } catch (err: any) {
            alert(err.message || 'Failed to change password');
        } finally {
            setPassLoading(false);
        }
    };

    if (!user) return null;

    const navItems = getNavItems(user.role, user.permissions);

    const sidebarContent = (
        <div className="flex flex-col h-full">
            {/* Logo */}
            <div className="p-4 flex items-center gap-3 border-b border-[hsl(var(--border)/0.5)]">
                <div className="w-10 h-10 rounded-full shadow-sm flex items-center justify-center overflow-hidden shrink-0 bg-white">
                    <img src="/images/logo.png" alt="Vignan Logo" className="w-9 h-9 object-contain" />
                </div>
                <AnimatePresence>
                    {!collapsed && (
                        <motion.div
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: 'auto' }}
                            exit={{ opacity: 0, width: 0 }}
                            className="overflow-hidden whitespace-nowrap"
                        >
                            <p className="font-bold text-sm tracking-widest text-blue-700 dark:text-blue-400">VIGNAN</p>
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">CONNECT</p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Nav */}
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {navItems.map((item, i) => {
                    const isActive = pathname === item.href || (item.href !== '/dashboard/admin' && item.href !== '/dashboard/faculty' && item.href !== '/dashboard/student' && pathname.startsWith(item.href));
                    return (
                        <motion.div
                            key={item.href}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                        >
                            <Link
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group",
                                    isActive
                                        ? "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-md"
                                        : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))]"
                                )}
                            >
                                <item.icon className={cn("w-5 h-5 shrink-0", isActive ? "" : "group-hover:scale-110 transition-transform")} />
                                <AnimatePresence>
                                    {!collapsed && (
                                        <motion.div
                                            initial={{ opacity: 0, width: 0 }}
                                            animate={{ opacity: 1, width: 'auto' }}
                                            exit={{ opacity: 0, width: 0 }}
                                            className="overflow-hidden whitespace-nowrap flex items-center justify-between flex-1"
                                        >
                                            <span>{item.label}</span>
                                            {item.badge && (
                                                <span className={cn(
                                                    "text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ml-auto",
                                                    item.badge === 'AI' ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" :
                                                    item.badge === 'New' ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" :
                                                    "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                                )}>
                                                    {item.badge}
                                                </span>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </Link>
                        </motion.div>
                    );
                })}
            </nav>

            {/* Bottom */}
            <div className="p-3 border-t border-[hsl(var(--border)/0.5)] space-y-2">
                <button
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))] w-full transition-all"
                >
                    {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
                </button>
                <div className="flex items-center gap-3 px-3 py-2">
                    <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold shrink-0">
                        {getInitials(user.name)}
                    </div>
                    {!collapsed && (
                        <div className="overflow-hidden flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{user.name}</p>
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))] truncate">{user.role}</p>
                        </div>
                    )}
                </div>
                <button
                    onClick={() => setShowChangePassword(true)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] w-full transition-all"
                >
                    <Key className="w-5 h-5" />
                    {!collapsed && <span>Change Password</span>}
                </button>
                <button
                    onClick={logout}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 w-full transition-all"
                >
                    <LogOut className="w-5 h-5" />
                    {!collapsed && <span>Logout</span>}
                </button>
            </div>
        </div>
    );

    return (
        <div className="flex h-screen overflow-hidden bg-[hsl(var(--background))]">
            {/* Desktop Sidebar */}
            <motion.aside
                initial={false}
                animate={{ width: collapsed ? 72 : 260 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                className="hidden lg:flex flex-col border-r border-[hsl(var(--border)/0.5)] bg-[hsl(var(--card))] relative z-20"
            >
                {sidebarContent}
                <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-[hsl(var(--primary))] text-white flex items-center justify-center shadow-lg hover:scale-110 transition-transform z-30"
                >
                    {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
                </button>
            </motion.aside>

            {/* Mobile Overlay */}
            <AnimatePresence>
                {mobileOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.5 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black z-40 lg:hidden"
                            onClick={() => setMobileOpen(false)}
                        />
                        <motion.aside
                            initial={{ x: -280 }}
                            animate={{ x: 0 }}
                            exit={{ x: -280 }}
                            transition={{ type: 'spring', damping: 25 }}
                            className="fixed left-0 top-0 bottom-0 w-[260px] bg-[hsl(var(--card))] z-50 lg:hidden shadow-2xl"
                        >
                            {sidebarContent}
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>

            {/* Main */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <InstallAppBanner />
                {/* Top Bar */}
                <header className="h-16 border-b border-[hsl(var(--border)/0.5)] bg-[hsl(var(--card)/0.8)] backdrop-blur-xl flex items-center justify-between px-4 lg:px-6 z-10">
                    <div className="flex items-center gap-3">
                        <button onClick={() => setMobileOpen(true)} className="lg:hidden">
                            <Menu className="w-6 h-6" />
                        </button>
                        <div>
                            <h1 className="text-lg font-bold">
                                {navItems.find(i => pathname === i.href || (i.href !== '/dashboard/admin' && i.href !== '/dashboard/faculty' && i.href !== '/dashboard/student' && pathname.startsWith(i.href)))?.label || 'Dashboard'}
                            </h1>
                            <p className="text-xs text-[hsl(var(--muted-foreground))]">Vignan Institute of Technology and Science</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {user?.role !== 'FEE_ADMIN' && (
                            <Link
                                href="/dashboard/ai-assistant"
                                className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 transition-colors shadow-xs"
                            >
                                <Bot className="w-4 h-4 text-indigo-500 animate-pulse" />
                                <span>AI Campus Assistant</span>
                            </Link>
                        )}
                        <Link
                            href="/dashboard/admin/announcements"
                            className="p-2 rounded-lg text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--foreground))] transition-colors relative"
                            title="Announcements"
                        >
                            <Bell className="w-5 h-5" />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600" />
                        </Link>
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-4 lg:p-6 relative">
                    {/* Subtle logo watermark */}
                    <div className="pointer-events-none fixed bottom-4 right-4 opacity-[0.04] z-0">
                        <img src="/images/logo.png" alt="" className="w-40 h-40" />
                    </div>
                    <motion.div
                        key={pathname}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="relative z-[1]"
                    >
                        {children}
                    </motion.div>
                </main>
            </div>

            {/* Change Password Modal */}
            <AnimatePresence>
                {showChangePassword && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-2xl w-full max-w-sm p-6 shadow-2xl"
                        >
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">Change Password</h3>
                                <button onClick={() => setShowChangePassword(false)} className="p-1 rounded-full hover:bg-[hsl(var(--accent))]">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="space-y-4">
                                <p className="text-sm text-[hsl(var(--muted-foreground))]">Create a strong, new password below.</p>
                                <div className="space-y-1">
                                    <Label>Current Password</Label>
                                    <Input
                                        type="password"
                                        placeholder="Current Password"
                                        value={passForm.currentPassword}
                                        onChange={e => setPassForm({ ...passForm, currentPassword: e.target.value })}
                                        disabled={passLoading}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label>New Password</Label>
                                    <Input
                                        type="password"
                                        placeholder="New Password"
                                        value={passForm.newPassword}
                                        onChange={e => setPassForm({ ...passForm, newPassword: e.target.value })}
                                        disabled={passLoading}
                                    />
                                </div>
                                <Button className="w-full" disabled={passLoading} onClick={handleChangePassword}>
                                    {passLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Password'}
                                </Button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
