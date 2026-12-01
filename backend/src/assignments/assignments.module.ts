import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { PdfIntegrityService } from '../groups/pdf-integrity.service';

@Module({
  controllers: [AssignmentsController],
  providers: [AssignmentsService, PdfIntegrityService],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
