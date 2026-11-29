import { Module } from '@nestjs/common';
import { PlacementIntelligenceController } from './placement-intelligence.controller';
import { PlacementIntelligenceService } from './placement-intelligence.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PlacementIntelligenceController],
  providers: [PlacementIntelligenceService],
  exports: [PlacementIntelligenceService],
})
export class PlacementIntelligenceModule {}
