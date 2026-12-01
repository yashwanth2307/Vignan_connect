import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { PrincipalService } from './principal.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Principal Leadership & Governance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller('principal')
export class PrincipalController {
  constructor(private readonly service: PrincipalService) {}

  @Get('overview')
  @Roles(UserRole.PRINCIPAL, UserRole.ADMIN)
  @RequirePermissions('VIEW_REPORTS')
  @ApiOperation({ summary: 'Institution-wide executive overview, academics, placements, fees & library analytics' })
  getOverview() {
    return this.service.getInstitutionOverview();
  }

  @Get('approvals')
  @Roles(UserRole.PRINCIPAL, UserRole.ADMIN, UserRole.HOD, UserRole.EXAM_CELL, UserRole.TPO, UserRole.FEE_ADMIN, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'List institutional approval workflow requests' })
  getApprovals(@Query('status') status?: string, @Query('category') category?: string) {
    return this.service.getApprovals(status, category);
  }

  @Post('approvals')
  @Roles(UserRole.PRINCIPAL, UserRole.ADMIN, UserRole.HOD, UserRole.EXAM_CELL, UserRole.TPO, UserRole.FEE_ADMIN, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Submit a policy change, announcement, report, or request for Principal review' })
  createApproval(@Body() body: any, @Req() req: any) {
    return this.service.createApprovalRequest(req.user.sub, req.user.role, body);
  }

  @Patch('approvals/:id/decide')
  @Roles(UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Principal decision (APPROVE / REJECT / RETURN) with audit log' })
  decideApproval(
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED' | 'RETURNED'; comments?: string },
    @Req() req: any,
  ) {
    return this.service.decideApproval(req.user.sub, id, body);
  }

  @Get('audit-logs')
  @Roles(UserRole.PRINCIPAL, UserRole.ADMIN)
  @RequirePermissions('VIEW_REPORTS')
  @ApiOperation({ summary: 'View institutional audit trail across admins and leadership' })
  getAuditLogs(@Query('limit') limit?: string) {
    return this.service.getAuditLogs(limit ? Number(limit) : 60);
  }
}
