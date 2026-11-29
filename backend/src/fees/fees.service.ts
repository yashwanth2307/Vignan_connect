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

    // If payment is for Transport/Bus, automatically trigger bus-pass activation
    let activatedBusPass: any = null;
    let feeCategory = data.paymentMode;
    if (data.feeStructureId) {
      const fs = await this.prisma.feeStructure.findUnique({
        where: { id: data.feeStructureId },
      });
      if (fs?.category === 'TRANSPORT') {
        activatedBusPass = await this.activateBusPass(
          studentId,
          payment.id,
          fs.academicYear || '2024-2025',
        );
      }
    }

    return {
      payment,
      activatedBusPass,
    };
  }

  // ── Automatic Bus Pass Activation on Verified Bus-Fee Clearance ──
  async activateBusPass(studentId: string, paymentId: string, academicYear: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true, department: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    // Find a matching bus route or assign default route
    let route = await this.prisma.busRoute.findFirst({
      where: { isActive: true },
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });

    if (!route) {
      // Seed default institutional bus route if none exists
      route = await this.prisma.busRoute.create({
        data: {
          routeNumber: 'R-01',
          routeName: 'Dilsukhnagar - LB Nagar - VGNT Campus',
          startingPoint: 'Dilsukhnagar',
          destination: 'VGNT Deshmukhi Campus',
          driverName: 'K. Ramesh',
          driverPhone: '+91 98480 12345',
          vehicleNumber: 'TS 08 UB 4567',
          totalCapacity: 50,
          occupiedSeats: 1,
          stops: {
            create: [
              { stopName: 'Dilsukhnagar Metro', arrivalTime: '07:30 AM', pickupFee: 18000, stopOrder: 1 },
              { stopName: 'Kothapet Fruit Market', arrivalTime: '07:40 AM', pickupFee: 18000, stopOrder: 2 },
              { stopName: 'LB Nagar Ring Road', arrivalTime: '07:55 AM', pickupFee: 16000, stopOrder: 3 },
              { stopName: 'Hayathnagar Depot', arrivalTime: '08:15 AM', pickupFee: 14000, stopOrder: 4 },
              { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
            ],
          },
        },
        include: { stops: true },
      });
    }

    const stop = route.stops[0];
    const yearPart = academicYear.replace(/[^0-9]/g, '').slice(0, 4) || '2024';
    const passNumber = `BP-${yearPart}-${student.rollNo}`;

    const validFrom = new Date();
    const validUntil = new Date();
    validUntil.setFullYear(validUntil.getFullYear() + 1);

    const busPass = await this.prisma.busPass.upsert({
      where: { studentId },
      create: {
        passNumber,
        studentId,
        busRouteId: route.id,
        busStopId: stop.id,
        paymentId,
        academicYear,
        validFrom,
        validUntil,
        status: 'ACTIVE',
      },
      update: {
        passNumber,
        busRouteId: route.id,
        busStopId: stop.id,
        paymentId,
        academicYear,
        validFrom,
        validUntil,
        status: 'ACTIVE',
      },
      include: {
        busRoute: true,
        busStop: true,
      },
    });

    return busPass;
  }

  async getStudentBusPass(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: true,
        department: true,
        section: true,
        regulation: true,
        busPass: {
          include: {
            busRoute: { include: { stops: true } },
            busStop: true,
            payment: true,
          },
        },
      },
    });

    if (!student) throw new NotFoundException('Student not found');
    return {
      student: {
        id: student.id,
        name: student.user.name,
        rollNo: student.rollNo,
        department: student.department.name,
        code: student.department.code,
        section: student.section.name,
        photoUrl: student.photoUrl,
        phone: student.studentPhone || student.user.phone,
      },
      busPass: student.busPass,
    };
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

  // ── All Dues Ledgers for Fee Admin ──
  async getAllDues(query?: { search?: string; status?: string; departmentId?: string }) {
    const where: any = {};
    if (query?.status) where.status = query.status;
    if (query?.departmentId) where.student = { departmentId: query.departmentId };

    if (query?.search) {
      where.student = {
        ...(where.student || {}),
        OR: [
          { rollNo: { contains: query.search, mode: 'insensitive' } },
          { user: { name: { contains: query.search, mode: 'insensitive' } } },
        ],
      };
    }

    return this.prisma.feeDues.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
            section: true,
          },
        },
      },
      orderBy: { balanceDue: 'desc' },
      take: 100,
    });
  }

  // ── Recent Payments List for Fee Admin ──
  async getAllPayments(limit: number = 50) {
    return this.prisma.feePayment.findMany({
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            department: true,
          },
        },
        feeStructure: true,
      },
      orderBy: { paidAt: 'desc' },
      take: limit,
    });
  }
}
