'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  CreditCard, CheckCircle, Clock, AlertCircle, Printer,
  Receipt, ShieldCheck, DollarSign, ArrowUpRight
} from 'lucide-react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/auth-context';

export default function FeesManagementPage() {
  const { user } = useAuth();
  const [duesData, setDuesData] = useState<any | null>(null);
  const [structures, setStructures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState<number>(25000);
  const [paymentMode, setPaymentMode] = useState('ONLINE');
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedReceipt, setGeneratedReceipt] = useState<any | null>(null);

  useEffect(() => {
    loadFees();
  }, []);

  const loadFees = async () => {
    try {
      setLoading(true);
      const [dues, structs] = await Promise.all([
        api.get<any>('/fees/my-dues').catch(() => null),
        api.get<any[]>('/fees/structures').catch(() => []),
      ]);
      setDuesData(dues);
      setStructures(structs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleMakePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duesData?.student?.id) return;
    try {
      setIsProcessing(true);
      const payment = await api.post<any>('/fees/pay', {
        studentId: duesData.student.id,
        amountPaid: Number(payAmount),
        paymentMode,
      });
      const receipt = await api.get<any>(`/fees/receipts/${payment.receiptNumber}`);
      setGeneratedReceipt(receipt);
      loadFees();
    } catch (err: any) {
      alert(err.message || 'Payment processing failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const dues = duesData?.dues;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-7 h-7 text-emerald-600" />
            Institutional Fees & Dues Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tuition fee schedules, installment breakdowns, verified digital receipts, and real-time dues ledger.
          </p>
        </div>

        {dues && dues.balanceDue > 0 && (
          <Button
            onClick={() => {
              setGeneratedReceipt(null);
              setShowPayModal(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 shadow-xs"
          >
            <CreditCard className="w-4 h-4" /> Pay Installment
          </Button>
        )}
      </div>

      {/* Dues Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase text-gray-400">Total Academic Fee</span>
            <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">
              ₹{(dues?.totalFee ?? 115000).toLocaleString('en-IN')}
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Academic Year {dues?.academicYear || '2026-2027'}</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase text-emerald-600">Total Amount Paid</span>
            <h3 className="text-2xl font-black text-emerald-600 mt-1">
              ₹{(dues?.amountPaid ?? 0).toLocaleString('en-IN')}
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">Verified institutional receipts logged</p>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase text-red-500">Balance Pending</span>
            <h3 className="text-2xl font-black text-red-600 mt-1">
              ₹{(dues?.balanceDue ?? 115000).toLocaleString('en-IN')}
            </h3>
            <p className="text-[11px] text-gray-400 mt-1">
              Status: <span className="font-bold uppercase text-amber-600">{dues?.status || 'DUE'}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Payment History / Receipts */}
      <Card className="bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-xs">
        <CardHeader className="p-5 border-b border-gray-100 dark:border-gray-700">
          <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-600" /> Payment History & Verified Digital Receipts
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {duesData?.paymentHistory?.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400">
              No payments logged yet for this academic cycle.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850 text-gray-500 font-semibold uppercase">
                  <th className="p-3.5 pl-5">Receipt Number</th>
                  <th className="p-3.5">Transaction Ref</th>
                  <th className="p-3.5">Date & Time</th>
                  <th className="p-3.5">Payment Mode</th>
                  <th className="p-3.5">Amount Paid</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 pr-5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {duesData?.paymentHistory?.map((p: any) => (
                  <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750 transition-colors">
                    <td className="p-3.5 pl-5 font-mono font-bold text-gray-900 dark:text-white">
                      {p.receiptNumber}
                    </td>
                    <td className="p-3.5 font-mono text-gray-500">{p.transactionRef}</td>
                    <td className="p-3.5 text-gray-500">
                      {new Date(p.paidAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="p-3.5 font-medium">{p.paymentMode}</td>
                    <td className="p-3.5 font-bold text-emerald-600">
                      ₹{p.amountPaid.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        {p.status}
                      </span>
                    </td>
                    <td className="p-3.5 pr-5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const r = await api.get<any>(`/fees/receipts/${p.receiptNumber}`);
                          setGeneratedReceipt(r);
                          setShowPayModal(true);
                        }}
                        className="text-[11px] h-7 px-2"
                      >
                        <Printer className="w-3.5 h-3.5 mr-1" /> View Receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Pay Modal / Digital Receipt Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 dark:border-gray-700 space-y-4">
            {generatedReceipt ? (
              <div className="space-y-4">
                <div className="border border-gray-200 dark:border-gray-700 p-5 rounded-xl bg-gray-50/50 dark:bg-gray-900/50 space-y-3 font-sans">
                  <div className="text-center border-b border-gray-200 dark:border-gray-700 pb-3">
                    <p className="font-bold text-sm tracking-wider text-blue-700 dark:text-blue-400">
                      VIGNAN INSTITUTE OF TECHNOLOGY AND SCIENCE
                    </p>
                    <p className="text-[11px] text-gray-500">Official Fee Payment Acknowledgement</p>
                    <span className="inline-block mt-1 font-mono text-xs font-bold px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800">
                      {generatedReceipt.receiptNumber}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-400">Student Name:</span>
                      <p className="font-semibold text-gray-900 dark:text-white">
                        {generatedReceipt.student?.user?.name}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-400">Roll Number:</span>
                      <p className="font-mono font-semibold text-gray-900 dark:text-white">
                        {generatedReceipt.student?.rollNo}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-400">Department:</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">
                        {generatedReceipt.student?.department?.name}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-400">Date Paid:</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">
                        {new Date(generatedReceipt.paidAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <span className="font-bold text-sm">Amount Paid:</span>
                    <span className="text-lg font-black text-emerald-600">
                      ₹{generatedReceipt.amountPaid?.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowPayModal(false)}>
                    Close
                  </Button>
                  <Button onClick={() => window.print()} className="bg-blue-600 text-white flex items-center gap-1.5">
                    <Printer className="w-4 h-4" /> Print Receipt
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleMakePayment} className="space-y-4">
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-600" /> Record Fee Payment
                </h3>
                <p className="text-xs text-gray-500">
                  Payment is verified server-side and immediately generates an official institutional receipt.
                </p>

                <div>
                  <Label className="text-xs font-semibold">Payment Amount (₹)</Label>
                  <Input
                    type="number"
                    required
                    min={1000}
                    max={dues?.balanceDue || 115000}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="mt-1 font-mono text-base font-bold"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold">Payment Mode</Label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full mt-1 p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs"
                  >
                    <option value="ONLINE">UPI / Net Banking / Online Gateway</option>
                    <option value="CHALLAN">Bank Challan</option>
                    <option value="DD">Demand Draft (DD)</option>
                    <option value="CASH">Accounts Cash Counter</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowPayModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isProcessing} size="sm" className="bg-emerald-600 text-white">
                    {isProcessing ? 'Verifying...' : 'Confirm & Generate Receipt'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
