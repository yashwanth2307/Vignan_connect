import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRegulationDto } from './dto/create-regulation.dto';

@Injectable()
export class RegulationsService {
  constructor(private prisma: PrismaService) {}

  /** Parse rulesJson string back to object for API responses */
  private parseRulesJson(reg: any) {
    if (!reg) return reg;
    try {
      return {
        ...reg,
        rulesJson:
          typeof reg.rulesJson === 'string'
            ? JSON.parse(reg.rulesJson)
            : reg.rulesJson,
      };
    } catch {
      return { ...reg, rulesJson: {} };
    }
  }

  async create(dto: CreateRegulationDto) {
    const existing = await this.prisma.regulation.findUnique({
      where: { code: dto.code },
    });
    if (existing) throw new ConflictException('Regulation code already exists');
    const rulesJsonStr = dto.rulesJson ? JSON.stringify(dto.rulesJson) : '{}';
    const reg = await this.prisma.regulation.create({
      data: {
        code: dto.code,
        rulesJson: rulesJsonStr,
        activeFrom: new Date(dto.activeFrom),
        pdfUrl: dto.pdfUrl,
      },
    });
    return this.parseRulesJson(reg);
  }

  async findAll() {
    const regs = await this.prisma.regulation.findMany({
      orderBy: { activeFrom: 'desc' },
    });
    return regs.map((r) => this.parseRulesJson(r));
  }

  async findOne(id: string) {
    const reg = await this.prisma.regulation.findUnique({ where: { id } });
    if (!reg) throw new NotFoundException('Regulation not found');
    return this.parseRulesJson(reg);
  }

  async update(id: string, dto: Partial<CreateRegulationDto>) {
    await this.findOne(id);
    const data: any = {};
    if (dto.code) data.code = dto.code;
    if (dto.rulesJson) data.rulesJson = JSON.stringify(dto.rulesJson);
    if (dto.activeFrom) data.activeFrom = new Date(dto.activeFrom);
    if (dto.pdfUrl !== undefined) data.pdfUrl = dto.pdfUrl;
    const reg = await this.prisma.regulation.update({ where: { id }, data });
    return this.parseRulesJson(reg);
  }

  async remove(id: string) {
    await this.findOne(id);
    try {
      return await this.prisma.regulation.delete({ where: { id } });
    } catch (error: any) {
      if (error.code === 'P2003') {
        throw new ConflictException(
          'Cannot delete this regulation because it is linked to existing students, semesters, or subjects.',
        );
      }
      throw error;
    }
  }

  // ── Automated Batch Regulation Mapping & Auto-Assignment ──
  async getBatchMappings() {
    return this.prisma.regulationBatchMap.findMany({
      include: { regulation: true, department: true },
      orderBy: { batchStartYear: 'asc' },
    });
  }

  async mapBatch(data: {
    batchStartYear: number;
    batchEndYear: number;
    regulationCode: string;
    departmentId?: string;
  }) {
    const regulation = await this.prisma.regulation.findUnique({
      where: { code: data.regulationCode },
    });
    if (!regulation) {
      throw new NotFoundException(`Regulation code ${data.regulationCode} not found`);
    }

    return this.prisma.regulationBatchMap.upsert({
      where: { batchStartYear: data.batchStartYear },
      update: {
        batchEndYear: data.batchEndYear,
        regulationId: regulation.id,
        departmentId: data.departmentId,
      },
      create: {
        batchStartYear: data.batchStartYear,
        batchEndYear: data.batchEndYear,
        regulationId: regulation.id,
        departmentId: data.departmentId,
      },
      include: { regulation: true },
    });
  }

  async autoAssignRegulationsToStudents() {
    // 1. Ensure default regulations exist
    let r20 = await this.prisma.regulation.findUnique({ where: { code: 'R20' } });
    if (!r20) {
      r20 = await this.prisma.regulation.create({
        data: {
          code: 'R20',
          activeFrom: new Date('2020-07-01'),
          rulesJson: JSON.stringify({ passPercentage: 40, creditsRequired: 160 }),
        },
      });
    }

    let r22 = await this.prisma.regulation.findUnique({ where: { code: 'R22' } });
    if (!r22) {
      r22 = await this.prisma.regulation.create({
        data: {
          code: 'R22',
          activeFrom: new Date('2022-07-01'),
          rulesJson: JSON.stringify({ passPercentage: 40, creditsRequired: 160 }),
        },
      });
    }

    // 2. Seed default batch mappings
    const defaultBatchMaps = [
      { start: 2020, end: 2024, reg: r20.id },
      { start: 2021, end: 2025, reg: r20.id },
      { start: 2022, end: 2026, reg: r22.id },
      { start: 2023, end: 2027, reg: r22.id },
      { start: 2024, end: 2028, reg: r22.id },
      { start: 2025, end: 2029, reg: r22.id },
    ];

    for (const bm of defaultBatchMaps) {
      await this.prisma.regulationBatchMap.upsert({
        where: { batchStartYear: bm.start },
        update: { batchEndYear: bm.end, regulationId: bm.reg },
        create: { batchStartYear: bm.start, batchEndYear: bm.end, regulationId: bm.reg },
      });
    }

    // 3. Scan all students and auto-assign regulation
    const students = await this.prisma.student.findMany({
      include: { regulation: true },
    });

    let updatedCount = 0;
    for (const student of students) {
      const targetRegId = student.batchStartYear >= 2022 ? r22.id : r20.id;
      if (student.regulationId !== targetRegId) {
        await this.prisma.student.update({
          where: { id: student.id },
          data: { regulationId: targetRegId },
        });
        updatedCount++;
      }
    }

    return {
      success: true,
      message: `Successfully synchronized batch regulations. Auto-assigned ${updatedCount} students to their canonical regulation.`,
      updatedStudents: updatedCount,
      totalStudents: students.length,
      defaultRegulations: ['R20', 'R22'],
    };
  }
}
