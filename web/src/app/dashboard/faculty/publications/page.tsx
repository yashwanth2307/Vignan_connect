'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function FacultyPublicationsPage() {
  const { user } = useAuth();
  const [publications, setPublications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [viewScope, setViewScope] = useState<'mine' | 'all'>('mine');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    journalOrConfName: '',
    publicationType: 'JOURNAL',
    indexedIn: 'SCOPUS',
    doiOrUrl: '',
    publicationDate: new Date().toISOString().slice(0, 10),
    citationCount: 0,
    documentUrl: '',
  });

  const loadPublications = async (scope: 'mine' | 'all' = viewScope) => {
    try {
      setLoading(true);
      const q = scope === 'mine' ? '?facultyOnly=true' : '';
      const data = await api.get<any[]>(`/accreditation/publications${q}`);
      setPublications(data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load publications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPublications(viewScope);
  }, [viewScope]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      setMessage('');
      await api.post('/accreditation/publications', {
        ...form,
        citationCount: Number(form.citationCount) || 0,
      });
      setMessage('Saved! This record is now automatically included in HOD, Admin, and Principal NAAC/NBA/NIRF reports.');
      setForm({
        title: '',
        journalOrConfName: '',
        publicationType: 'JOURNAL',
        indexedIn: 'SCOPUS',
        doiOrUrl: '',
        publicationDate: new Date().toISOString().slice(0, 10),
        citationCount: 0,
        documentUrl: '',
      });
      await loadPublications(viewScope);
    } catch (err: any) {
      setError(err?.message || 'Failed to save publication');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.post(`/accreditation/publications/${id}/delete`, {});
      setPublications((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      setError(err?.message || 'Failed to delete entry');
    }
  };

  const researchCount = publications.filter((p) => !['CERTIFICATE', 'FDP', 'WORKSHOP'].includes(p.publicationType)).length;
  const certCount = publications.filter((p) => ['CERTIFICATE', 'FDP', 'WORKSHOP'].includes(p.publicationType)).length;
  const scopusOrSci = publications.filter((p) => ['SCOPUS', 'SCI', 'WEB_OF_SCIENCE'].includes(p.indexedIn)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Award className="w-7 h-7 text-indigo-600" />
            Publications, Research &amp; Certifications
          </h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {user?.role === 'HOD'
              ? 'Add your department research, journal papers, patents, and FDP certificates. Everything syncs directly into Admin & Principal NAAC/NBA/NIRF reports.'
              : 'Add your research papers, patents, and FDP/certification records. Everything syncs directly into HOD, Admin & Principal Accreditation Reports.'}
          </p>
        </div>
        <div className="flex items-center gap-2 bg-[hsl(var(--muted))] p-1 rounded-xl text-xs font-medium">
          <button
            onClick={() => setViewScope('mine')}
            className={`px-3 py-1.5 rounded-lg transition-all ${viewScope === 'mine' ? 'bg-[hsl(var(--background))] shadow-2xs font-semibold' : ''}`}
          >
            My Submissions
          </button>
          <button
            onClick={() => setViewScope('all')}
            className={`px-3 py-1.5 rounded-lg transition-all ${viewScope === 'all' ? 'bg-[hsl(var(--background))] shadow-2xs font-semibold' : ''}`}
          >
            All Faculty
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Research &amp; Patents</p>
              <p className="text-2xl font-bold">{researchCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Scopus / SCI / WoS</p>
              <p className="text-2xl font-bold">{scopusOrSci}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Certificates &amp; FDPs</p>
              <p className="text-2xl font-bold">{certCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            Add Publication / Research / Certificate
          </CardTitle>
          <CardDescription>
            Automatically mapped to NAAC Criterion 3 (Research &amp; Innovations) and Criterion 6 (Faculty Development).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-1.5">
              <Label>Category / Type *</Label>
              <select
                value={form.publicationType}
                onChange={(e) => setForm({ ...form, publicationType: e.target.value })}
                className="w-full h-10 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm"
              >
                <option value="JOURNAL">Journal Paper (NAAC 3.4.3)</option>
                <option value="CONFERENCE">Conference Paper</option>
                <option value="BOOK_CHAPTER">Book / Book Chapter</option>
                <option value="PATENT">Patent Published / Granted</option>
                <option value="RESEARCH_GRANT">Funded Research Grant</option>
                <option value="CERTIFICATE">Professional Certificate (NAAC 6.3.3)</option>
                <option value="FDP">FDP / STTP Completion</option>
                <option value="WORKSHOP">Workshop / Seminar</option>
              </select>
            </div>
            <div className="md:col-span-5 space-y-1.5">
              <Label>Title (Paper / Patent / Certificate Name) *</Label>
              <Input
                required
                placeholder="e.g. Deep Learning Approaches for Edge IoT Security"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <Label>Indexing / Accrediting Body</Label>
              <select
                value={form.indexedIn}
                onChange={(e) => setForm({ ...form, indexedIn: e.target.value })}
                className="w-full h-10 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm"
              >
                <option value="SCOPUS">Scopus</option>
                <option value="SCI">SCI / SCIE</option>
                <option value="WEB_OF_SCIENCE">Web of Science</option>
                <option value="UGC_CARE">UGC-CARE</option>
                <option value="IEEE">IEEE / Springer</option>
                <option value="NPTEL_AICTE">NPTEL / AICTE / Coursera</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <Label>Journal / Conference / Issuing Organization *</Label>
              <Input
                required
                placeholder="e.g. IEEE Access / NPTEL / Springer"
                value={form.journalOrConfName}
                onChange={(e) => setForm({ ...form, journalOrConfName: e.target.value })}
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <Label>DOI / Credential URL</Label>
              <Input
                placeholder="https://doi.org/..."
                value={form.doiOrUrl}
                onChange={(e) => setForm({ ...form, doiOrUrl: e.target.value })}
              />
            </div>
            <div className="md:col-span-2 space-y-1.5">
              <Label>Date *</Label>
              <Input
                type="date"
                required
                value={form.publicationDate}
                onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
              />
            </div>
            <div className="md:col-span-1 space-y-1.5">
              <Label>Citations</Label>
              <Input
                type="number"
                min={0}
                value={form.citationCount}
                onChange={(e) => setForm({ ...form, citationCount: Number(e.target.value) })}
              />
            </div>
            <div className="md:col-span-2 flex items-end">
              <Button type="submit" disabled={submitting} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Record'}
              </Button>
            </div>
          </form>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {message && (
            <p className="mt-3 text-sm text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {message}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Records List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submitted Records ({publications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 flex justify-center items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading records...
            </div>
          ) : publications.length === 0 ? (
            <p className="py-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
              No publications or certificates added yet. Use the form above to submit your first record.
            </p>
          ) : (
            <div className="space-y-3">
              {publications.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl border border-[hsl(var(--border))] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {p.publicationType}
                      </Badge>
                      <Badge className="text-[10px] bg-indigo-500/10 text-indigo-600 border-0">
                        {p.indexedIn}
                      </Badge>
                      <span className="text-xs text-[hsl(var(--muted-foreground))]">
                        {p.faculty?.user?.name} ({p.faculty?.department?.code})
                      </span>
                    </div>
                    <h4 className="font-semibold text-sm">{p.title}</h4>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {p.journalOrConfName} • {p.publicationDate ? new Date(p.publicationDate).toLocaleDateString() : 'N/A'} • Citations: {p.citationCount || 0}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.doiOrUrl && (
                      <a
                        href={p.doiOrUrl.startsWith('http') ? p.doiOrUrl : `https://doi.org/${p.doiOrUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Link
                      </a>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(p.id)} className="text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
