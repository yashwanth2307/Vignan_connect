import {
  Controller,
  Get,
  Post,
  Body,
  Param,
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
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Get institutional fee structures' })
  getStructures() {
    return this.service.getStructures();
  }

  @Post('structures')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create new fee structure' })
  createStructure(@Body() body: any) {
    return this.service.createStructure(body);
  }

  @Post('pay')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.PARENT)
  @ApiOperation({ summary: 'Record fee payment with receipt generation' })
  pay(@Body() body: { studentId: string; amountPaid: number; feeStructureId?: string; paymentMode?: string }) {
    return this.service.recordPayment(body.studentId, body);
  }

  @Get('receipts/:receiptNumber')
  @ApiOperation({ summary: 'Get receipt details by receipt number' })
  getReceipt(@Param('receiptNumber') receiptNumber: string) {
    return this.service.getReceipt(receiptNumber);
  }

  @Get('admin/overview')
  @Roles(UserRole.ADMIN, UserRole.HOD)
  @ApiOperation({ summary: 'Fee collection analytics and balance summary' })
  getOverview() {
    return this.service.getAdminOverview();
  }
}
