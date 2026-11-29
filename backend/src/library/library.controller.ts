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
import { LibraryService } from './library.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Library')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('library')
export class LibraryController {
  constructor(private readonly service: LibraryService) {}

  @Get('books')
  @ApiOperation({ summary: 'Search and list library catalog' })
  getBooks(@Query() query: { search?: string; category?: string; departmentId?: string }) {
    return this.service.getBooks(query);
  }

  @Post('books')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Add book to catalog and generate copies' })
  addBook(@Body() body: any, @Req() req: any) {
    return this.service.addBook(req.user.sub, body);
  }

  @Post('borrow')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Issue book copy to student or faculty' })
  borrowBook(@Body() body: any, @Req() req: any) {
    return this.service.borrowBook(req.user.sub, body);
  }

  @Post('return/:borrowId')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Return borrowed book copy and calculate fine' })
  returnBook(@Param('borrowId') borrowId: string, @Req() req: any) {
    return this.service.returnBook(req.user.sub, borrowId);
  }

  @Get('my-borrows')
  @ApiOperation({ summary: 'Get current user active and past borrowed books' })
  getMyBorrows(@Req() req: any) {
    return this.service.getMyBorrows(req.user.sub);
  }

  @Get('admin/stats')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Get library collection and circulation statistics' })
  getStats() {
    return this.service.getAdminStats();
  }

  @Get('admin/borrows')
  @Roles(UserRole.ADMIN, UserRole.HOD, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'Get all active and past circulation borrow records' })
  getAllBorrows(@Query() query: { status?: string; search?: string }) {
    return this.service.getAllBorrows(query);
  }
}
