import { Module } from '@nestjs/common';
import { GroupsService } from './groups.service';
import { GroupsController } from './groups.controller';
import { PdfIntegrityService } from './pdf-integrity.service';

@Module({
  controllers: [GroupsController],
  providers: [GroupsService, PdfIntegrityService],
  exports: [GroupsService, PdfIntegrityService],
})
export class GroupsModule {}
