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
import { FacultyMgmtService } from './faculty-mgmt.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Faculty Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('faculty-mgmt')
export class FacultyMgmtController {
  constructor(private readonly service: FacultyMgmtService) {}

  @Get('workload')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Calculate faculty teaching and lab workload' })
  getWorkload(@Req() req: any) {
    return this.service.getWorkload(req.user.sub);
  }

  @Post('leaves')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Apply for faculty leave' })
  applyLeave(@Body() body: any, @Req() req: any) {
    return this.service.applyLeave(req.user.sub, body);
  }

  @Get('leaves')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get leave history or pending approval queue' })
  getLeaves(@Req() req: any) {
    return this.service.getLeaves(req.user.sub, req.user.role);
  }

  @Patch('leaves/:id/review')
  @Roles(UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve or reject faculty leave' })
  reviewLeave(
    @Param('id') id: string,
    @Body() body: { status: string },
    @Req() req: any,
  ) {
    return this.service.reviewLeave(id, req.user.sub, body.status);
  }

  @Post('appraisal')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Submit or evaluate annual faculty appraisal' })
  submitAppraisal(@Body() body: any, @Req() req: any) {
    return this.service.submitAppraisal(req.user.sub, body);
  }
}
