import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AccreditationService } from './accreditation.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Accreditation Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('accreditation')
export class AccreditationController {
  constructor(private readonly service: AccreditationService) {}

  @Get('frameworks')
  @ApiOperation({ summary: 'List accreditation frameworks (NAAC, NBA, NIRF) and criteria' })
  getFrameworks() {
    return this.service.getFrameworks();
  }

  @Post('frameworks')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create new accreditation framework' })
  createFramework(@Body() body: any) {
    return this.service.createFramework(body);
  }

  @Post('criteria/:id/evidence')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FACULTY)
  @ApiOperation({ summary: 'Upload institutional evidence document for criteria' })
  uploadEvidence(
    @Param('id') criteriaId: string,
    @Body() body: any,
    @Req() req: any,
  ) {
    return this.service.uploadEvidence(req.user.sub, criteriaId, body);
  }

  @Get('publications')
  @ApiOperation({ summary: 'List faculty research publications' })
  getPublications(@Query('departmentId') departmentId?: string) {
    return this.service.getPublications(departmentId);
  }

  @Post('publications')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Add faculty publication' })
  addPublication(@Body() body: any, @Req() req: any) {
    return this.service.addPublication(req.user.sub, body);
  }

  @Get('summary')
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Executive NAAC and NIRF institutional metrics summary' })
  getSummary() {
    return this.service.getMetricsSummary();
  }
}
