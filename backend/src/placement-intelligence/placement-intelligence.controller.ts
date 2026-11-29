import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { PlacementIntelligenceService } from './placement-intelligence.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Placement Intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('placement-intelligence')
export class PlacementIntelligenceController {
  constructor(private readonly service: PlacementIntelligenceService) {}

  @Get('profile')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get current student skill profile and verified credentials' })
  getProfile(@Req() req: any) {
    return this.service.getStudentSkillProfile(req.user.sub);
  }

  @Put('profile')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Update student skill profile' })
  updateProfile(@Body() body: any, @Req() req: any) {
    return this.service.updateSkillProfile(req.user.sub, body);
  }

  @Post('certifications')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Add verified skill certification' })
  addCertification(@Body() body: any, @Req() req: any) {
    return this.service.addCertification(req.user.sub, body);
  }

  @Post('resumes')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Upload resume and compute ATS score' })
  uploadResume(@Body() body: any, @Req() req: any) {
    return this.service.uploadResume(req.user.sub, body);
  }

  @Get('drives/:id/match')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Evaluate candidate company-specific eligibility & gap analysis' })
  matchDrive(@Param('id') driveId: string, @Req() req: any) {
    return this.service.matchDrive(req.user.sub, driveId);
  }

  @Get('tpo-analytics')
  @Roles(UserRole.TPO, UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'TPO batch placement readiness score & skill distribution' })
  getTpoAnalytics() {
    return this.service.getTpoAnalytics();
  }
}
