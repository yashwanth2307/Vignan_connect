import { Module } from '@nestjs/common';
import { AcademicIntelligenceController } from './academic-intelligence.controller';
import { AcademicIntelligenceService } from './academic-intelligence.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AcademicIntelligenceController],
  providers: [AcademicIntelligenceService],
  exports: [AcademicIntelligenceService],
})
export class AcademicIntelligenceModule {}
