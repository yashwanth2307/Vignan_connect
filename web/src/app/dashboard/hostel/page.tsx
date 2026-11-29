'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Home, Bed, AlertCircle, Plus, CheckCircle, Clock,
  Wrench, ShieldCheck, MessageSquare
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function HostelPage() {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'rooms' | 'complaints'>('rooms');

  // Complaint Modal
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintForm, setComplaintForm] = useState({
    category: 'HOSTEL',
    title: '',
    description: '',
    location: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadHostel();
  }, []);

  const loadHostel = async () => {
    try {
      setLoading(true);
      const [blks, cmps] = await Promise.all([
        api.get<any[]>('/campus-facilities/hostel-blocks'),
        api.get<any[]>('/campus-facilities/complaints'),
      ]);
      setBlocks(blks);
      setComplaints(cmps);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/campus-facilities/complaints', complaintForm);
      alert('Maintenance complaint logged successfully');
      setShowComplaintModal(false);
      setComplaintForm({ category: 'HOSTEL', title: '', description: '', location: '' });
      loadHostel();
    } catch (err: any) {
      alert(err.message || 'Failed to submit complaint');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Home className="w-7 h-7 text-indigo-600" />
            Hostel Facilities & Campus Maintenance
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Hostel block allocations, bed capacity management, and facility ticket resolution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setShowComplaintModal(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 shadow-xs"
          >
            <Wrench className="w-4 h-4" /> Log Complaint / Issue
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          onClick={() => setActiveTab('rooms')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'rooms'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          Hostel Blocks & Rooms ({blocks.length})
        </button>
        <button
          onClick={() => setActiveTab('complaints')}
          className={`pb-2 px-1 text-sm font-semibold transition-colors relative ${
            activeTab === 'complaints'
              ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600'
              : 'text-gray-400 hover:text-gray-700'
          }`}
        >
          Campus Service Complaints ({complaints.length})
        </button>
      </div>

      {/* Tab 1: Hostel Blocks */}
      {activeTab === 'rooms' && (
        <div className="space-y-4">
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-400">Loading blocks...</div>
          ) : blocks.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-800">
              No hostel blocks configured yet.
            </div>
          ) : (
            blocks.map((b) => (
              <Card key={b.id} className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs overflow-hidden">
                <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 flex flex-row items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {b.gender} Block
                    </span>
                    <CardTitle className="text-base font-bold text-gray-900 dark:text-white mt-1">
                      {b.name}
                    </CardTitle>
                    <p className="text-xs text-gray-400 mt-0.5">Warden: {b.wardenName || 'Campus Administration'} ({b.wardenPhone || 'N/A'})</p>
                  </div>
                </CardHeader>
                <CardContent className="p-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                    {b.rooms?.map((rm: any) => {
                      const isFull = rm.occupiedBeds >= rm.capacity;
                      return (
                        <div
                          key={rm.id}
                          className={`p-3 rounded-xl border text-center space-y-1 ${
                            isFull
                              ? 'bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-900'
                              : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                          }`}
                        >
                          <p className="font-bold text-sm text-gray-900 dark:text-white">
                            Room {rm.roomNumber}
                          </p>
                          <p className="text-[11px] text-gray-500">Floor {rm.floor}</p>
                          <span
                            className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                              isFull
                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            }`}
                          >
                            {rm.occupiedBeds} / {rm.capacity} Beds
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Complaints */}
      {activeTab === 'complaints' && (
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-0 overflow-x-auto">
            {complaints.length === 0 ? (
              <div className="p-12 text-center text-sm text-gray-400">
                No active complaints reported. All facilities operating normally.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                    <th className="p-3.5 pl-5">Issue / Complaint</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Location</th>
                    <th className="p-3.5">Logged Date</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 pr-5">Resolution Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {complaints.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750">
                      <td className="p-3.5 pl-5">
                        <p className="font-semibold text-gray-900 dark:text-white">{c.title}</p>
                        <p className="text-gray-400 text-[11px]">{c.description}</p>
                      </td>
                      <td className="p-3.5">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 uppercase">
                          {c.category}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-600 dark:text-gray-300">{c.location || 'Campus'}</td>
                      <td className="p-3.5 text-gray-500">
                        {new Date(c.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            c.status === 'RESOLVED'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="p-3.5 pr-5 text-gray-500">
                        {c.resolutionNotes || 'In queue with maintenance team'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-3">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-indigo-600" /> Lodge Campus Service Ticket
            </h3>
            <form onSubmit={handleCreateComplaint} className="space-y-3">
              <div>
                <Label className="text-xs font-semibold">Category</Label>
                <select
                  value={complaintForm.category}
                  onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                  className="w-full mt-1 p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                >
                  <option value="HOSTEL">Hostel Room & Amenities</option>
                  <option value="TRANSPORT">College Transport & Bus</option>
                  <option value="INFRASTRUCTURE">Classroom / Lab Infrastructure</option>
                  <option value="CANTEEN">Canteen & Mess</option>
                  <option value="WIFI_IT">Campus Wi-Fi / Systems</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Complaint Title</Label>
                <Input
                  required
                  placeholder="e.g. AC cooling issue in Room 204"
                  value={complaintForm.title}
                  onChange={(e) => setComplaintForm({ ...complaintForm, title: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Location / Room Number</Label>
                <Input
                  placeholder="e.g. Boys Block A, Room 204"
                  value={complaintForm.location}
                  onChange={(e) => setComplaintForm({ ...complaintForm, location: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Detailed Description</Label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the issue in detail..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  className="w-full mt-1 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowComplaintModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-indigo-600 text-white">
                  {isSubmitting ? 'Submitting...' : 'Register Complaint'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
