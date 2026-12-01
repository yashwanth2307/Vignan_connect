import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';

function calculateStudentYear(student: { currentYear?: number | null; currentSemester?: number | null }): number {
  if (student.currentSemester && student.currentSemester >= 1 && student.currentSemester <= 8) {
    return Math.ceil(student.currentSemester / 2);
  }
  if (student.currentYear && student.currentYear >= 1 && student.currentYear <= 4) {
    return student.currentYear;
  }
  return 1;
}

const DEFAULT_YEAR_FEES: Record<number, number> = {
  1: 95000,
  2: 85000,
  3: 85000,
  4: 80000,
};

@Injectable()
export class FeesService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
  ) {}

  // ── Student Dues & Payment Status ──
  async getMyDues(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        department: true,
        section: true,
        feeDues: true,
        feePayments: { orderBy: { paidAt: 'desc' } },
        busPass: true,
      },
    });

    if (!student) throw new NotFoundException('Student profile not found');

    const yearLevel = calculateStudentYear(student);
    const busFee = (student as any).busFee || 0;
    const defaultTotal = (DEFAULT_YEAR_FEES[yearLevel] || 85000) + busFee;

    const activeDues = student.feeDues[0] || {
      academicYear: '2026-2027',
      yearLevel,
      totalFee: defaultTotal,
      amountPaid: 0,
      balanceDue: defaultTotal,
      status: 'DUE',
      busFee,
      busPassStatus: (student as any).usesBus ? 'PENDING_PAYMENT' : 'INACTIVE',
      govtDues: (student as any).admissionQuota === 'CONVENER' ? 35000 : 0,
      govtStatus: (student as any).govtReimbursementStatus || 'PENDING',
    };

    return {
      student: {
        id: student.id,
        rollNo: student.rollNo,
        department: student.department.name,
        section: student.section?.name,
        yearLevel,
        currentSemester: student.currentSemester,
        admissionQuota: (student as any).admissionQuota || 'CONVENER',
        govtReimbursementStatus: (student as any).govtReimbursementStatus || 'NA',
        govtReimbursementAmount: (student as any).govtReimbursementAmount || 0,
        usesBus: (student as any).usesBus || false,
        busFee: (student as any).busFee || 0,
      },
      dues: activeDues,
      paymentHistory: student.feePayments,
      busPass: student.busPass,
    };
  }

  // ── Fee Structures (Year-wise & Quota-wise) ──
  async getStructures() {
    return (this.prisma as any).feeStructure.findMany({
      include: {
        department: true,
        installments: { orderBy: { installmentNumber: 'asc' } },
        _count: { select: { payments: true } },
      },
      orderBy: [{ yearLevel: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createStructure(data: {
    name: string;
    departmentId?: string;
    academicYear: string;
    totalAmount: number;
    category?: string;
    yearLevel?: number;
    quota?: string;
    installments?: Array<{ installmentNumber: number; dueDate: Date; amount: number; lateFinePerDay?: number }>;
  }) {
    if (!data.name || !String(data.name).trim()) {
      throw new BadRequestException('Fee structure name is required');
    }
    const parsedTotal = Number(data.totalAmount);
    if (isNaN(parsedTotal) || parsedTotal < 0) {
      throw new BadRequestException('Valid totalAmount is required');
    }

    const defaultDueDate = new Date();
    defaultDueDate.setMonth(defaultDueDate.getMonth() + 3);
    const installmentsData =
      data.installments && data.installments.length > 0
        ? data.installments.map((inst, idx) => ({
            installmentNumber: Number(inst.installmentNumber) || idx + 1,
            dueDate: inst.dueDate ? new Date(inst.dueDate) : defaultDueDate,
            amount: Number(inst.amount) || 0,
            lateFinePerDay: Number(inst.lateFinePerDay) || 0,
          }))
        : [
            {
              installmentNumber: 1,
              dueDate: defaultDueDate,
              amount: parsedTotal,
              lateFinePerDay: 50,
            },
          ];

    return (this.prisma as any).feeStructure.create({
      data: {
        name: String(data.name).trim(),
        departmentId: data.departmentId || null,
        academicYear: data.academicYear || '2026-2027',
        totalAmount: parsedTotal,
        category: data.category || 'TUITION',
        yearLevel: data.yearLevel !== undefined ? Number(data.yearLevel) : 1,
        quota: data.quota || 'ALL',
        installments: {
          create: installmentsData,
        },
      },
      include: { installments: true, department: true },
    });
  }

  async updateStructure(id: string, data: {
    name?: string;
    departmentId?: string;
    academicYear?: string;
    totalAmount?: number;
    category?: string;
    yearLevel?: number;
    quota?: string;
    installments?: Array<{ installmentNumber: number; dueDate: Date; amount: number; lateFinePerDay?: number }>;
  }) {
    const existing = await (this.prisma as any).feeStructure.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Fee structure not found');

    if (data.installments && data.installments.length > 0) {
      await (this.prisma as any).feeInstallment.deleteMany({ where: { feeStructureId: id } });
      await (this.prisma as any).feeInstallment.createMany({
        data: data.installments.map((inst, idx) => ({
          feeStructureId: id,
          installmentNumber: Number(inst.installmentNumber) || idx + 1,
          dueDate: inst.dueDate ? new Date(inst.dueDate) : new Date(),
          amount: Number(inst.amount) || 0,
          lateFinePerDay: Number(inst.lateFinePerDay) || 0,
        })),
      });
    }

    return (this.prisma as any).feeStructure.update({
      where: { id },
      data: {
        name: data.name ?? existing.name,
        departmentId: data.departmentId !== undefined ? (data.departmentId || null) : existing.departmentId,
        academicYear: data.academicYear ?? existing.academicYear,
        totalAmount: data.totalAmount !== undefined && !isNaN(Number(data.totalAmount)) ? Number(data.totalAmount) : existing.totalAmount,
        category: data.category ?? existing.category,
        yearLevel: data.yearLevel !== undefined ? Number(data.yearLevel) : existing.yearLevel,
        quota: data.quota ?? existing.quota,
      },
      include: { installments: true, department: true },
    });
  }

  async deleteStructure(id: string) {
    const existing = await (this.prisma as any).feeStructure.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Fee structure not found');
    // Detach historical payments before deletion so FK never causes a 500 error
    await this.prisma.feePayment.updateMany({
      where: { feeStructureId: id },
      data: { feeStructureId: null },
    });
    await (this.prisma as any).feeInstallment.deleteMany({ where: { feeStructureId: id } });
    return (this.prisma as any).feeStructure.delete({ where: { id } });
  }

  // ── Record Payment, Generate Receipt & Dispatch Email ──
  async recordPayment(studentId: string, data: {
    amountPaid: number;
    feeStructureId?: string;
    paymentMode?: string;
    transactionRef?: string;
  }) {
    if (!studentId) {
      throw new BadRequestException('Student ID is required');
    }
    const parsedAmount = Number(data.amountPaid);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      throw new BadRequestException('Payment amount must be greater than 0');
    }
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: true,
        department: true,
        section: true,
        feeDues: true,
      },
    });

    if (!student) throw new NotFoundException('Student not found');

    const receiptNumber = `VITS-REC-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const txRef = data.transactionRef || `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payment = await this.prisma.feePayment.create({
      data: {
        studentId,
        feeStructureId: data.feeStructureId || null,
        amountPaid: Number(data.amountPaid),
        paymentMode: data.paymentMode || 'ONLINE',
        transactionRef: txRef,
        receiptNumber,
        status: 'SUCCESS',
        paidAt: new Date(),
      },
    });

    // Update dues ledger
    const yearLevel = calculateStudentYear(student);
    const existingDues = await (this.prisma as any).feeDues.findFirst({
      where: { studentId },
    });

    let newBalance = 0;
    let newPaid = Number(data.amountPaid);
    let feeCategory = 'TUITION';

    if (data.feeStructureId) {
      const fs = await (this.prisma as any).feeStructure.findUnique({
        where: { id: data.feeStructureId },
      });
      if (fs) feeCategory = fs.category;
    }

    if (existingDues) {
      newPaid = existingDues.amountPaid + Number(data.amountPaid);
      newBalance = Math.max(0, existingDues.totalFee - newPaid);
      const newStatus = newBalance === 0 ? 'PAID' : 'PARTIAL';
      const busPassStatus = (student as any).usesBus ? (newBalance === 0 ? 'ACTIVE' : 'PENDING_PAYMENT') : 'INACTIVE';

      await (this.prisma as any).feeDues.update({
        where: { id: existingDues.id },
        data: {
          amountPaid: newPaid,
          balanceDue: newBalance,
          status: newStatus,
          yearLevel,
          busPassStatus,
        },
      });
    } else {
      const busFee = (student as any).busFee || 0;
      const defaultTotal = (DEFAULT_YEAR_FEES[yearLevel] || 85000) + busFee;
      newBalance = Math.max(0, defaultTotal - newPaid);
      const newStatus = newBalance === 0 ? 'PAID' : (newPaid > 0 ? 'PARTIAL' : 'DUE');
      const busPassStatus = (student as any).usesBus ? (newBalance === 0 ? 'ACTIVE' : 'PENDING_PAYMENT') : 'INACTIVE';

      await (this.prisma as any).feeDues.create({
        data: {
          studentId,
          academicYear: '2026-2027',
          yearLevel,
          totalFee: defaultTotal,
          amountPaid: newPaid,
          balanceDue: newBalance,
          status: newStatus,
          busFee,
          busPassStatus,
        },
      });
    }

    // Bus Pass auto-activation if transport fee or bus commuter with cleared fee
    let activatedBusPass: any = null;
    if (feeCategory === 'TRANSPORT' || ((student as any).usesBus && newBalance === 0)) {
      activatedBusPass = await this.activateBusPass(
        studentId,
        payment.id,
        existingDues?.academicYear || '2026-2027',
      );
    }

    // Send payment receipt via Email to student and parent
    if (student.user?.email) {
      this.emailService
        .sendFeePaymentReceipt({
          recipientEmail: student.user.email,
          studentName: student.user.name,
          rollNo: student.rollNo,
          receiptNumber,
          transactionRef: txRef,
          amountPaid: Number(data.amountPaid),
          paymentMode: data.paymentMode || 'ONLINE',
          feeCategory,
          academicYear: existingDues?.academicYear || '2026-2027',
          remainingBalanceDue: newBalance,
          paidAt: payment.paidAt,
          parentEmail: student.fatherEmail || student.motherEmail || undefined,
        })
        .catch((err) => console.warn('Payment receipt email notification warning:', err.message));
    }

    return {
      payment,
      activatedBusPass,
      receiptNumber,
      emailSentTo: student.user?.email,
    };
  }

  // ── Bus Routes List with Real Occupied Counts ──
  async getBusRoutes() {
    await this.ensureStandardBusRoutes();

    const routes = await this.prisma.busRoute.findMany({
      where: { isActive: true },
      include: {
        stops: { orderBy: { stopOrder: 'asc' } },
        _count: { select: { busPasses: true } },
      },
      orderBy: { routeNumber: 'asc' },
    });

    const routesWithCounts = await Promise.all(
      routes.map(async (r) => {
        const studentCount = await this.prisma.student.count({
          where: { busRouteId: r.id, usesBus: true },
        });
        return {
          ...r,
          occupiedSeats: studentCount,
        };
      }),
    );

    return routesWithCounts;
  }

  // ── Create Bus Route ──
  async createBusRoute(data: {
    routeNumber: string;
    routeName: string;
    startingPoint: string;
    destination?: string;
    driverName?: string;
    driverPhone?: string;
    vehicleNumber: string;
    totalCapacity?: number;
    stops: Array<{ stopName: string; arrivalTime: string; pickupFee: number; stopOrder?: number }>;
  }) {
    if (!data.routeNumber?.trim() || !data.routeName?.trim() || !data.startingPoint?.trim() || !data.vehicleNumber?.trim()) {
      throw new BadRequestException('Route number, route name, starting point, and vehicle number are required');
    }

    const normalizedRouteNum = data.routeNumber.trim();
    const existing = await this.prisma.busRoute.findUnique({
      where: { routeNumber: normalizedRouteNum },
    });
    if (existing) {
      if (!existing.isActive) {
        // Reactivate archived route with updated details
        return this.updateBusRoute(existing.id, { ...data, routeNumber: normalizedRouteNum });
      }
      throw new BadRequestException(`Route with number ${normalizedRouteNum} already exists`);
    }

    const validStops = (data.stops || []).filter((s) => s.stopName && s.stopName.trim());
    const route = await this.prisma.busRoute.create({
      data: {
        routeNumber: normalizedRouteNum,
        routeName: data.routeName.trim(),
        startingPoint: data.startingPoint.trim(),
        destination: data.destination?.trim() || 'VGNT Deshmukhi Campus',
        driverName: data.driverName?.trim() || 'Designated Campus Driver',
        driverPhone: data.driverPhone?.trim() || '+91 98480 00000',
        vehicleNumber: data.vehicleNumber.trim(),
        totalCapacity: Number(data.totalCapacity) || 50,
        occupiedSeats: 0,
        isActive: true,
        stops: {
          create: validStops.map((s, idx) => ({
            stopName: s.stopName.trim(),
            arrivalTime: s.arrivalTime || '07:30 AM',
            pickupFee: s.pickupFee !== undefined && s.pickupFee !== null && String(s.pickupFee) !== '' ? Number(s.pickupFee) : 18000,
            stopOrder: s.stopOrder !== undefined ? Number(s.stopOrder) : idx + 1,
          })),
        },
      },
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });

    return route;
  }

  // ── Update Bus Route ──
  async updateBusRoute(id: string, data: {
    routeNumber?: string;
    routeName?: string;
    startingPoint?: string;
    destination?: string;
    driverName?: string;
    driverPhone?: string;
    vehicleNumber?: string;
    totalCapacity?: number;
    stops?: Array<{ id?: string; stopName: string; arrivalTime: string; pickupFee: number; stopOrder?: number }>;
  }) {
    const existing = await this.prisma.busRoute.findUnique({
      where: { id },
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });
    if (!existing) throw new NotFoundException('Bus route not found');

    if (data.routeNumber && data.routeNumber.trim() !== existing.routeNumber) {
      const conflict = await this.prisma.busRoute.findUnique({
        where: { routeNumber: data.routeNumber.trim() },
      });
      if (conflict && conflict.id !== id) {
        throw new BadRequestException(`Route number ${data.routeNumber.trim()} is already in use`);
      }
    }

    if (data.stops && data.stops.length > 0) {
      const validStops = data.stops.filter((s) => s.stopName && s.stopName.trim());
      if (validStops.length > 0) {
        const existingStops = existing.stops;
        const keptStopIds: string[] = [];

        for (let idx = 0; idx < validStops.length; idx++) {
          const s = validStops[idx];
          const fee = s.pickupFee !== undefined && s.pickupFee !== null && String(s.pickupFee) !== '' ? Number(s.pickupFee) : 18000;
          const matched = s.id ? existingStops.find((es) => es.id === s.id) : existingStops[idx];
          if (matched) {
            await this.prisma.busStop.update({
              where: { id: matched.id },
              data: {
                stopName: s.stopName.trim(),
                arrivalTime: s.arrivalTime || '07:30 AM',
                pickupFee: fee,
                stopOrder: idx + 1,
              },
            });
            keptStopIds.push(matched.id);
          } else {
            const createdStop = await this.prisma.busStop.create({
              data: {
                busRouteId: id,
                stopName: s.stopName.trim(),
                arrivalTime: s.arrivalTime || '07:30 AM',
                pickupFee: fee,
                stopOrder: idx + 1,
              },
            });
            keptStopIds.push(createdStop.id);
          }
        }

        const removedIds = existingStops.filter((es) => !keptStopIds.includes(es.id)).map((es) => es.id);
        if (removedIds.length > 0 && keptStopIds.length > 0) {
          // Re-point any busPasses or students on removed stops to the first kept stop so FK never fails
          await this.prisma.busPass.updateMany({
            where: { busStopId: { in: removedIds } },
            data: { busStopId: keptStopIds[0] },
          });
          await (this.prisma as any).student.updateMany({
            where: { busStopId: { in: removedIds } },
            data: { busStopId: keptStopIds[0] },
          });
          await this.prisma.busStop.deleteMany({ where: { id: { in: removedIds } } });
        }
      }
    }

    return this.prisma.busRoute.update({
      where: { id },
      data: {
        routeNumber: data.routeNumber?.trim() ?? existing.routeNumber,
        routeName: data.routeName?.trim() ?? existing.routeName,
        startingPoint: data.startingPoint?.trim() ?? existing.startingPoint,
        destination: data.destination?.trim() ?? existing.destination,
        driverName: data.driverName?.trim() ?? existing.driverName,
        driverPhone: data.driverPhone?.trim() ?? existing.driverPhone,
        vehicleNumber: data.vehicleNumber?.trim() ?? existing.vehicleNumber,
        totalCapacity: data.totalCapacity !== undefined ? Number(data.totalCapacity) : existing.totalCapacity,
        isActive: true,
      },
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });
  }

  // ── Delete Bus Route ──
  async deleteBusRoute(id: string) {
    const existing = await this.prisma.busRoute.findUnique({
      where: { id },
      include: { _count: { select: { busPasses: true } } },
    });
    if (!existing) throw new NotFoundException('Bus route not found');

    // Unlink students referencing this route
    await (this.prisma as any).student.updateMany({
      where: { busRouteId: id },
      data: { busRouteId: null, busStopId: null },
    });

    // If historical BusPasses reference this route, archive safely instead of violating FK
    if ((existing as any)._count?.busPasses > 0) {
      return this.prisma.busRoute.update({
        where: { id },
        data: { isActive: false },
      });
    }

    await this.prisma.busStop.deleteMany({ where: { busRouteId: id } });
    return this.prisma.busRoute.delete({ where: { id } });
  }

  // ── Get Students Assigned to a Specific Bus Route ──
  async getRouteStudents(routeId: string) {
    const students = await this.prisma.student.findMany({
      where: { busRouteId: routeId, usesBus: true },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        department: true,
        section: true,
        feeDues: true,
        busPass: { include: { busStop: true } },
      },
    });

    const route = await this.prisma.busRoute.findUnique({
      where: { id: routeId },
      include: { stops: { orderBy: { stopOrder: 'asc' } } },
    });

    return {
      route,
      studentCount: students.length,
      students: students.map((s) => ({
        id: s.id,
        rollNo: s.rollNo,
        name: s.user.name,
        email: s.user.email,
        phone: s.studentPhone || s.user.phone,
        department: s.department.code,
        section: s.section.name,
        currentYear: s.currentYear,
        busFee: (s as any).busFee || 18000,
        busStop: s.busPass?.busStop?.stopName || route?.stops?.find(st => st.id === (s as any).busStopId)?.stopName || 'Standard Campus Stop',
        busPassStatus: s.busPass?.status || 'PENDING_PAYMENT',
        balanceDue: s.feeDues[0]?.balanceDue || 0,
        dueStatus: s.feeDues[0]?.status || 'DUE',
      })),
    };
  }

  // ── Helper to Seed Comprehensive VGNT Bus Routes ──
  private async ensureStandardBusRoutes() {
    const standardRoutes = [
      {
        routeNumber: 'R-01',
        routeName: 'Dilsukhnagar - LB Nagar - VGNT Campus',
        startingPoint: 'Dilsukhnagar',
        destination: 'VGNT Deshmukhi Campus',
        driverName: 'K. Ramesh',
        driverPhone: '+91 98480 12345',
        vehicleNumber: 'TS 08 UB 4567',
        totalCapacity: 50,
        stops: [
          { stopName: 'Dilsukhnagar Metro', arrivalTime: '07:30 AM', pickupFee: 18000, stopOrder: 1 },
          { stopName: 'Kothapet Fruit Market', arrivalTime: '07:40 AM', pickupFee: 18000, stopOrder: 2 },
          { stopName: 'LB Nagar Ring Road', arrivalTime: '07:55 AM', pickupFee: 16000, stopOrder: 3 },
          { stopName: 'Hayathnagar Depot', arrivalTime: '08:15 AM', pickupFee: 14000, stopOrder: 4 },
          { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
        ],
      },
      {
        routeNumber: 'R-02',
        routeName: 'ECIL - Uppal - Ramanthapur - VGNT Campus',
        startingPoint: 'ECIL Crossroads',
        destination: 'VGNT Deshmukhi Campus',
        driverName: 'M. Srinivas',
        driverPhone: '+91 98480 54321',
        vehicleNumber: 'TS 08 UB 7890',
        totalCapacity: 50,
        stops: [
          { stopName: 'ECIL Crossroads', arrivalTime: '07:20 AM', pickupFee: 20000, stopOrder: 1 },
          { stopName: 'Habsiguda Metro', arrivalTime: '07:40 AM', pickupFee: 18000, stopOrder: 2 },
          { stopName: 'Uppal Ring Road', arrivalTime: '07:55 AM', pickupFee: 16000, stopOrder: 3 },
          { stopName: 'Nagole Metro', arrivalTime: '08:10 AM', pickupFee: 15000, stopOrder: 4 },
          { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
        ],
      },
      {
        routeNumber: 'R-03',
        routeName: 'Secunderabad - Tarnaka - Uppal - VGNT Campus',
        startingPoint: 'Secunderabad Railway Station',
        destination: 'VGNT Deshmukhi Campus',
        driverName: 'P. Yadagiri',
        driverPhone: '+91 98480 98765',
        vehicleNumber: 'TS 08 UB 2345',
        totalCapacity: 50,
        stops: [
          { stopName: 'Secunderabad Station (Gurudwara)', arrivalTime: '07:15 AM', pickupFee: 22000, stopOrder: 1 },
          { stopName: 'Tarnaka Flyover', arrivalTime: '07:35 AM', pickupFee: 20000, stopOrder: 2 },
          { stopName: 'NGRI Metro', arrivalTime: '07:45 AM', pickupFee: 18000, stopOrder: 3 },
          { stopName: 'Boduppal Crossroads', arrivalTime: '08:05 AM', pickupFee: 16000, stopOrder: 4 },
          { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
        ],
      },
      {
        routeNumber: 'R-04',
        routeName: 'Mehdipatnam - Chandrayangutta - Sagar Ring Road - VGNT Campus',
        startingPoint: 'Mehdipatnam Rythu Bazaar',
        destination: 'VGNT Deshmukhi Campus',
        driverName: 'V. Venkatesh',
        driverPhone: '+91 98480 34567',
        vehicleNumber: 'TS 08 UB 8901',
        totalCapacity: 50,
        stops: [
          { stopName: 'Mehdipatnam Bus Depot', arrivalTime: '07:10 AM', pickupFee: 22000, stopOrder: 1 },
          { stopName: 'Chandrayangutta Crossroads', arrivalTime: '07:35 AM', pickupFee: 20000, stopOrder: 2 },
          { stopName: 'Santoshnagar (DRDO)', arrivalTime: '07:50 AM', pickupFee: 18000, stopOrder: 3 },
          { stopName: 'BN Reddy Nagar', arrivalTime: '08:10 AM', pickupFee: 16000, stopOrder: 4 },
          { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
        ],
      },
      {
        routeNumber: 'R-05',
        routeName: 'Kukatpally - Ameerpet - Koti - VGNT Campus',
        startingPoint: 'Kukatpally Y-Junction',
        destination: 'VGNT Deshmukhi Campus',
        driverName: 'B. Krishna',
        driverPhone: '+91 98480 67890',
        vehicleNumber: 'TS 08 UB 1122',
        totalCapacity: 50,
        stops: [
          { stopName: 'Kukatpally Y-Junction', arrivalTime: '07:00 AM', pickupFee: 24000, stopOrder: 1 },
          { stopName: 'Ameerpet Metro', arrivalTime: '07:20 AM', pickupFee: 22000, stopOrder: 2 },
          { stopName: 'Koti Women’s College', arrivalTime: '07:45 AM', pickupFee: 20000, stopOrder: 3 },
          { stopName: 'Malakpet Super Bazaar', arrivalTime: '08:00 AM', pickupFee: 18000, stopOrder: 4 },
          { stopName: 'VGNT College Main Gate', arrivalTime: '08:45 AM', pickupFee: 0, stopOrder: 5 },
        ],
      },
    ];

    for (const r of standardRoutes) {
      const exists = await this.prisma.busRoute.findUnique({
        where: { routeNumber: r.routeNumber },
      });
      if (!exists) {
        await this.prisma.busRoute.create({
          data: {
            routeNumber: r.routeNumber,
            routeName: r.routeName,
            startingPoint: r.startingPoint,
            destination: r.destination,
            driverName: r.driverName,
            driverPhone: r.driverPhone,
            vehicleNumber: r.vehicleNumber,
            totalCapacity: r.totalCapacity,
            occupiedSeats: 0,
            isActive: true,
            stops: {
              create: r.stops,
            },
          },
        });
      }
    }
  }

  // ── Assign Additional Bus Fee to Selected Student(s) ──
  async assignBusFee(data: {
    studentIds: string[];
    busRouteId?: string;
    busStopId?: string;
    busFeeAmount: number;
    academicYear?: string;
  }) {
    if (!data.studentIds || data.studentIds.length === 0) {
      throw new BadRequestException('At least one student must be selected to assign bus fee');
    }

    const academicYear = data.academicYear || '2026-2027';
    const busFeeAmount = Number(data.busFeeAmount);
    let assignedCount = 0;

    for (const studentId of data.studentIds) {
      const student = await this.prisma.student.findUnique({
        where: { id: studentId },
        include: { feeDues: true },
      });
      if (!student) continue;

      const previousBusFee = (student as any).busFee || 0;
      const busFeeDelta = busFeeAmount - previousBusFee;

      // Update student transit profile
      await (this.prisma as any).student.update({
        where: { id: studentId },
        data: {
          usesBus: true,
          busRouteId: data.busRouteId || (student as any).busRouteId,
          busStopId: data.busStopId || (student as any).busStopId,
          busFee: busFeeAmount,
        },
      });

      // Update student dues ledger
      const existingDues = student.feeDues.find((d) => d.academicYear === academicYear) || student.feeDues[0];
      if (existingDues) {
        const newTotal = existingDues.totalFee + busFeeDelta;
        const newBalance = Math.max(0, existingDues.balanceDue + busFeeDelta);
        const newStatus = newBalance === 0 ? 'PAID' : (existingDues.amountPaid > 0 ? 'PARTIAL' : 'DUE');

        await (this.prisma as any).feeDues.update({
          where: { id: existingDues.id },
          data: {
            totalFee: newTotal,
            balanceDue: newBalance,
            status: newStatus,
            busFee: busFeeAmount,
            busPassStatus: newBalance === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
          },
        });
      } else {
        const yearLevel = calculateStudentYear(student);
        const standardYearFee = DEFAULT_YEAR_FEES[yearLevel] || 85000;
        const totalWithBus = standardYearFee + busFeeAmount;

        await (this.prisma as any).feeDues.create({
          data: {
            studentId,
            academicYear,
            yearLevel,
            totalFee: totalWithBus,
            amountPaid: 0,
            balanceDue: totalWithBus,
            status: 'DUE',
            busFee: busFeeAmount,
            busPassStatus: 'PENDING_PAYMENT',
            govtDues: (student as any).admissionQuota === 'CONVENER' ? 35000 : 0,
            govtStatus: (student as any).govtReimbursementStatus || 'PENDING',
          },
        });
      }
      assignedCount++;
    }

    return {
      success: true,
      assignedCount,
      busFeeAmount,
      message: `Bus transportation fee of ₹${busFeeAmount.toLocaleString('en-IN')} assigned to ${assignedCount} student(s) successfully.`,
    };
  }

  // ── Remove Bus Fee for Student ──
  async removeBusFee(studentId: string, academicYear = '2026-2027') {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { feeDues: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const previousBusFee = (student as any).busFee || 0;

    await (this.prisma as any).student.update({
      where: { id: studentId },
      data: {
        usesBus: false,
        busFee: 0,
        busRouteId: null,
        busStopId: null,
      },
    });

    const existingDues = student.feeDues.find((d) => d.academicYear === academicYear) || student.feeDues[0];
    if (existingDues && previousBusFee > 0) {
      const newTotal = Math.max(0, existingDues.totalFee - previousBusFee);
      const newBalance = Math.max(0, existingDues.balanceDue - previousBusFee);
      const newStatus = newBalance === 0 ? 'PAID' : (existingDues.amountPaid > 0 ? 'PARTIAL' : 'DUE');

      await (this.prisma as any).feeDues.update({
        where: { id: existingDues.id },
        data: {
          totalFee: newTotal,
          balanceDue: newBalance,
          status: newStatus,
          busFee: 0,
          busPassStatus: 'CANCELLED',
        },
      });
    }

    // Cancel bus pass if any
    await (this.prisma as any).busPass.updateMany({
      where: { studentId },
      data: { status: 'CANCELLED' },
    });

    return { success: true, message: 'Bus fee removed and transit pass cancelled for student.' };
  }

  // ── Bus Pass Activation ──
  async activateBusPass(studentId: string, paymentId: string, academicYear: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true, department: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    let route = (student as any).busRouteId
      ? await this.prisma.busRoute.findUnique({
          where: { id: (student as any).busRouteId },
          include: { stops: { orderBy: { stopOrder: 'asc' } } },
        })
      : null;

    if (!route) {
      route = await this.prisma.busRoute.findFirst({
        where: { isActive: true },
        include: { stops: { orderBy: { stopOrder: 'asc' } } },
      });
    }

    if (!route) {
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

    const stop =
      route.stops.find((s) => s.id === (student as any).busStopId) ||
      route.stops[0];
    if (!stop) {
      throw new BadRequestException('Selected bus route has no stops configured');
    }

    // Ensure paymentId references a valid FeePayment record (never 'MANUAL-CLEARANCE')
    let resolvedPaymentId = paymentId;
    const validPayment =
      resolvedPaymentId && resolvedPaymentId !== 'MANUAL-CLEARANCE'
        ? await this.prisma.feePayment.findUnique({ where: { id: resolvedPaymentId } })
        : null;
    if (!validPayment) {
      const latestPayment = await this.prisma.feePayment.findFirst({
        where: { studentId, status: 'SUCCESS' },
        orderBy: { paidAt: 'desc' },
      });
      if (latestPayment) {
        resolvedPaymentId = latestPayment.id;
      } else {
        const clearancePayment = await this.prisma.feePayment.create({
          data: {
            studentId,
            amountPaid: 0,
            paymentMode: 'MANUAL_CLEARANCE',
            transactionRef: `CLR-${Date.now()}`,
            receiptNumber: `VITS-CLR-${Date.now().toString().slice(-6)}`,
            status: 'SUCCESS',
            paidAt: new Date(),
          },
        });
        resolvedPaymentId = clearancePayment.id;
      }
    }

    const yearPart = academicYear.replace(/[^0-9]/g, '').slice(0, 4) || '2026';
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
        paymentId: resolvedPaymentId,
        academicYear,
        validFrom,
        validUntil,
        status: 'ACTIVE',
      },
      update: {
        passNumber,
        busRouteId: route.id,
        busStopId: stop.id,
        paymentId: resolvedPaymentId,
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

    // Update dues ledger status for bus pass
    await (this.prisma as any).feeDues.updateMany({
      where: { studentId },
      data: { busPassStatus: 'ACTIVE' },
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
        feeDues: { orderBy: { updatedAt: 'desc' }, take: 1 },
        feePayments: { where: { status: 'SUCCESS' } },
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

    const usesBus = Boolean((student as any).usesBus);
    const busFee = Number((student as any).busFee) || 0;
    const latestDues: any = (student as any).feeDues?.[0] || null;
    const busFeePayments = ((student as any).feePayments || []).filter(
      (p: any) =>
        p.feeType === 'TRANSPORT' ||
        p.feeType === 'BUS' ||
        String(p.remarks || '').toLowerCase().includes('bus'),
    );
    const totalPaid = ((student as any).feePayments || []).reduce(
      (sum: number, p: any) => sum + Number(p.amountPaid || 0),
      0,
    );
    const busSpecificPaid = busFeePayments.reduce(
      (sum: number, p: any) => sum + Number(p.amountPaid || 0),
      0,
    );

    const isBusCleared =
      usesBus &&
      (latestDues?.busPassStatus === 'ACTIVE' ||
        (latestDues && Number(latestDues.balanceDue) <= 0) ||
        (busFee > 0 && busSpecificPaid >= busFee) ||
        (busFee === 0 && totalPaid > 0));

    let activePass = student.busPass && student.busPass.status === 'ACTIVE' ? student.busPass : null;

    // Auto-issue Digital Bus Pass if student uses bus, bus fee is cleared, and no ACTIVE pass exists yet
    if (usesBus && isBusCleared && !activePass) {
      try {
        await this.activateBusPass(
          student.id,
          busFeePayments[0]?.id || (student as any).feePayments?.[0]?.id || 'MANUAL-CLEARANCE',
          latestDues?.academicYear || '2026-2027',
        );
        activePass = await this.prisma.busPass.findUnique({
          where: { studentId: student.id },
          include: {
            busRoute: { include: { stops: true } },
            busStop: true,
            payment: true,
          },
        });
      } catch { /* fallback cleanly below */ }
    }

    // Strict eligibility gate: never expose an active bus pass if student does not use bus or has uncleared bus fee
    if (!usesBus || !isBusCleared) {
      activePass = null;
    }

    const pendingBusAmount = !usesBus
      ? 0
      : isBusCleared
        ? 0
        : Math.max(0, busFee - busSpecificPaid);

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
        usesBus,
        busFee,
      },
      eligible: Boolean(usesBus && isBusCleared),
      reason: !usesBus ? 'NOT_ENROLLED' : isBusCleared ? 'ELIGIBLE' : 'FEE_PENDING',
      pendingBusAmount,
      busPass: activePass,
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

  // ── Admin Comprehensive Overview (Year-wise, Quota-wise, Branch-wise, Bus-wise) ──
  async getAdminOverview() {
    const payments = await this.prisma.feePayment.findMany({
      where: { status: 'SUCCESS' },
      select: { amountPaid: true, paymentMode: true, paidAt: true },
    });
    const totalCollected = payments.reduce((acc, p) => acc + p.amountPaid, 0);

    const students = await this.prisma.student.findMany({
      include: {
        department: true,
        feeDues: true,
        feePayments: { where: { status: 'SUCCESS' }, select: { amountPaid: true } },
        busPass: true,
      },
    });

    const structures = await (this.prisma as any).feeStructure.findMany();
    const structureMap: Record<number, number> = {};
    for (const s of structures) {
      if (s.yearLevel && s.category === 'TUITION') {
        structureMap[s.yearLevel] = s.totalAmount;
      }
    }

    const yearStats: Record<number, { studentCount: number; totalFee: number; collected: number; dues: number }> = {
      1: { studentCount: 0, totalFee: 0, collected: 0, dues: 0 },
      2: { studentCount: 0, totalFee: 0, collected: 0, dues: 0 },
      3: { studentCount: 0, totalFee: 0, collected: 0, dues: 0 },
      4: { studentCount: 0, totalFee: 0, collected: 0, dues: 0 },
    };

    const quotaStats = {
      CONVENER: { studentCount: 0, totalFee: 0, collected: 0, dues: 0, govtReimbursementPending: 0 },
      MANAGEMENT: { studentCount: 0, totalFee: 0, collected: 0, dues: 0 },
    };

    const branchStats: Record<string, { departmentId: string; name: string; code: string; studentCount: number; totalFee: number; collected: number; dues: number }> = {};

    let totalDuesSum = 0;
    let totalExpectedFee = 0;
    let paidStudentsCount = 0;
    let pendingStudentsCount = 0;
    let busCommutersCount = 0;
    let totalBusFeeAllocated = 0;
    let activeBusPassesCount = 0;

    for (const st of students) {
      const year = calculateStudentYear(st);
      const quota = ((st as any).admissionQuota || 'CONVENER') as 'CONVENER' | 'MANAGEMENT';
      const duesRow = st.feeDues[0];

      const busFee = (st as any).busFee || duesRow?.busFee || 0;
      if ((st as any).usesBus || busFee > 0) {
        busCommutersCount++;
        totalBusFeeAllocated += busFee;
      }
      if (st.busPass && st.busPass.status === 'ACTIVE') {
        activeBusPassesCount++;
      }

      const expectedFee = duesRow?.totalFee || (structureMap[year] || DEFAULT_YEAR_FEES[year] || 85000) + busFee;
      const paid = duesRow?.amountPaid ?? st.feePayments.reduce((acc, p) => acc + p.amountPaid, 0);
      const balance = Math.max(0, expectedFee - paid);

      totalExpectedFee += expectedFee;
      totalDuesSum += balance;

      if (balance === 0) paidStudentsCount++;
      else pendingStudentsCount++;

      // Year stats
      if (yearStats[year]) {
        yearStats[year].studentCount++;
        yearStats[year].totalFee += expectedFee;
        yearStats[year].collected += paid;
        yearStats[year].dues += balance;
      }

      // Quota stats
      if (quotaStats[quota]) {
        quotaStats[quota].studentCount++;
        quotaStats[quota].totalFee += expectedFee;
        quotaStats[quota].collected += paid;
        quotaStats[quota].dues += balance;
      }
      if (quota === 'CONVENER') {
        const govtReimb = (st as any).govtReimbursementAmount || 35000;
        const govtStatus = (st as any).govtReimbursementStatus || 'PENDING';
        if (govtStatus !== 'RELEASED') {
          quotaStats.CONVENER.govtReimbursementPending += govtReimb;
        }
      }

      // Branch stats
      const dept = st.department;
      if (dept) {
        if (!branchStats[dept.id]) {
          branchStats[dept.id] = {
            departmentId: dept.id,
            name: dept.name,
            code: dept.code,
            studentCount: 0,
            totalFee: 0,
            collected: 0,
            dues: 0,
          };
        }
        branchStats[dept.id].studentCount++;
        branchStats[dept.id].totalFee += expectedFee;
        branchStats[dept.id].collected += paid;
        branchStats[dept.id].dues += balance;
      }
    }

    return {
      totalCollected,
      totalDues: totalDuesSum,
      totalExpectedFee,
      totalStudents: students.length,
      paidStudentsCount,
      pendingStudentsCount,
      recentTransactionsCount: payments.length,
      busStats: {
        busCommutersCount,
        totalBusFeeAllocated,
        activeBusPassesCount,
      },
      byYear: yearStats,
      byQuota: quotaStats,
      byDepartment: Object.values(branchStats),
    };
  }

  // ── All Dues Ledgers with Multi-dimensional Filters & Bus Commuter Filter ──
  async getAllDues(query?: {
    year?: string | number;
    departmentId?: string;
    sectionId?: string;
    quota?: string;
    status?: string;
    search?: string;
    transit?: string; // ALL, BUS_ONLY, NO_BUS
  }) {
    const studentWhere: any = {};
    if (query?.departmentId && query.departmentId !== 'ALL') {
      studentWhere.departmentId = query.departmentId;
    }
    if (query?.sectionId && query.sectionId !== 'ALL') {
      studentWhere.sectionId = query.sectionId;
    }
    if (query?.quota && query.quota !== 'ALL') {
      studentWhere.admissionQuota = query.quota;
    }
    if (query?.transit === 'BUS_ONLY') {
      studentWhere.usesBus = true;
    } else if (query?.transit === 'NO_BUS') {
      studentWhere.usesBus = false;
    }

    if (query?.search) {
      studentWhere.OR = [
        { rollNo: { contains: query.search, mode: 'insensitive' } },
        { user: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const students = await this.prisma.student.findMany({
      where: studentWhere,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        department: true,
        section: true,
        feeDues: true,
        feePayments: { orderBy: { paidAt: 'desc' } },
        busPass: { include: { busRoute: true, busStop: true } },
      },
      orderBy: { rollNo: 'asc' },
      take: 200,
    });

    const structures = await (this.prisma as any).feeStructure.findMany();
    const structureMap: Record<number, number> = {};
    for (const s of structures) {
      if (s.yearLevel && s.category === 'TUITION') {
        structureMap[s.yearLevel] = s.totalAmount;
      }
    }

    const targetYear = query?.year && query.year !== 'ALL' ? Number(query.year) : null;
    const targetStatus = query?.status && query.status !== 'ALL' ? query.status : null;

    const ledgers: any[] = [];

    for (const st of students) {
      const yearLevel = calculateStudentYear(st);
      if (targetYear && yearLevel !== targetYear) {
        continue;
      }

      const duesRow = st.feeDues[0];
      const busFee = (st as any).busFee || duesRow?.busFee || 0;
      const baseFee = duesRow?.totalFee || (structureMap[yearLevel] || DEFAULT_YEAR_FEES[yearLevel] || 85000);
      const totalFee = baseFee + (duesRow ? 0 : busFee);
      const amountPaid = duesRow?.amountPaid ?? st.feePayments.filter((p) => p.status === 'SUCCESS').reduce((acc, p) => acc + p.amountPaid, 0);
      const balanceDue = Math.max(0, totalFee - amountPaid);

      let status = 'DUE';
      if (balanceDue === 0) status = 'PAID';
      else if (amountPaid > 0) status = 'PARTIAL';
      else status = 'DUE';

      if (targetStatus && status !== targetStatus) {
        continue;
      }

      const quota = (st as any).admissionQuota || 'CONVENER';
      const govtStatus = (st as any).govtReimbursementStatus || (quota === 'CONVENER' ? 'PENDING' : 'NA');
      const govtAmount = (st as any).govtReimbursementAmount || (quota === 'CONVENER' ? 35000 : 0);
      const usesBus = (st as any).usesBus || busFee > 0;
      const busPassStatus = duesRow?.busPassStatus || (st.busPass?.status === 'ACTIVE' ? 'ACTIVE' : (usesBus ? 'PENDING_PAYMENT' : 'INACTIVE'));

      ledgers.push({
        id: duesRow?.id || `computed-${st.id}`,
        studentId: st.id,
        academicYear: duesRow?.academicYear || '2026-2027',
        yearLevel,
        totalFee,
        amountPaid,
        balanceDue,
        status,
        quota,
        govtStatus,
        govtAmount,
        usesBus,
        busFee,
        busRouteId: (st as any).busRouteId,
        busStopId: (st as any).busStopId,
        busPassStatus,
        busPass: st.busPass,
        student: {
          id: st.id,
          rollNo: st.rollNo,
          currentYear: st.currentYear,
          currentSemester: st.currentSemester,
          admissionQuota: quota,
          govtReimbursementStatus: govtStatus,
          govtReimbursementAmount: govtAmount,
          usesBus,
          busFee,
          user: st.user,
          department: st.department,
          section: st.section,
        },
        paymentsCount: st.feePayments.length,
        lastPayment: st.feePayments[0] || null,
      });
    }

    return ledgers;
  }

  // ── Update Student Fee Profile & Quota ──
  async updateStudentFeeProfile(studentId: string, data: {
    admissionQuota?: string;
    govtReimbursementStatus?: string;
    govtReimbursementAmount?: number;
    totalFee?: number;
    balanceDue?: number;
    usesBus?: boolean;
    busFee?: number;
  }) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { feeDues: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const updateData: any = {};
    if (data.admissionQuota !== undefined) updateData.admissionQuota = data.admissionQuota;
    if (data.govtReimbursementStatus !== undefined) updateData.govtReimbursementStatus = data.govtReimbursementStatus;
    if (data.govtReimbursementAmount !== undefined) updateData.govtReimbursementAmount = Number(data.govtReimbursementAmount);
    if (data.usesBus !== undefined) updateData.usesBus = data.usesBus;
    if (data.busFee !== undefined) updateData.busFee = Number(data.busFee);

    await (this.prisma as any).student.update({
      where: { id: studentId },
      data: updateData,
    });

    const yearLevel = calculateStudentYear(student);
    const existingDues = student.feeDues[0];

    if (existingDues) {
      const newTotal = data.totalFee !== undefined ? Number(data.totalFee) : existingDues.totalFee;
      const newBalance = data.balanceDue !== undefined ? Number(data.balanceDue) : Math.max(0, newTotal - existingDues.amountPaid);
      const newStatus = newBalance === 0 ? 'PAID' : (existingDues.amountPaid > 0 ? 'PARTIAL' : 'DUE');

      await (this.prisma as any).feeDues.update({
        where: { id: existingDues.id },
        data: {
          totalFee: newTotal,
          balanceDue: newBalance,
          status: newStatus,
          yearLevel,
          busFee: data.busFee !== undefined ? Number(data.busFee) : (existingDues as any).busFee,
          govtDues: data.govtReimbursementAmount !== undefined ? Number(data.govtReimbursementAmount) : (existingDues as any).govtDues,
          govtStatus: data.govtReimbursementStatus || (existingDues as any).govtStatus,
        },
      });
    }

    return { success: true, message: 'Student fee profile updated successfully' };
  }

  // ── Auto-Sync Promoted Students with Annual Fee Structure ──
  async syncPromotedStudentDues(academicYear: string = '2026-2027') {
    const students = await this.prisma.student.findMany({
      include: {
        feeDues: true,
        feePayments: { where: { status: 'SUCCESS' } },
      },
    });

    const structures = await (this.prisma as any).feeStructure.findMany();
    const structureMap: Record<number, number> = {};
    for (const s of structures) {
      if (s.yearLevel && s.category === 'TUITION') {
        structureMap[s.yearLevel] = s.totalAmount;
      }
    }

    let syncedCount = 0;

    for (const st of students) {
      const yearLevel = calculateStudentYear(st);
      const busFee = (st as any).busFee || 0;
      const standardFee = (structureMap[yearLevel] || DEFAULT_YEAR_FEES[yearLevel] || 85000) + busFee;
      const totalPaid = st.feePayments.reduce((acc, p) => acc + p.amountPaid, 0);
      const balance = Math.max(0, standardFee - totalPaid);
      const status = balance === 0 ? 'PAID' : (totalPaid > 0 ? 'PARTIAL' : 'DUE');

      const existing = st.feeDues.find((d) => d.academicYear === academicYear);
      if (existing) {
        await (this.prisma as any).feeDues.update({
          where: { id: existing.id },
          data: {
            yearLevel,
            totalFee: standardFee,
            amountPaid: totalPaid,
            balanceDue: balance,
            status,
            busFee,
          },
        });
      } else {
        await (this.prisma as any).feeDues.create({
          data: {
            studentId: st.id,
            academicYear,
            yearLevel,
            totalFee: standardFee,
            amountPaid: totalPaid,
            balanceDue: balance,
            status,
            busFee,
            busPassStatus: (st as any).usesBus ? (balance === 0 ? 'ACTIVE' : 'PENDING_PAYMENT') : 'INACTIVE',
            govtDues: (st as any).admissionQuota === 'CONVENER' ? 35000 : 0,
            govtStatus: (st as any).govtReimbursementStatus || 'PENDING',
          },
        });
      }
      syncedCount++;
    }

    return { syncedCount, academicYear };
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
