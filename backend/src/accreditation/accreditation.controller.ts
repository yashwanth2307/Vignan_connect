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
  @ApiOperation({ summary: 'List faculty research publications, patents & certificates' })
  getPublications(@Query('departmentId') departmentId?: string, @Query('facultyOnly') facultyOnly?: string, @Req() req?: any) {
    return this.service.getPublications(departmentId, facultyOnly === 'true' ? req?.user?.sub : undefined);
  }

  @Post('publications')
  @Roles(UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Add faculty or HOD publication, research grant, or certificate' })
  addPublication(@Body() body: any, @Req() req: any) {
    return this.service.addPublication(req.user.sub, body);
  }

  @Post('publications/:id/delete')
  @Roles(UserRole.FACULTY, UserRole.HOD, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a faculty/HOD publication or certificate' })
  deletePublication(@Param('id') id: string, @Req() req: any) {
    return this.service.deletePublication(id, req.user.sub, req.user.role);
  }

  @Get('summary')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Executive NAAC, NBA, and NIRF institutional metrics summary' })
  getSummary(@Query('departmentId') departmentId?: string) {
    return this.service.getMetricsSummary(departmentId);
  }
}
