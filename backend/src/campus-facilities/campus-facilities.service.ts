import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CampusFacilitiesService {
  constructor(private prisma: PrismaService) {}

  // ── Bus Routes & Stops ──
  async getBusRoutes() {
    return this.prisma.busRoute.findMany({
      include: {
        stops: { orderBy: { stopOrder: 'asc' } },
        _count: { select: { allocations: true } },
      },
      orderBy: { routeNumber: 'asc' },
    });
  }

  async createBusRoute(data: {
    routeNumber: string;
    routeName: string;
    startingPoint: string;
    destination: string;
    driverName?: string;
    driverPhone?: string;
    vehicleNumber: string;
    totalCapacity?: number;
    stops: Array<{ stopName: string; arrivalTime: string; pickupFee?: number; stopOrder: number }>;
  }) {
    return this.prisma.busRoute.create({
      data: {
        routeNumber: data.routeNumber,
        routeName: data.routeName,
        startingPoint: data.startingPoint,
        destination: data.destination,
        driverName: data.driverName,
        driverPhone: data.driverPhone,
        vehicleNumber: data.vehicleNumber,
        totalCapacity: data.totalCapacity || 50,
        stops: {
          create: data.stops.map((s) => ({
            stopName: s.stopName,
            arrivalTime: s.arrivalTime,
            pickupFee: s.pickupFee || 0,
            stopOrder: s.stopOrder,
          })),
        },
      },
      include: { stops: true },
    });
  }

  async allocateTransport(studentId: string, busRouteId: string, busStopId: string) {
    const passNumber = `VITS-BUS-${Date.now().toString().slice(-6)}`;

    return this.prisma.transportAllocation.create({
      data: {
        studentId,
        busRouteId,
        busStopId,
        academicYear: '2026-2027',
        passNumber,
        status: 'ACTIVE',
      },
      include: { busRoute: true, busStop: true },
    });
  }

  // ── Hostel Blocks & Rooms ──
  async getHostelBlocks() {
    return this.prisma.hostelBlock.findMany({
      include: {
        rooms: {
          include: {
            allocations: {
              where: { status: 'ACTIVE' },
              include: {
                student: {
                  include: { user: { select: { name: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async allocateHostel(studentId: string, roomId: string) {
    const room = await this.prisma.hostelRoom.findUnique({
      where: { id: roomId },
      include: { allocations: { where: { status: 'ACTIVE' } } },
    });

    if (!room) throw new NotFoundException('Hostel room not found');
    if (room.allocations.length >= room.capacity) {
      throw new BadRequestException('Hostel room is at full capacity');
    }

    const allocation = await this.prisma.hostelAllocation.create({
      data: {
        studentId,
        roomId,
        academicYear: '2026-2027',
        bedNumber: room.allocations.length + 1,
        status: 'ACTIVE',
      },
    });

    await this.prisma.hostelRoom.update({
      where: { id: roomId },
      data: {
        occupiedBeds: room.allocations.length + 1,
        status: room.allocations.length + 1 >= room.capacity ? 'FULL' : 'AVAILABLE',
      },
    });

    return allocation;
  }

  // ── Campus Complaints ──
  async getComplaints(userId: string, role: string) {
    if (role === 'STUDENT' || role === 'FACULTY') {
      return this.prisma.campusComplaint.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    }

    return this.prisma.campusComplaint.findMany({
      include: { user: { select: { name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createComplaint(userId: string, data: {
    category?: string;
    title: string;
    description: string;
    location?: string;
  }) {
    return this.prisma.campusComplaint.create({
      data: {
        userId,
        category: data.category || 'GENERAL',
        title: data.title,
        description: data.description,
        location: data.location,
        status: 'OPEN',
      },
    });
  }

  async resolveComplaint(id: string, notes?: string) {
    return this.prisma.campusComplaint.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolutionNotes: notes,
        resolvedAt: new Date(),
      },
    });
  }
}
