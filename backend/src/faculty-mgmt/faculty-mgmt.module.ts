import { Module } from '@nestjs/common';
import { FacultyMgmtController } from './faculty-mgmt.controller';
import { FacultyMgmtService } from './faculty-mgmt.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [FacultyMgmtController],
  providers: [FacultyMgmtService],
  exports: [FacultyMgmtService],
})
export class FacultyMgmtModule {}
