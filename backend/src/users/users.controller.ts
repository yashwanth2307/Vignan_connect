import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateFacultyDto } from './dto/create-faculty.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Post('students')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('ADD_STUDENTS')
  @ApiOperation({
    summary: 'Register a new student (password defaults to student@{rollNo})',
  })
  createStudent(@Body() dto: CreateStudentDto) {
    return this.usersService.createStudent(dto);
  }

  @Post('students/bulk-validate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('ADD_STUDENTS')
  @ApiOperation({ summary: 'Preview & validate bulk student Excel/CSV rows for duplicates before import' })
  validateBulkStudents(@Body() body: { students: any[] }) {
    return this.usersService.validateBulkStudents(body.students);
  }

  @Post('students/bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('ADD_STUDENTS')
  @ApiOperation({ summary: 'Bulk upload students from parsed Excel data' })
  bulkCreateStudents(
    @Body()
    body: {
      students: Array<{
        name: string;
        email: string;
        phone?: string;
        rollNo: string;
        sectionId: string;
        departmentId: string;
        regulationId: string;
        batchStartYear: number;
        batchEndYear: number;
      }>;
    },
  ) {
    return this.usersService.bulkCreateStudents(body.students);
  }

  @Post('faculty')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('ADD_FACULTY')
  @ApiOperation({
    summary:
      'Register a new faculty member (password defaults to faculty@{empId})',
  })
  createFaculty(@Body() dto: CreateFacultyDto) {
    return this.usersService.createFaculty(dto);
  }

  @Post('faculty/bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('ADD_FACULTY')
  @ApiOperation({ summary: 'Bulk upload faculty from parsed Excel data' })
  bulkCreateFaculty(@Body() body: { faculties: any[] }) {
    return this.usersService.bulkCreateFaculty(body.faculties);
  }

  // ── Multi-Admin Management & Granular PBAC Endpoints ──
  @Get('admins')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'List all admin & principal accounts, invitations, and permission catalog' })
  getAdminAccounts() {
    return this.usersService.getAdminAccounts();
  }

  @Post('admins')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'Create an independent administrator account with granular permissions' })
  createAdminAccount(@Body() dto: any, @Req() req: any) {
    return this.usersService.createAdminAccount(req.user.sub, dto);
  }

  @Post('admins/invite')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'Create secure invitation link for a new administrator' })
  inviteAdminAccount(@Body() dto: any, @Req() req: any) {
    return this.usersService.inviteAdminAccount(req.user.sub, dto);
  }

  @Patch('admins/:id/permissions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'Update admin granular permissions, scope, or suspension state' })
  updateAdminPermissions(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.usersService.updateAdminPermissions(req.user.sub, id, dto);
  }

  @Post('admins/:id/revoke-sessions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'Immediately revoke all JWT and refresh sessions for an admin/user' })
  revokeAdminSessions(@Param('id') id: string, @Req() req: any) {
    return this.usersService.revokeAdminSessions(req.user.sub, id);
  }

  @Post('admins/:id/reassign')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'Reassign permissions & responsibilities from departing admin to target admin' })
  reassignAdminResponsibilities(
    @Param('id') fromId: string,
    @Body() body: { toAdminId: string; deactivateOutgoing?: boolean },
    @Req() req: any,
  ) {
    return this.usersService.reassignAdminResponsibilities(
      req.user.sub,
      fromId,
      body.toAdminId,
      body.deactivateOutgoing !== false,
    );
  }

  @Get(':id/activity')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('MANAGE_ADMINS')
  @ApiOperation({ summary: 'View login and audit activity history for a user/admin' })
  getUserActivity(@Param('id') id: string) {
    return this.usersService.getUserActivityHistory(id);
  }

  @Post('staff')
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.LIBRARY_ADMIN)
  @ApiOperation({
    summary:
      'Register Exam Cell, TPO, Fee Admin, or Library Admin staff',
  })
  createStaff(
    @Body()
    dto: {
      name: string;
      email: string;
      phone?: string;
      role: 'EXAM_CELL' | 'TPO' | 'FEE_ADMIN' | 'LIBRARY_ADMIN';
      password?: string;
    },
    @Req() req: any,
  ) {
    if (req.user.role === UserRole.FEE_ADMIN && dto.role !== 'FEE_ADMIN') {
      throw new ForbiddenException('Fee Admin can only create FEE_ADMIN accounts');
    }
    if (req.user.role === UserRole.LIBRARY_ADMIN && dto.role !== 'LIBRARY_ADMIN') {
      throw new ForbiddenException('Library Admin can only create LIBRARY_ADMIN accounts');
    }
    return this.usersService.createStaff(dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.FEE_ADMIN, UserRole.LIBRARY_ADMIN)
  @ApiOperation({ summary: 'List users, optionally filter by role' })
  findAll(@Query('role') role: UserRole | undefined, @Req() req: any) {
    if (req.user.role === UserRole.FEE_ADMIN) {
      return this.usersService.findAll(UserRole.FEE_ADMIN);
    }
    if (req.user.role === UserRole.LIBRARY_ADMIN) {
      return this.usersService.findAll(UserRole.LIBRARY_ADMIN);
    }
    return this.usersService.findAll(role);
  }

  // ── Student-specific routes MUST come BEFORE generic :id routes ──

  @Get('students/me')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get my student profile' })
  getMyProfile(@Req() req: any) {
    return this.usersService.getStudentProfile(req.user.sub);
  }

  @Patch('students/photo')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Upload passport photo (student self-service)' })
  uploadPhoto(@Req() req: any, @Body() body: { photoUrl: string }) {
    return this.usersService.updateStudentPhoto(req.user.sub, body.photoUrl);
  }

  @Get('students/section/:sectionId')
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.HOD)
  @ApiOperation({ summary: 'Get students by section' })
  getStudentsBySection(@Param('sectionId') sectionId: string) {
    return this.usersService.getStudentsBySection(sectionId);
  }

  // ── Student Portfolio & Skills Endpoints ──
  @Patch('students/skill-profile')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Update technical skills taxonomy and professional links' })
  updateSkillProfile(@Req() req: any, @Body() body: any) {
    return this.usersService.updateSkillProfile(req.user.sub, body);
  }

  @Post('students/projects')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Add a project to student portfolio' })
  addProject(@Req() req: any, @Body() body: any) {
    return this.usersService.addProject(req.user.sub, body);
  }

  @Delete('students/projects/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Delete a project from portfolio' })
  deleteProject(@Req() req: any, @Param('id') id: string) {
    return this.usersService.deleteProject(req.user.sub, id);
  }

  @Post('students/certifications')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Add a verified certificate' })
  addCertification(@Req() req: any, @Body() body: any) {
    return this.usersService.addCertification(req.user.sub, body);
  }

  @Delete('students/certifications/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Delete a certificate' })
  deleteCertification(@Req() req: any, @Param('id') id: string) {
    return this.usersService.deleteCertification(req.user.sub, id);
  }

  @Post('students/experiences')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Add experience or internship' })
  addExperience(@Req() req: any, @Body() body: any) {
    return this.usersService.addExperience(req.user.sub, body);
  }

  @Delete('students/experiences/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Delete experience' })
  deleteExperience(@Req() req: any, @Param('id') id: string) {
    return this.usersService.deleteExperience(req.user.sub, id);
  }

  @Post('students/achievements')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Add an achievement or hackathon win' })
  addAchievement(@Req() req: any, @Body() body: any) {
    return this.usersService.addAchievement(req.user.sub, body);
  }

  @Delete('students/achievements/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Delete an achievement' })
  deleteAchievement(@Req() req: any, @Param('id') id: string) {
    return this.usersService.deleteAchievement(req.user.sub, id);
  }

  // ── Generic :id routes come AFTER specific routes ──

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id/toggle-active')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('EDIT_STUDENTS')
  @ApiOperation({ summary: 'Toggle user active status' })
  toggleActive(@Param('id') id: string) {
    return this.usersService.toggleActive(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('EDIT_STUDENTS')
  @ApiOperation({ summary: 'Update basic user details' })
  updateUser(@Param('id') id: string, @Body() dto: any) {
    return this.usersService.updateUser(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequirePermissions('DELETE_STUDENTS')
  @ApiOperation({
    summary: 'Delete user completely (cascade deletes all related records)',
  })
  deleteUser(@Param('id') id: string) {
    return this.usersService.deleteUser(id);
  }
}
