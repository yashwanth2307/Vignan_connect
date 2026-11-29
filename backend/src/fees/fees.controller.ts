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

  @Post('pay')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.PARENT)
  @ApiOperation({ summary: 'Record fee payment with receipt generation and auto bus-pass activation' })
  pay(@Body() body: { studentId: string; amountPaid: number; feeStructureId?: string; paymentMode?: string }) {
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
      body.academicYear || '2024-2025',
    );
  }

  @Get('admin/overview')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Fee collection analytics and balance summary' })
  getOverview() {
    return this.service.getAdminOverview();
  }

  @Get('admin/dues')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get student dues ledgers for fee administration' })
  getAllDues(@Query() query: { search?: string; status?: string; departmentId?: string }) {
    return this.service.getAllDues(query);
  }

  @Get('admin/payments')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN)
  @ApiOperation({ summary: 'Get list of fee payments for reconciliation' })
  getAllPayments() {
    return this.service.getAllPayments();
  }
}
