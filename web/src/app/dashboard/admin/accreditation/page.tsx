'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Award, FileText, CheckCircle, Upload, Plus,
  ExternalLink, BarChart3, Layers, BookCheck, ShieldCheck
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function AccreditationPage() {
  const { user } = useAuth();
  const [frameworks, setFrameworks] = useState<any[]>([]);
  const [selectedFramework, setSelectedFramework] = useState<any | null>(null);
  const [publications, setPublications] = useState<any[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'criteria' | 'publications' | 'metrics'>('criteria');

  // Evidence Upload Modal
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [selectedCriteria, setSelectedCriteria] = useState<any | null>(null);
  const [evidenceForm, setEvidenceForm] = useState({
    title: '',
    description: '',
    documentUrl: '',
    academicYear: '2026-2027',
    metricValue: 100,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadAccreditation();
  }, []);

  const loadAccreditation = async () => {
    try {
      setLoading(true);
      const [fws, pubs, sum] = await Promise.all([
        api.get<any[]>('/accreditation/frameworks'),
        api.get<any[]>('/accreditation/publications'),
        api.get<any>('/accreditation/summary').catch(() => null),
      ]);
      setFrameworks(fws);
      if (fws.length > 0) setSelectedFramework(fws[0]);
      setPublications(pubs);
      setSummary(sum);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCriteria) return;
    try {
      setIsSubmitting(true);
      await api.post(`/accreditation/criteria/${selectedCriteria.id}/evidence`, evidenceForm);
      alert('Accreditation evidence document linked successfully');
      setShowEvidenceModal(false);
      setEvidenceForm({
        title: '',
        description: '',
        documentUrl: '',
        academicYear: '2026-2027',
        metricValue: 100,
      });
      loadAccreditation();
    } catch (err: any) {
      alert(err.message || 'Failed to upload evidence');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportReport = () => {
    const headers = ['Faculty', 'Department', 'Type', 'Title', 'Journal/Conference/Issuer', 'Indexed In', 'Citations', 'Date', 'DOI/URL'];
    const rows = publications.map((p: any) => [
      p.faculty?.user?.name || '',
      p.faculty?.department?.code || '',
      p.publicationType || 'JOURNAL',
      p.title || '',
      p.journalOrConfName || '',
      p.indexedIn || '',
      String(p.citationCount ?? 0),
      p.publicationDate ? new Date(p.publicationDate).toISOString().slice(0, 10) : '',
      p.doiOrUrl || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vignan_Accreditation_Publications_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Award className="w-7 h-7 text-indigo-600" />
            Accreditation Management (NAAC / NBA / NIRF)
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Version-aware criteria hierarchies, faculty &amp; HOD research publication tracking, and centralized audit evidence vault.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleExportReport} variant="outline" className="text-xs flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-indigo-600" /> Export Report (CSV)
          </Button>
        </div>
      </div>

      {/* What Accreditation Criteria Do (Explainer) */}
      <Card className="bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900">
        <CardContent className="p-4 text-xs text-gray-700 dark:text-gray-300 space-y-1.5">
          <p className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Role of Accreditation Criteria (NAAC, NBA &amp; NIRF)
          </p>
          <p>
            <strong>NAAC (Criteria 1–7)</strong> grades the overall college (A++, A+, A) based on Curriculum, LMS Teaching-Learning, <strong>Faculty/HOD Research &amp; Patents (Criterion 3)</strong>, Infrastructure, Student Placements (Criterion 5), and Faculty FDPs/Certificates (Criterion 6). <strong>NBA</strong> accredits individual B.Tech programs on Outcome-Based Education (CO-PO attainment &amp; Student-Faculty Ratio), while <strong>NIRF</strong> ranks colleges nationally using Research &amp; Citations (RP) + Graduation Outcomes (GO). Every publication, patent, or certificate added by Faculty or HODs automatically feeds these reports.
          </p>
        </CardContent>
      </Card>

      {/* Institutional Metrics Overview */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">NIRF Readiness Index</span>
              <p className="text-xl font-black text-indigo-600 mt-1">{summary.nirfReadinessIndex}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">NAAC Projected Grade</span>
              <p className="text-xl font-black text-emerald-600 mt-1">{summary.naacCycleGrade}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Student-Faculty Ratio</span>
              <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">{summary.studentFacultyRatio}</p>
            </CardContent>
          </Card>
          <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
            <CardContent className="p-4">
              <span className="text-[11px] font-semibold text-gray-400 uppercase">Placement Attainment</span>
              <p className="text-xl font-bold text-blue-600 mt-1">{summary.placementRate}%</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          onClick={() => setActiveTab('criteria')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'criteria'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          Accreditation Criteria & Evidence
        </button>
        <button
          onClick={() => setActiveTab('publications')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'publications'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          Faculty Research & Publications ({publications.length})
        </button>
      </div>

      {/* Tab 1: Criteria Tree & Evidence Repository */}
      {activeTab === 'criteria' && (
        <div className="space-y-4">
          {frameworks.map((fw) => (
            <Card key={fw.id} className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs overflow-hidden">
              <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 flex flex-row items-center justify-between">
                <div>
                  <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {fw.code} • Year {fw.year}
                  </span>
                  <CardTitle className="text-base font-bold text-gray-900 dark:text-white mt-1">
                    {fw.name}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-gray-100 dark:divide-gray-700/60">
                {fw.criteria?.map((c: any) => (
                  <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-gray-50/40 dark:hover:bg-gray-750 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                          Criterion {c.code}
                        </span>
                        <span className="text-xs font-semibold text-gray-400">
                          Weightage: {c.weightage} Pts
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                        {c.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedCriteria(c);
                          setShowEvidenceModal(true);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs shadow-xs"
                      >
                        <Upload className="w-3.5 h-3.5 mr-1.5" /> Link Evidence
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Tab 2: Publications */}
      {activeTab === 'publications' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            {publications.length === 0 ? (
              <div className="p-12 text-center text-sm text-gray-400">
                No faculty publications logged yet for this reporting cycle.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                    <th className="p-3.5 pl-5">Paper / Book / Patent Title</th>
                    <th className="p-3.5">Faculty Author</th>
                    <th className="p-3.5">Journal / Conference</th>
                    <th className="p-3.5">Indexing</th>
                    <th className="p-3.5">Publication Date</th>
                    <th className="p-3.5 pr-5">Citations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {publications.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750">
                      <td className="p-3.5 pl-5 font-semibold text-gray-900 dark:text-white">
                        {p.title}
                      </td>
                      <td className="p-3.5 text-gray-600 dark:text-gray-300">
                        {p.faculty?.user?.name}
                      </td>
                      <td className="p-3.5 text-gray-500">{p.journalOrConfName}</td>
                      <td className="p-3.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 uppercase">
                          {p.indexedIn}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-500">
                        {p.publicationDate ? new Date(p.publicationDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'N/A'}
                      </td>
                      <td className="p-3.5 pr-5 font-bold text-indigo-600">{p.citationCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Upload Evidence Modal */}
      {showEvidenceModal && selectedCriteria && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600" /> Link Audit Evidence (Criterion {selectedCriteria.code})
            </h3>
            <form onSubmit={handleUploadEvidence} className="space-y-3">
              <div>
                <Label className="text-xs font-semibold">Evidence Document Title</Label>
                <Input
                  required
                  placeholder="e.g. Stakeholder Feedback Curriculum Analysis 2026"
                  value={evidenceForm.title}
                  onChange={(e) => setEvidenceForm({ ...evidenceForm, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Drive / Repository PDF Link</Label>
                <Input
                  required
                  placeholder="https://drive.google.com/evidence.pdf"
                  value={evidenceForm.documentUrl}
                  onChange={(e) => setEvidenceForm({ ...evidenceForm, documentUrl: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Academic Year</Label>
                <Input
                  value={evidenceForm.academicYear}
                  onChange={(e) => setEvidenceForm({ ...evidenceForm, academicYear: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowEvidenceModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-indigo-600 text-white">
                  {isSubmitting ? 'Linking...' : 'Save Evidence'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
