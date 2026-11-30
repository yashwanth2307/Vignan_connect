import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FeesService } from './fees.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Fees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('fees')
export class FeesController {
  constructor(private readonly service: FeesService) {}

  @Get('my-dues')
  @Roles(UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get current student fee dues and payment history' })
  getMyDues(@Req() req: any) {
    return this.service.getMyDues(req.user.sub);
  }

  @Get('structures')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get institutional fee structures' })
  getStructures() {
    return this.service.getStructures();
  }

  @Post('structures')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Create new fee structure' })
  createStructure(@Body() body: any) {
    return this.service.createStructure(body);
  }

  @Put('structures/:id')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Update existing fee structure' })
  updateStructure(@Param('id') id: string, @Body() body: any) {
    return this.service.updateStructure(id, body);
  }

  @Delete('structures/:id')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Delete fee structure' })
  deleteStructure(@Param('id') id: string) {
    return this.service.deleteStructure(id);
  }

  @Post('pay')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.PARENT)
  @ApiOperation({ summary: 'Record fee payment with receipt generation and auto bus-pass activation' })
  pay(@Body() body: { studentId: string; amountPaid: number; feeStructureId?: string; paymentMode?: string; transactionRef?: string }) {
    return this.service.recordPayment(body.studentId, body);
  }

  @Get('receipts/:receiptNumber')
  @ApiOperation({ summary: 'Get receipt details by receipt number' })
  getReceipt(@Param('receiptNumber') receiptNumber: string) {
    return this.service.getReceipt(receiptNumber);
  }

  @Get('bus-pass/my')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get verified student digital bus pass' })
  getMyBusPass(@Req() req: any) {
    return this.service.getStudentBusPass(req.user.sub);
  }

  @Post('bus-pass/activate/:studentId')
  @Roles(UserRole.FEE_ADMIN, UserRole.ADMIN)
  @ApiOperation({ summary: 'Manually trigger student bus pass activation' })
  activatePass(
    @Param('studentId') studentId: string,
    @Body() body: { paymentId?: string; academicYear?: string },
  ) {
    return this.service.activateBusPass(
      studentId,
      body.paymentId || 'MANUAL-CLEARANCE',
      body.academicYear || '2026-2027',
    );
  }

  @Get('admin/overview')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Fee collection analytics, year-wise breakdown, and quota summary' })
  getOverview() {
    return this.service.getAdminOverview();
  }

  @Get('admin/dues')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get student dues ledgers with multi-filter (year, branch, section, quota, transit, status)' })
  getAllDues(
    @Query() query: {
      year?: string;
      departmentId?: string;
      sectionId?: string;
      quota?: string;
      status?: string;
      search?: string;
      transit?: string;
    },
  ) {
    return this.service.getAllDues(query);
  }

  @Get('bus-routes')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get institutional bus routes with stops and pickup fees' })
  getBusRoutes() {
    return this.service.getBusRoutes();
  }

  @Post('bus-routes')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Create new college bus route with stops and pickup fees' })
  createBusRoute(@Body() body: any) {
    return this.service.createBusRoute(body);
  }

  @Put('bus-routes/:id')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Update college bus route and its stops' })
  updateBusRoute(@Param('id') id: string, @Body() body: any) {
    return this.service.updateBusRoute(id, body);
  }

  @Delete('bus-routes/:id')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Delete college bus route' })
  deleteBusRoute(@Param('id') id: string) {
    return this.service.deleteBusRoute(id);
  }

  @Get('bus-routes/:id/students')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get list of students assigned to this bus route' })
  getRouteStudents(@Param('id') id: string) {
    return this.service.getRouteStudents(id);
  }

  @Post('admin/assign-bus-fee')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Assign additional bus transit fee to selected students' })
  assignBusFee(
    @Body() body: {
      studentIds: string[];
      busRouteId?: string;
      busStopId?: string;
      busFeeAmount: number;
      academicYear?: string;
    },
  ) {
    return this.service.assignBusFee(body);
  }

  @Delete('admin/remove-bus-fee/:studentId')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Remove bus transit fee and deactivate transit pass for student' })
  removeBusFee(@Param('studentId') studentId: string) {
    return this.service.removeBusFee(studentId);
  }

  @Patch('admin/students/:studentId')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Update student fee profile, quota (Convener/Management), and dues' })
  updateStudentFeeProfile(
    @Param('studentId') studentId: string,
    @Body() body: {
      admissionQuota?: string;
      govtReimbursementStatus?: string;
      govtReimbursementAmount?: number;
      totalFee?: number;
      balanceDue?: number;
    },
  ) {
    return this.service.updateStudentFeeProfile(studentId, body);
  }

  @Post('admin/sync-dues')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Sync fee dues for all students based on their promoted semester and year' })
  syncDues(@Body() body: { academicYear?: string }) {
    return this.service.syncPromotedStudentDues(body.academicYear || '2026-2027');
  }

  @Get('admin/payments')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get list of fee payments for reconciliation' })
  getAllPayments() {
    return this.service.getAllPayments();
  }
}
