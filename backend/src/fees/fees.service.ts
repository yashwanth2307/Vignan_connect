import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FeesService {
  constructor(private prisma: PrismaService) {}

  // ── Student Dues & Payment Status ──
  async getMyDues(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        department: true,
        feeDues: true,
        feePayments: { orderBy: { paidAt: 'desc' } },
      },
    });

    if (!student) throw new NotFoundException('Student profile not found');

    const activeDues = student.feeDues[0] || {
      academicYear: '2026-2027',
      totalFee: 115000,
      amountPaid: 0,
      balanceDue: 115000,
      status: 'DUE',
    };

    return {
      student: {
        id: student.id,
        rollNo: student.rollNo,
        department: student.department.name,
      },
      dues: activeDues,
      paymentHistory: student.feePayments,
    };
  }

  // ── Fee Structures ──
  async getStructures() {
    return this.prisma.feeStructure.findMany({
      include: {
        department: true,
        installments: { orderBy: { installmentNumber: 'asc' } },
        _count: { select: { payments: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createStructure(data: {
    name: string;
    departmentId?: string;
    academicYear: string;
    totalAmount: number;
    category?: string;
    installments: Array<{ installmentNumber: number; dueDate: Date; amount: number; lateFinePerDay?: number }>;
  }) {
    return this.prisma.feeStructure.create({
      data: {
        name: data.name,
        departmentId: data.departmentId,
        academicYear: data.academicYear,
        totalAmount: data.totalAmount,
        category: data.category || 'TUITION',
        installments: {
          create: data.installments.map((inst) => ({
            installmentNumber: inst.installmentNumber,
            dueDate: new Date(inst.dueDate),
            amount: inst.amount,
            lateFinePerDay: inst.lateFinePerDay || 0,
          })),
        },
      },
      include: { installments: true },
    });
  }

  // ── Record Payment & Generate Receipt ──
  async recordPayment(studentId: string, data: {
    amountPaid: number;
    feeStructureId?: string;
    paymentMode?: string;
    transactionRef?: string;
  }) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
    });

    if (!student) throw new NotFoundException('Student not found');

    const receiptNumber = `VITS-REC-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const txRef = data.transactionRef || `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payment = await this.prisma.feePayment.create({
      data: {
        studentId,
        feeStructureId: data.feeStructureId,
        amountPaid: data.amountPaid,
        paymentMode: data.paymentMode || 'ONLINE',
        transactionRef: txRef,
        receiptNumber,
        status: 'SUCCESS',
        paidAt: new Date(),
      },
    });

    // Update dues ledger
    const existingDues = await this.prisma.feeDues.findFirst({
      where: { studentId },
    });

    if (existingDues) {
      const newPaid = existingDues.amountPaid + data.amountPaid;
      const newBalance = Math.max(0, existingDues.totalFee - newPaid);
      const newStatus = newBalance === 0 ? 'PAID' : 'PARTIAL';

      await this.prisma.feeDues.update({
        where: { id: existingDues.id },
        data: {
          amountPaid: newPaid,
          balanceDue: newBalance,
          status: newStatus,
        },
      });
    }

    return payment;
  }

  async getReceipt(receiptNumber: string) {
    const payment = await this.prisma.feePayment.findUnique({
      where: { receiptNumber },
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
          },
        },
        feeStructure: true,
      },
    });

    if (!payment) throw new NotFoundException('Receipt not found');
    return payment;
  }

  async getAdminOverview() {
    const payments = await this.prisma.feePayment.findMany({
      where: { status: 'SUCCESS' },
      select: { amountPaid: true, paymentMode: true, paidAt: true },
    });

    const totalCollected = payments.reduce((acc, p) => acc + p.amountPaid, 0);

    const dues = await this.prisma.feeDues.findMany({
      select: { totalFee: true, amountPaid: true, balanceDue: true, status: true },
    });

    const totalDues = dues.reduce((acc, d) => acc + d.balanceDue, 0);

    return {
      totalCollected,
      totalDues,
      paidStudentsCount: dues.filter((d) => d.status === 'PAID').length,
      pendingStudentsCount: dues.filter((d) => d.status !== 'PAID').length,
      recentTransactionsCount: payments.length,
    };
  }
}
