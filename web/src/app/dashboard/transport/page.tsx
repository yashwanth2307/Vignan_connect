'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Bus, MapPin, Phone, Users, Clock, Plus, CheckCircle, ShieldCheck
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function TransportPage() {
  const { user } = useAuth();
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Route Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [routeForm, setRouteForm] = useState({
    routeNumber: 'Route 12',
    routeName: 'Dilsukhnagar to Campus',
    startingPoint: 'Dilsukhnagar Bus Depot',
    destination: 'VITS Campus Deshmukhi',
    vehicleNumber: 'TS 08 UB 4512',
    driverName: 'R. Keshava Rao',
    driverPhone: '9848022334',
    totalCapacity: 52,
    stops: [
      { stopName: 'Dilsukhnagar Depot', arrivalTime: '07:30 AM', stopOrder: 1 },
      { stopName: 'LB Nagar Ring Road', arrivalTime: '07:45 AM', stopOrder: 2 },
      { stopName: 'Hayathnagar Junction', arrivalTime: '08:05 AM', stopOrder: 3 },
      { stopName: 'VITS Deshmukhi Campus', arrivalTime: '08:45 AM', stopOrder: 4 },
    ],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadRoutes();
  }, []);

  const loadRoutes = async () => {
    try {
      setLoading(true);
      const data = await api.get<any[]>('/campus-facilities/bus-routes');
      setRoutes(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/campus-facilities/bus-routes', routeForm);
      alert('Bus route and stop schedule saved successfully');
      setShowAddModal(false);
      loadRoutes();
    } catch (err: any) {
      alert(err.message || 'Failed to save route');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStaff = user?.role === 'ADMIN' || user?.role === 'HOD';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Bus className="w-7 h-7 text-blue-600" />
            Institutional Transport & Bus Pass Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            College fleet routes, stop arrival schedules, driver contacts, and student transport allocations.
          </p>
        </div>

        {isStaff && (
          <Button
            onClick={() => setShowAddModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Add Route & Stops
          </Button>
        )}
      </div>

      {/* Routes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {loading ? (
          <div className="col-span-full py-12 text-center text-sm text-gray-400">Loading bus routes...</div>
        ) : routes.length === 0 ? (
          <div className="col-span-full py-12 text-center text-sm text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-800">
            No transport routes registered yet.
          </div>
        ) : (
          routes.map((r) => (
            <Card key={r.id} className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs overflow-hidden">
              <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 flex flex-row items-center justify-between">
                <div>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {r.routeNumber}
                  </span>
                  <CardTitle className="text-base font-bold text-gray-900 dark:text-white mt-1">
                    {r.routeName}
                  </CardTitle>
                </div>
                <span className="text-xs font-mono text-gray-500 bg-white dark:bg-gray-800 px-2 py-1 rounded border border-gray-200 dark:border-gray-700 font-bold">
                  {r.vehicleNumber}
                </span>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-blue-500" /> Driver: <strong>{r.driverName || 'Assigned'}</strong> ({r.driverPhone || 'N/A'})
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-500" /> Capacity: <strong>{r.totalCapacity} Seats</strong>
                  </div>
                </div>

                {/* Stops Timeline */}
                <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-700/60">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Scheduled Stops & Pickup Timings
                  </p>
                  <div className="space-y-1.5">
                    {r.stops?.map((s: any, idx: number) => (
                      <div key={s.id || idx} className="flex items-center justify-between text-xs p-2 rounded-lg bg-gray-50/80 dark:bg-gray-750">
                        <span className="flex items-center gap-2 text-gray-800 dark:text-gray-200 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                          {s.stopName}
                        </span>
                        <span className="font-mono text-gray-500 text-[11px] font-bold">
                          {s.arrivalTime}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add Route Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 dark:border-gray-700 space-y-3">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Bus className="w-5 h-5 text-blue-600" /> Register Bus Route
            </h3>
            <form onSubmit={handleAddRoute} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold">Route Code</Label>
                  <Input
                    required
                    value={routeForm.routeNumber}
                    onChange={(e) => setRouteForm({ ...routeForm, routeNumber: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Vehicle Number</Label>
                  <Input
                    required
                    value={routeForm.vehicleNumber}
                    onChange={(e) => setRouteForm({ ...routeForm, vehicleNumber: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs font-semibold">Route Title</Label>
                <Input
                  required
                  value={routeForm.routeName}
                  onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold">Driver Name</Label>
                  <Input
                    value={routeForm.driverName}
                    onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Driver Phone</Label>
                  <Input
                    value={routeForm.driverPhone}
                    onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="bg-blue-600 text-white">
                  {isSubmitting ? 'Saving...' : 'Save Route Schedule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
