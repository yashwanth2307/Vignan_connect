'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  ShieldCheck, UserPlus, Mail, KeyRound, Power, History,
  ArrowRightLeft, Loader2, Copy, CheckCircle2, Edit3
} from 'lucide-react';
import api from '@/lib/api';

export function AdminManagementPanel({ departments }: { departments: any[] }) {
  const [data, setData] = useState<{ admins: any[]; invitations: any[]; permissionCatalog: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create direct admin modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    responsibilityLabel: 'Student Admissions & Records Admin',
    departmentScope: '',
    permissions: ['ADD_STUDENTS', 'EDIT_STUDENTS', 'MANAGE_ADMISSIONS'] as string[],
  });

  // Invite admin modal
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    responsibilityLabel: 'Academic Structure & Timetable Admin',
    departmentScope: '',
    permissions: ['MANAGE_DEPARTMENTS', 'MANAGE_SUBJECTS', 'MANAGE_TIMETABLE'] as string[],
  });
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState('');

  // Edit permissions modal
  const [editingAdmin, setEditingAdmin] = useState<any>(null);
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [editLabel, setEditLabel] = useState('');
  const [editScope, setEditScope] = useState('');

  // Reassign modal
  const [reassignFrom, setReassignFrom] = useState<any>(null);
  const [reassignToId, setReassignToId] = useState('');

  // Activity modal
  const [activityData, setActivityData] = useState<any>(null);

  const loadAdmins = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<any>('/users/admins');
      setData(res);
    } catch (err: any) {
      setError(err.message || 'You do not have MANAGE_ADMINS permission.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  const togglePerm = (list: string[], permKey: string, setter: (v: string[]) => void) => {
    if (list.includes(permKey)) setter(list.filter((p) => p !== permKey));
    else setter([...list, permKey]);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users/admins', createForm);
      setShowCreate(false);
      setCreateForm({
        name: '', email: '', phone: '', password: '',
        responsibilityLabel: 'Student Admissions & Records Admin',
        departmentScope: '', permissions: ['ADD_STUDENTS', 'EDIT_STUDENTS'],
      });
      await loadAdmins();
      alert('Independent Admin account created with granular permissions!');
    } catch (err: any) {
      alert(err.message || 'Failed to create admin');
    }
  };

  const handleInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<any>('/users/admins/invite', inviteForm);
      setGeneratedInviteUrl(res.inviteUrl);
      await loadAdmins();
    } catch (err: any) {
      alert(err.message || 'Failed to generate invitation');
    }
  };

  const handleSavePermissions = async () => {
    if (!editingAdmin) return;
    try {
      await api.patch(`/users/admins/${editingAdmin.id}/permissions`, {
        permissions: editPerms,
        responsibilityLabel: editLabel,
        departmentScope: editScope || null,
      });
      setEditingAdmin(null);
      await loadAdmins();
      alert('Admin permissions updated successfully.');
    } catch (err: any) {
      alert(err.message || 'Failed to update permissions');
    }
  };

  const handleToggleSuspend = async (admin: any) => {
    try {
      await api.patch(`/users/admins/${admin.id}/permissions`, { isActive: !admin.isActive });
      await loadAdmins();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle status');
    }
  };

  const handleRevokeSessions = async (admin: any) => {
    if (!confirm(`Revoke all active JWT & refresh sessions for ${admin.email}? They will be forced to sign in again.`)) return;
    try {
      const res = await api.post<any>(`/users/admins/${admin.id}/revoke-sessions`, {});
      alert(res.message || 'Sessions revoked');
      await loadAdmins();
    } catch (err: any) {
      alert(err.message || 'Failed to revoke sessions');
    }
  };

  const handleReassign = async () => {
    if (!reassignFrom || !reassignToId) return;
    try {
      const res = await api.post<any>(`/users/admins/${reassignFrom.id}/reassign`, {
        toAdminId: reassignToId,
        deactivateOutgoing: true,
      });
      setReassignFrom(null);
      setReassignToId('');
      await loadAdmins();
      alert(res.message || 'Responsibilities reassigned.');
    } catch (err: any) {
      alert(err.message || 'Failed to reassign responsibilities');
    }
  };

  const handleViewActivity = async (adminId: string) => {
    try {
      const res = await api.get<any>(`/users/${adminId}/activity`);
      setActivityData(res);
    } catch (err: any) {
      alert(err.message || 'Failed to load activity history');
    }
  };

  if (loading) {
    return <div className="py-12 text-center"><Loader2 className="w-7 h-7 animate-spin mx-auto text-blue-600" /></div>;
  }

  if (error) {
    return (
      <Card className="border-amber-200 bg-amber-50/40 dark:bg-amber-950/20">
        <CardContent className="p-6 text-xs text-amber-800 dark:text-amber-300">
          {error}
        </CardContent>
      </Card>
    );
  }

  const catalog = data?.permissionCatalog || [];
  const admins = data?.admins || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-4 rounded-xl border bg-[hsl(var(--card))]">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" /> Multi-Admin Accounts &amp; Granular PBAC Permissions
          </h3>
          <p className="text-xs text-[hsl(var(--muted-foreground))]">
            Create independent administrator accounts with unique credentials, scoped responsibilities, session revocation, and audit trails.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { setGeneratedInviteUrl(''); setShowInvite(true); }} className="text-xs gap-1.5">
            <Mail className="w-3.5 h-3.5" /> Invite Admin
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5">
            <UserPlus className="w-3.5 h-3.5" /> Create Admin Account
          </Button>
        </div>
      </div>

      {/* Admins List */}
      <div className="grid gap-4">
        {admins.map((admin) => (
          <Card key={admin.id} className={!admin.isActive ? 'opacity-70 border-red-200' : ''}>
            <CardContent className="p-4 flex flex-col lg:flex-row justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{admin.name}</span>
                  <Badge className={admin.role === 'PRINCIPAL' ? 'bg-amber-100 text-amber-800 border-none text-[10px]' : 'bg-blue-100 text-blue-800 border-none text-[10px]'}>
                    {admin.role}
                  </Badge>
                  <Badge className={admin.isActive ? 'bg-emerald-100 text-emerald-700 border-none text-[10px]' : 'bg-red-100 text-red-700 border-none text-[10px]'}>
                    {admin.isActive ? 'Active' : 'Suspended'}
                  </Badge>
                  {admin.responsibilityLabel && (
                    <Badge variant="outline" className="text-[10px]">{admin.responsibilityLabel}</Badge>
                  )}
                </div>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  Login ID: <span className="font-mono font-semibold text-[hsl(var(--foreground))]">{admin.email}</span>
                  {admin.lastLoginAt ? ` • Last Login: ${new Date(admin.lastLoginAt).toLocaleString()}` : ' • Never logged in yet'}
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {(admin.permissions || []).includes('*') ? (
                    <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                      Unrestricted Full Authority (*)
                    </span>
                  ) : (admin.permissions || []).length === 0 ? (
                    <span className="text-[11px] text-amber-600">No granular permissions assigned</span>
                  ) : (
                    admin.permissions.map((p: string) => (
                      <span key={p} className="px-2 py-0.5 rounded bg-[hsl(var(--accent))] text-[10px] font-mono">
                        {p}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {admin.role !== 'PRINCIPAL' && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    onClick={() => {
                      setEditingAdmin(admin);
                      setEditPerms(admin.permissions || []);
                      setEditLabel(admin.responsibilityLabel || '');
                      setEditScope(admin.departmentScope || '');
                    }}
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Permissions
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => handleViewActivity(admin.id)}>
                    <History className="w-3.5 h-3.5" /> Activity
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => handleRevokeSessions(admin)}>
                    <KeyRound className="w-3.5 h-3.5" /> Revoke Sessions
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    onClick={() => { setReassignFrom(admin); setReassignToId(''); }}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Reassign
                  </Button>
                  <Button
                    size="sm"
                    variant={admin.isActive ? 'destructive' : 'default'}
                    className="h-8 text-xs gap-1"
                    onClick={() => handleToggleSuspend(admin)}
                  >
                    <Power className="w-3.5 h-3.5" /> {admin.isActive ? 'Suspend' : 'Activate'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create Direct Admin Modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Independent Admin Account</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateAdmin} className="space-y-3 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="font-semibold block mb-1">Full Name *</label><Input required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} placeholder="Admissions Officer" /></div>
              <div><label className="font-semibold block mb-1">Unique Login Email *</label><Input type="email" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} placeholder="admissions.admin@vignan.edu" /></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="font-semibold block mb-1">Unique Password (min 8 chars) *</label><Input type="password" required value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} /></div>
              <div><label className="font-semibold block mb-1">Responsibility Label</label><Input value={createForm.responsibilityLabel} onChange={(e) => setCreateForm({ ...createForm, responsibilityLabel: e.target.value })} /></div>
            </div>
            <div>
              <label className="font-semibold block mb-1">Operational Department Scope (optional)</label>
              <select value={createForm.departmentScope} onChange={(e) => setCreateForm({ ...createForm, departmentScope: e.target.value })} className="w-full h-9 border rounded-md px-2 bg-transparent">
                <option value="">Institution-Wide Scope</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1.5">Assigned Granular Permissions</label>
              <div className="grid sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto p-2 border rounded-lg">
                {catalog.map((p: any) => (
                  <label key={p.key} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-[hsl(var(--accent))] rounded">
                    <input type="checkbox" checked={createForm.permissions.includes(p.key)} onChange={() => togglePerm(createForm.permissions, p.key, (v) => setCreateForm({ ...createForm, permissions: v }))} />
                    <span>{p.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <Button type="submit" className="w-full bg-blue-600 text-white">Create Admin Account</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invite Admin Modal */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Send Secure Admin Invitation</DialogTitle></DialogHeader>
          {generatedInviteUrl ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Invitation created &amp; emailed! Share this secure activation link:
              </div>
              <div className="p-2.5 rounded border font-mono text-[11px] break-all bg-gray-50 dark:bg-gray-900">{generatedInviteUrl}</div>
              <Button size="sm" onClick={() => navigator.clipboard.writeText(generatedInviteUrl)} className="gap-1.5"><Copy className="w-3.5 h-3.5" /> Copy Invitation Link</Button>
            </div>
          ) : (
            <form onSubmit={handleInviteAdmin} className="space-y-3 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><label className="font-semibold block mb-1">Invitee Name *</label><Input required value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} /></div>
                <div><label className="font-semibold block mb-1">Invitee Email *</label><Input type="email" required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} /></div>
              </div>
              <div><label className="font-semibold block mb-1">Responsibility Label</label><Input value={inviteForm.responsibilityLabel} onChange={(e) => setInviteForm({ ...inviteForm, responsibilityLabel: e.target.value })} /></div>
              <div>
                <label className="font-semibold block mb-1.5">Assign Permissions</label>
                <div className="grid sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto p-2 border rounded-lg">
                  {catalog.map((p: any) => (
                    <label key={p.key} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-[hsl(var(--accent))] rounded">
                      <input type="checkbox" checked={inviteForm.permissions.includes(p.key)} onChange={() => togglePerm(inviteForm.permissions, p.key, (v) => setInviteForm({ ...inviteForm, permissions: v }))} />
                      <span>{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <Button type="submit" className="w-full bg-blue-600 text-white">Generate Secure Invitation</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Permissions Modal */}
      <Dialog open={!!editingAdmin} onOpenChange={(o: boolean) => !o && setEditingAdmin(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Modify Permissions — {editingAdmin?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <div><label className="font-semibold block mb-1">Responsibility Label</label><Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} /></div>
            <div className="grid sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto p-2 border rounded-lg">
              {catalog.map((p: any) => (
                <label key={p.key} className="flex items-center gap-2 cursor-pointer p-1 hover:bg-[hsl(var(--accent))] rounded">
                  <input type="checkbox" checked={editPerms.includes(p.key)} onChange={() => togglePerm(editPerms, p.key, setEditPerms)} />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
            <Button onClick={handleSavePermissions} className="w-full bg-blue-600 text-white">Save Permissions</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reassign Responsibilities Modal */}
      <Dialog open={!!reassignFrom} onOpenChange={(o: boolean) => !o && setReassignFrom(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Reassign Responsibilities — {reassignFrom?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-[hsl(var(--muted-foreground))]">Transfer all permissions from <strong>{reassignFrom?.email}</strong> to another active administrator and suspend the outgoing account.</p>
            <select value={reassignToId} onChange={(e) => setReassignToId(e.target.value)} className="w-full h-9 border rounded-md px-2 bg-transparent">
              <option value="">Select Receiving Administrator...</option>
              {admins.filter((a) => a.id !== reassignFrom?.id && a.isActive && a.role === 'ADMIN').map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.email})</option>
              ))}
            </select>
            <Button disabled={!reassignToId} onClick={handleReassign} className="w-full bg-amber-600 hover:bg-amber-700 text-white">Transfer &amp; Suspend Outgoing Admin</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Activity History Modal */}
      <Dialog open={!!activityData} onOpenChange={(o: boolean) => !o && setActivityData(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Activity &amp; Audit History — {activityData?.user?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-[hsl(var(--muted-foreground))]">Last Login: {activityData?.user?.lastLoginAt ? new Date(activityData.user.lastLoginAt).toLocaleString() : 'None recorded'}</p>
            {(activityData?.auditLogs || []).length === 0 ? (
              <p className="py-6 text-center text-[hsl(var(--muted-foreground))]">No audit actions recorded yet.</p>
            ) : (
              activityData.auditLogs.map((l: any) => (
                <div key={l.id} className="p-2.5 rounded border flex justify-between items-start gap-2">
                  <div>
                    <p className="font-mono font-bold">{l.action}</p>
                    <p className="text-[11px] text-[hsl(var(--muted-foreground))]">{l.entityType} • {l.metaJson}</p>
                  </div>
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))] whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
