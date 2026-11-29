import { Module } from '@nestjs/common';
import { CampusFacilitiesController } from './campus-facilities.controller';
import { CampusFacilitiesService } from './campus-facilities.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CampusFacilitiesController],
  providers: [CampusFacilitiesService],
  exports: [CampusFacilitiesService],
})
export class CampusFacilitiesModule {}
