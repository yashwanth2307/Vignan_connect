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
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Get cohort risk indicators, distribution, and critical student list' })
  getRiskSummary() {
    return this.service.getRiskSummary();
  }

  @Get('student/:id')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Get deep risk factor breakdown for a specific student' })
  getStudentRisk(@Param('id') id: string) {
    return this.service.getStudentRisk(id);
  }

  @Post('mentor-alerts')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Trigger a mentor alert for an at-risk student' })
  createMentorAlert(
    @Body() body: { studentId: string; alertType: string; message: string },
    @Req() req: any,
  ) {
    return this.service.createMentorAlert(body.studentId, req.user.sub, body.alertType, body.message);
  }

  @Get('my-alerts')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'List alerts assigned to current mentor' })
  getMyAlerts(@Req() req: any) {
    return this.service.getMyAlerts(req.user.sub);
  }

  @Patch('alerts/:id/resolve')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Resolve an active mentor alert' })
  resolveAlert(@Param('id') id: string, @Body() body: { notes: string }) {
    return this.service.resolveAlert(id, body.notes);
  }
}
