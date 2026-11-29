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
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Post('students')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Register a new student (password defaults to student@{rollNo})',
  })
  createStudent(@Body() dto: CreateStudentDto) {
    return this.usersService.createStudent(dto);
  }

  @Post('students/bulk')
  @Roles(UserRole.ADMIN)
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
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Register a new faculty member (password defaults to faculty@{empId})',
  })
  createFaculty(@Body() dto: CreateFacultyDto) {
    return this.usersService.createFaculty(dto);
  }

  @Post('faculty/bulk')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk upload faculty from parsed Excel data' })
  bulkCreateFaculty(@Body() body: { faculties: any[] }) {
    return this.usersService.bulkCreateFaculty(body.faculties);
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
  @Roles(UserRole.ADMIN, UserRole.FEE_ADMIN, UserRole.LIBRARY_ADMIN)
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
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Toggle user active status' })
  toggleActive(@Param('id') id: string) {
    return this.usersService.toggleActive(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update basic user details' })
  updateUser(@Param('id') id: string, @Body() dto: any) {
    return this.usersService.updateUser(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Delete user completely (cascade deletes all related records)',
  })
  deleteUser(@Param('id') id: string) {
    return this.usersService.deleteUser(id);
  }
}
