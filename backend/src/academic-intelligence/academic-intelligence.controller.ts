import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AcademicIntelligenceService } from './academic-intelligence.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Academic Intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('academic-intelligence')
export class AcademicIntelligenceController {
  constructor(private readonly service: AcademicIntelligenceService) {}

  @Get('risk-summary')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get cohort risk indicators, distribution, and critical student list with assigned mentors' })
  getRiskSummary(@Req() req: any) {
    return this.service.getRiskSummary(req.user.sub, req.user.role);
  }

  @Get('mentors')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List faculty mentors, sections, and student mentor assignments' })
  getMentors(@Req() req: any) {
    return this.service.getMentorsAndAssignments(req.user.sub, req.user.role);
  }

  @Post('assign-mentor')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a faculty mentor to a section or selected students' })
  assignMentor(
    @Body() body: { facultyId: string; sectionId?: string; studentIds?: string[] },
    @Req() req: any,
  ) {
    return this.service.assignMentor(req.user.sub, req.user.role, body);
  }

  @Get('student/:id')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get deep risk factor breakdown for a specific student' })
  getStudentRisk(@Param('id') id: string) {
    return this.service.getStudentRisk(id);
  }

  @Post('mentor-alerts')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Trigger a mentor alert routed to the student assigned mentor' })
  createMentorAlert(
    @Body() body: { studentId: string; alertType: string; message: string; overrideMentorFacultyId?: string },
    @Req() req: any,
  ) {
    return this.service.createMentorAlert(
      body.studentId,
      req.user.sub,
      body.alertType,
      body.message,
      body.overrideMentorFacultyId,
    );
  }

  @Get('my-alerts')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'List alerts assigned to current mentor' })
  getMyAlerts(@Req() req: any) {
    return this.service.getMyAlerts(req.user.sub);
  }

  @Get('student-alerts')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'List risk counseling alerts for the logged-in student' })
  getStudentAlerts(@Req() req: any) {
    return this.service.getStudentAlerts(req.user.sub);
  }

  @Get('mentees/ai-report')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Generate AI-analyzed report of mentor students certificates and projects for Excel export' })
  getMenteeAiReport(@Req() req: any) {
    return this.service.getMenteeAiReport(req.user.sub, req.user.role, req.query?.facultyId);
  }

  @Patch('alerts/:id/resolve')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Resolve an active mentor alert' })
  resolveAlert(@Param('id') id: string, @Body() body: { notes: string }) {
    return this.service.resolveAlert(id, body.notes);
  }
}
