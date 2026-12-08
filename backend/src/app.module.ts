import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { WebhookModule } from './webhooks/webhook.module';
import { EmailModule } from './email/email.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DepartmentsModule } from './departments/departments.module';
import { SectionsModule } from './sections/sections.module';
import { RegulationsModule } from './regulations/regulations.module';
import { SubjectsModule } from './subjects/subjects.module';
import { CourseOfferingsModule } from './course-offerings/course-offerings.module';
import { TimetableModule } from './timetable/timetable.module';
import { AttendanceModule } from './attendance/attendance.module';
import { ExamModule } from './exam/exam.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { PlacementsModule } from './placements/placements.module';
import { OnlineClassesModule } from './online-classes/online-classes.module';
import { CodeArenaModule } from './code-arena/code-arena.module';
import { SkillCoursesModule } from './skill-courses/skill-courses.module';
import { AdminBotModule } from './admin-bot/admin-bot.module';
import { GroupsModule } from './groups/groups.module';
import { AcademicCalendarModule } from './academic-calendar/academic-calendar.module';
import { SemesterPromotionModule } from './semester-promotion/semester-promotion.module';
import { RequestsModule } from './requests/requests.module';
import { ClubsModule } from './clubs/clubs.module';
import { CollegeMagazineModule } from './college-magazine/college-magazine.module';
import { CollegeGalleryModule } from './college-gallery/college-gallery.module';
import { EventsModule } from './events/events.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { PushModule } from './push/push.module';

// V-Connect 2.0 Modules
import { LmsModule } from './lms/lms.module';
import { FeesModule } from './fees/fees.module';
import { LibraryModule } from './library/library.module';
import { AdmissionsModule } from './admissions/admissions.module';
import { FacultyMgmtModule } from './faculty-mgmt/faculty-mgmt.module';
import { CampusFacilitiesModule } from './campus-facilities/campus-facilities.module';
import { AiAssistantModule } from './ai-assistant/ai-assistant.module';
import { AcademicIntelligenceModule } from './academic-intelligence/academic-intelligence.module';
import { PlacementIntelligenceModule } from './placement-intelligence/placement-intelligence.module';
import { AccreditationModule } from './accreditation/accreditation.module';
import { ParentPortalModule } from './parent-portal/parent-portal.module';
import { PrincipalModule } from './principal/principal.module';
import { MetricsModule } from './metrics/metrics.module';
import { MetricsInterceptor } from './metrics/metrics.interceptor';
import { StorageModule } from './storage/storage.module';
import { RagModule } from './rag/rag.module';

import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds
        limit: 100, // 100 requests per minute limit
      },
    ]),
    PrismaModule,
    RedisModule,
    WebhookModule,
    EmailModule,
    PushModule,
    AuthModule,
    UsersModule,
    DepartmentsModule,
    SectionsModule,
    RegulationsModule,
    SubjectsModule,
    CourseOfferingsModule,
    TimetableModule,
    AttendanceModule,
    ExamModule,
    AnnouncementsModule,
    PlacementsModule,
    OnlineClassesModule,
    CodeArenaModule,
    SkillCoursesModule,
    AdminBotModule,
    GroupsModule,
    AcademicCalendarModule,
    SemesterPromotionModule,
    RequestsModule,
    ClubsModule,
    CollegeMagazineModule,
    CollegeGalleryModule,
    EventsModule,
    AssignmentsModule,

    // V-Connect 2.0 Modules
    LmsModule,
    FeesModule,
    LibraryModule,
    AdmissionsModule,
    FacultyMgmtModule,
    CampusFacilitiesModule,
    AiAssistantModule,
    AcademicIntelligenceModule,
    PlacementIntelligenceModule,
    AccreditationModule,
    ParentPortalModule,
    PrincipalModule,
    MetricsModule,
    StorageModule,
    RagModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: MetricsInterceptor,
    },
  ],
})
export class AppModule {}
