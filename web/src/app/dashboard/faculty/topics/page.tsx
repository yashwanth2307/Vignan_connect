'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  BookOpen,
  Calendar,
  ClipboardList,
  Clock,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import api from '@/lib/api';

interface CourseOfferingOption {
  id: string;
  subject: { id: string; code: string; title: string; semesterNumber?: number };
  section: { id: string; name: string };
}

interface TopicRecord {
  id: string;
  courseOfferingId: string;
  date: string;
  hourIndex: number;
  description: string;
  createdAt: string;
  courseOffering: {
    subject: { code: string; title: string };
    section: { name: string };
  };
}

export default function TopicsPage() {
  const [offerings, setOfferings] = useState<CourseOfferingOption[]>([]);
  const [topics, setTopics] = useState<TopicRecord[]>([]);
  const [filterOfferingId, setFilterOfferingId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [form, setForm] = useState({
    courseOfferingId: '',
    date: new Date().toISOString().slice(0, 10),
    hourIndex: 1,
    description: '',
  });

  const loadTopics = async (courseOfferingId?: string) => {
    try {
      setLoading(true);
      setError('');
      const query = courseOfferingId ? `?courseOfferingId=${encodeURIComponent(courseOfferingId)}` : '';
      const res = await api.get<{ offerings: CourseOfferingOption[]; topics: TopicRecord[] }>(
        `/attendance/topics${query}`,
      );
      setOfferings(res.offerings || []);
      setTopics(res.topics || []);
      if (!form.courseOfferingId && res.offerings?.length > 0) {
        setForm((prev) => ({ ...prev, courseOfferingId: res.offerings[0].id }));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load topics taught');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopics(filterOfferingId || undefined);
  }, [filterOfferingId]);

  const handleLogTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.courseOfferingId || !form.description.trim()) {
      setError('Please select a course & section and enter the topic covered.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      setSuccessMsg('');
      await api.post('/attendance/topics', {
        courseOfferingId: form.courseOfferingId,
        date: form.date,
        hourIndex: Number(form.hourIndex) || 1,
        description: form.description.trim(),
      });
      setForm((prev) => ({ ...prev, description: '' }));
      setSuccessMsg('Topic covered saved to your syllabus log.');
      await loadTopics(filterOfferingId || undefined);
    } catch (err: any) {
      setError(err?.message || 'Failed to save topic');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTopic = async (id: string) => {
    try {
      await api.delete(`/attendance/topics/${id}`);
      setTopics((prev) => prev.filter((t) => t.id !== id));
    } catch (err: any) {
      setError(err?.message || 'Failed to delete topic');
    }
  };

  const subjectSummary = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const o of offerings) {
      map.set(o.id, { label: `${o.subject.code} (${o.section.name})`, count: 0 });
    }
    for (const t of topics) {
      const entry = map.get(t.courseOfferingId);
      if (entry) entry.count += 1;
    }
    return Array.from(map.values());
  }, [offerings, topics]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Topics Taught & Syllabus Log</h2>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Log topics covered per allocated subject and section. Attendance class summaries also sync here automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterOfferingId}
            onChange={(e) => setFilterOfferingId(e.target.value)}
            className="h-9 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm"
          >
            <option value="">All Allocated Courses</option>
            {offerings.map((o) => (
              <option key={o.id} value={o.id}>
                {o.subject.code} — {o.subject.title} ({o.section.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Total Topics Logged</p>
              <p className="text-2xl font-bold">{topics.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Allocated Sections</p>
              <p className="text-2xl font-bold">{offerings.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Latest Entry</p>
              <p className="text-sm font-semibold">
                {topics[0] ? new Date(topics[0].date).toLocaleDateString() : 'None yet'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Log New Topic Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            Log Topic Covered
          </CardTitle>
          <CardDescription>Record unit, module, and topic details for your allocated class.</CardDescription>
        </CardHeader>
        <CardContent>
          {offerings.length === 0 && !loading ? (
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              No courses are allocated to your faculty profile yet. Ask Admin/HOD to assign a subject & section.
            </p>
          ) : (
            <form onSubmit={handleLogTopic} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4 space-y-1.5">
                <Label>Subject & Section *</Label>
                <select
                  required
                  value={form.courseOfferingId}
                  onChange={(e) => setForm({ ...form, courseOfferingId: e.target.value })}
                  className="w-full h-10 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm"
                >
                  {offerings.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.subject.code} — {o.subject.title} ({o.section.name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <Label>Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <Label>Period / Hour *</Label>
                <select
                  value={form.hourIndex}
                  onChange={(e) => setForm({ ...form, hourIndex: Number(e.target.value) })}
                  className="w-full h-10 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                    <option key={h} value={h}>
                      Hour {h}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-4 space-y-1.5">
                <Label>Topic / Unit Covered *</Label>
                <div className="flex gap-2">
                  <Input
                    required
                    placeholder="e.g. Unit 3: AVL Trees & Rotations"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                  <Button type="submit" disabled={submitting} className="shrink-0">
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {successMsg && (
            <p className="mt-3 text-sm text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {successMsg}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Coverage Pills */}
      {subjectSummary.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subjectSummary.map((s) => (
            <span
              key={s.label}
              className="px-3 py-1 rounded-full text-xs font-medium bg-[hsl(var(--muted))] text-[hsl(var(--foreground))]"
            >
              {s.label}: <strong>{s.count}</strong> topics
            </span>
          ))}
        </div>
      )}

      {/* Topics List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Logged Topics History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 flex items-center justify-center text-sm text-[hsl(var(--muted-foreground))] gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading topics taught...
            </div>
          ) : topics.length === 0 ? (
            <div className="py-12 text-center text-sm text-[hsl(var(--muted-foreground))]">
              <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30" />
              No topics logged yet for this filter. Use the form above or log a Class Summary after marking attendance.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-left text-xs text-[hsl(var(--muted-foreground))]">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Hour</th>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3">Topic Covered</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {topics.map((t) => (
                    <tr key={t.id} className="border-b border-[hsl(var(--border))]/50 hover:bg-[hsl(var(--muted))]/40">
                      <td className="py-3 px-3 whitespace-nowrap">
                        {new Date(t.date).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 text-xs font-medium">
                          <Clock className="w-3 h-3" /> H{t.hourIndex}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {t.courseOffering.subject.code} — {t.courseOffering.subject.title}
                      </td>
                      <td className="py-3 px-3">{t.courseOffering.section.name}</td>
                      <td className="py-3 px-3">{t.description}</td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteTopic(t.id)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
