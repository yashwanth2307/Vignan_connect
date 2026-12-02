import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ExamService } from './exam.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Exam')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('exam')
export class ExamController {
  constructor(private service: ExamService) {}

  // ── Semesters ──
  @Get('semesters')
  @ApiOperation({ summary: 'List all semesters' })
  listSemesters(@Query('departmentId') departmentId?: string) {
    return this.service.listSemesters(departmentId);
  }

  // ── Exam Sessions ──
  @Post('sessions')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create exam session' })
  createSession(
    @Body()
    data: {
      subjectId: string;
      date: string;
      slot: string;
      semesterId: string;
    },
  ) {
    return this.service.createExamSession(data);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List exam sessions' })
  listSessions(@Query('semesterId') semesterId?: string) {
    return this.service.listExamSessions(semesterId);
  }

  @Get('sessions/:id/scripts')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'List answer scripts for an exam session' })
  listSessionScripts(@Param('id') id: string) {
    return this.service.listSessionScripts(id);
  }

  @Post('sessions/:id/generate-scripts')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Generate barcoded answer scripts' })
  generateScripts(@Param('id') id: string) {
    return this.service.generateAnswerScripts(id);
  }

  @Post('scripts/:scriptId/scan')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Attach scanned paper URL or mark script scanned' })
  attachScriptScan(
    @Param('scriptId') scriptId: string,
    @Body() body: { fileUrl?: string },
  ) {
    return this.service.attachScriptScan(scriptId, body.fileUrl);
  }

  @Post('sessions/:id/distribute')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Distribute scripts for evaluation' })
  distribute(
    @Param('id') id: string,
    @Body() body?: { facultyId?: string },
  ) {
    return this.service.distributeScripts(id, body?.facultyId);
  }

  // ── Faculty Marks & Paper Evaluation ──
  @Get('evaluations/my')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Get my evaluation tasks' })
  getMyEvaluations(@Req() req: any) {
    return this.service.getMyEvaluationTasks(req.user.sub);
  }

  @Post('evaluations/:taskId/submit')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Submit evaluated marks for an allocated answer script' })
  submitEvaluationTask(
    @Param('taskId') taskId: string,
    @Body() body: { marksObtained: number; remarks?: string },
    @Req() req: any,
  ) {
    return this.service.submitEvaluationTask(taskId, body, req.user.sub);
  }

  @Post('marks')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.EXAM_CELL)
  @ApiOperation({ summary: 'Submit marks for one student' })
  submitMarks(@Body() data: any) {
    return this.service.submitMarks(data);
  }

  @Post('marks/bulk')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk upload marks for multiple students' })
  bulkUploadMarks(@Body() body: { entries: any[] }) {
    return this.service.bulkUploadMarks(body.entries);
  }

  // ── Exam Cell Configuration & Controller Signature ──
  @Get('config/active')
  @ApiOperation({ summary: 'Get active exam cell credentials & official signatures' })
  getActiveExamConfig() {
    return this.service.getExamConfig();
  }

  @Post('config')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update Controller of Examinations signature & institution seal' })
  updateExamConfig(@Body() body: any, @Req() req: any) {
    return this.service.updateExamConfig({
      ...body,
      updatedBy: req.user.sub,
    });
  }

  // ── Hall Tickets ──
  @Post('hall-tickets/generate')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Generate hall tickets for a semester' })
  generateHallTickets(
    @Body() body: { semesterId: string; sectionId?: string },
  ) {
    return this.service.generateHallTickets(body.semesterId, body.sectionId);
  }

  @Get('hall-tickets/my')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get my hall tickets (student)' })
  getMyHallTickets(@Req() req: any) {
    return this.service.getStudentHallTickets(req.user.sub);
  }

  @Get('hall-tickets/:id')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get single hall ticket details (IDOR protected)' })
  getHallTicketById(@Param('id') id: string, @Req() req: any) {
    return this.service.getHallTicketById(id, req.user.sub, req.user.role);
  }

  // ── Marks Verification ──
  @Patch('marks/:id/verify')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Verify marks' })
  verifyMarks(@Param('id') id: string, @Req() req: any) {
    return this.service.verifyMarks(id, req.user.sub);
  }

  @Patch('marks/:id/lock')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Lock marks' })
  lockMarks(@Param('id') id: string) {
    return this.service.lockMarks(id);
  }

  @Post('results/release/:semesterId')
  @Roles(UserRole.EXAM_CELL, UserRole.ADMIN)
  @ApiOperation({ summary: 'Release results for semester' })
  release(@Param('semesterId') semesterId: string) {
    return this.service.releaseResults(semesterId);
  }

  // ── Student Marks ──
  @Get('marks/student')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get my marks (student)' })
  getMyMarks(@Req() req: any) {
    return this.service.getStudentMarks(req.user.sub);
  }

  @Get('marks')
  @Roles(UserRole.ADMIN, UserRole.EXAM_CELL)
  @ApiOperation({ summary: 'Get all marks' })
  getAllMarks(
    @Query('semesterId') semesterId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.getAllMarks(semesterId, status);
  }

  // ── Download Reports ──
  @Get('reports/marks')
  @Roles(UserRole.ADMIN, UserRole.EXAM_CELL, UserRole.HOD)
  @ApiOperation({ summary: 'Download marks report with filters' })
  getMarksReport(
    @Query('semesterId') semesterId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('batchStartYear') batchStartYear?: number,
    @Query('batchEndYear') batchEndYear?: number,
  ) {
    return this.service.getMarksReport({
      semesterId,
      sectionId,
      departmentId,
      batchStartYear,
      batchEndYear,
    });
  }

  @Get('reports/attendance')
  @Roles(UserRole.ADMIN, UserRole.EXAM_CELL, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Download attendance report with filters' })
  getAttendanceReport(
    @Query('semesterId') semesterId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('batchStartYear') batchStartYear?: number,
    @Query('batchEndYear') batchEndYear?: number,
  ) {
    return this.service.getAttendanceReport({
      semesterId,
      sectionId,
      departmentId,
      batchStartYear,
      batchEndYear,
    });
  }
}
