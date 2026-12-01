'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Calendar as CalendarIcon, Loader2, Sparkles, Building2, MapPin, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/auth-context';

export default function StudentClubsPage() {
    const { user } = useAuth();
    const [clubs, setClubs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const loadClubs = async () => {
        try {
            const data = await api.get<any[]>('/clubs');
            setClubs(data || []);
        } catch (e: any) { alert(e.message); }
        setLoading(false);
    };

    useEffect(() => { loadClubs(); }, []);

    const joinClub = async (id: string) => {
        if (!confirm('Are you sure you want to join this club?')) return;
        try {
            await api.post(`/clubs/${id}/join`);
            alert('Successfully joined the club.');
            loadClubs();
        } catch (e: any) {
            alert(e.message);
        }
    };

    const leaveClub = async (id: string) => {
        if (!confirm('Are you sure you want to leave this club?')) return;
        try {
            await api.delete(`/clubs/${id}/leave`);
            alert('You have left the club.');
            loadClubs();
        } catch (e: any) {
            alert(e.message);
        }
    };

    const isJoined = (club: any) => club.members?.some((m: any) => m.student?.userId === user?.id);

    const joinedClubs = clubs.filter(isJoined);
    const joinedUpcomingEvents = joinedClubs
        .flatMap((c: any) =>
            (c.events || []).map((ev: any) => ({
                ...ev,
                date: ev.eventDate || ev.date,
                clubName: c.name,
                clubCategory: c.category,
            }))
        )
        .filter((ev: any) => new Date(ev.date).getTime() >= Date.now() - 86400000)
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">
                        Campus Clubs &amp; Upcoming Events
                    </h2>
                    <p className="text-[hsl(var(--muted-foreground))] mt-1">Join clubs to unlock exclusive upcoming workshops, hackathons, and events</p>
                </div>
            </div>

            {!loading && joinedClubs.length > 0 && (
                <Card className="border-indigo-200 dark:border-indigo-900 bg-gradient-to-br from-indigo-50/60 to-blue-50/40 dark:from-indigo-950/30 dark:to-slate-900">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                            <CalendarIcon className="w-5 h-5" />
                            Upcoming Events in Your Joined Clubs ({joinedUpcomingEvents.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {joinedUpcomingEvents.length === 0 ? (
                            <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                No upcoming events scheduled yet across your {joinedClubs.length} joined club(s).
                            </p>
                        ) : (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {joinedUpcomingEvents.map((ev: any) => (
                                    <div key={ev.id} className="p-3.5 rounded-xl bg-white dark:bg-gray-900 border border-indigo-100 dark:border-indigo-900/50 space-y-1.5 shadow-xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <Badge variant="outline" className="text-[10px] text-indigo-600 border-indigo-200">{ev.clubName}</Badge>
                                            <span className="text-[11px] font-semibold text-emerald-600">
                                                {new Date(ev.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </span>
                                        </div>
                                        <p className="font-bold text-sm">{ev.title}</p>
                                        {ev.description && <p className="text-xs text-[hsl(var(--muted-foreground))] line-clamp-2">{ev.description}</p>}
                                        <div className="flex items-center gap-2 text-[11px] text-[hsl(var(--muted-foreground))] pt-1">
                                            <MapPin className="w-3 h-3 text-blue-500" />
                                            <span>{ev.venue || 'Campus Venue'} • {new Date(ev.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {clubs.map((c, i) => {
                        const joined = isJoined(c);
                        const upcoming = (c.events || [])
                            .map((ev: any) => ({ ...ev, date: ev.eventDate || ev.date }))
                            .filter((ev: any) => new Date(ev.date).getTime() >= Date.now() - 86400000);
                        return (
                            <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                                <Card className="h-full hover:shadow-xl transition-all border border-[hsl(var(--border))]/50 overflow-hidden relative flex flex-col justify-between">
                                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
                                    <CardHeader className="pb-3">
                                        <div className="flex justify-between items-start gap-2">
                                            <CardTitle className="text-lg font-bold flex items-center gap-2">
                                                <Building2 className="w-5 h-5 text-indigo-500" />
                                                {c.name}
                                            </CardTitle>
                                            <div className="flex items-center gap-1.5">
                                                {joined && (
                                                    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px]">
                                                        <CheckCircle2 className="w-3 h-3 mr-1" /> Joined
                                                    </Badge>
                                                )}
                                                <Badge variant="outline" className="bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 relative z-10 hover:bg-indigo-100">
                                                    {c.category}
                                                </Badge>
                                            </div>
                                        </div>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))] flex items-center gap-1 mt-2">
                                            <Users className="w-3.5 h-3.5" /> Coordinator: {c.coordinator?.name || 'Faculty Coordinator'}
                                        </p>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <p className="text-sm line-clamp-3">{c.description || 'A vibrant community for students.'}</p>
                                        <div className="flex gap-4 text-xs font-semibold text-[hsl(var(--muted-foreground))]">
                                            <div className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {c._count?.members || 0} Members</div>
                                            <div className="flex items-center gap-1"><CalendarIcon className="w-3.5 h-3.5" /> {c._count?.events || 0} Events</div>
                                        </div>

                                        {joined && upcoming.length > 0 && (
                                            <div className="space-y-1.5 pt-2 border-t border-[hsl(var(--border)/0.4)]">
                                                <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                                    Upcoming Club Events:
                                                </p>
                                                {upcoming.slice(0, 3).map((ev: any) => (
                                                    <div key={ev.id} className="text-xs bg-[hsl(var(--accent))] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="font-semibold truncate">{ev.title}</p>
                                                            <p className="text-[10px] text-[hsl(var(--muted-foreground))] truncate">{ev.venue || 'Campus'}</p>
                                                        </div>
                                                        <span className="text-[10px] font-mono text-indigo-600 shrink-0">
                                                            {new Date(ev.date).toLocaleDateString('en-IN')}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {joined ? (
                                            <Button onClick={() => leaveClub(c.id)} variant="destructive" className="w-full">
                                                Leave Club
                                            </Button>
                                        ) : (
                                            <Button onClick={() => joinClub(c.id)} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/30">
                                                <Sparkles className="w-4 h-4 mr-2" /> Join Club
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            </motion.div>
                        );
                    })}
                    {clubs.length === 0 && (
                        <div className="col-span-full py-12 text-center text-[hsl(var(--muted-foreground))]">
                            <Building2 className="w-12 h-12 mx-auto mb-3 opacity-20" />
                            No clubs have been formed yet.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
