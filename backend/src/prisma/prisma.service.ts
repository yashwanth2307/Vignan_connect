import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await this.$connect();
    await this.ensureV2Tables();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  private async ensureV2Tables() {
    const ddlStatements = [
      `ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'PRINCIPAL';`,
      `ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FEE_ADMIN';`,
      `ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'LIBRARY_ADMIN';`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "responsibilityLabel" TEXT;`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "departmentScope" TEXT;`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 1;`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);`,
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "invitedById" TEXT;`,
      `CREATE TABLE IF NOT EXISTS "fee_structures" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "departmentId" TEXT,
        "academicYear" TEXT NOT NULL,
        "totalAmount" DOUBLE PRECISION NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'TUITION',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "fee_installments" (
        "id" TEXT NOT NULL,
        "feeStructureId" TEXT NOT NULL,
        "installmentNumber" INTEGER NOT NULL,
        "dueDate" TIMESTAMP(3) NOT NULL,
        "amount" DOUBLE PRECISION NOT NULL,
        "lateFinePerDay" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        CONSTRAINT "fee_installments_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "fee_payments" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "feeStructureId" TEXT,
        "amountPaid" DOUBLE PRECISION NOT NULL,
        "paymentMode" TEXT NOT NULL DEFAULT 'ONLINE',
        "transactionRef" TEXT NOT NULL,
        "gatewayOrderId" TEXT,
        "gatewayPaymentId" TEXT,
        "status" TEXT NOT NULL DEFAULT 'SUCCESS',
        "receiptNumber" TEXT NOT NULL,
        "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "fee_payments_transactionRef_key" ON "fee_payments"("transactionRef");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "fee_payments_receiptNumber_key" ON "fee_payments"("receiptNumber");`,
      `CREATE TABLE IF NOT EXISTS "fee_dues" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "academicYear" TEXT NOT NULL,
        "totalFee" DOUBLE PRECISION NOT NULL,
        "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "balanceDue" DOUBLE PRECISION NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'DUE',
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "fee_dues_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "fee_dues_studentId_academicYear_key" ON "fee_dues"("studentId", "academicYear");`,
      `CREATE TABLE IF NOT EXISTS "books" (
        "id" TEXT NOT NULL,
        "isbn" TEXT,
        "title" TEXT NOT NULL,
        "author" TEXT NOT NULL,
        "publisher" TEXT,
        "edition" TEXT,
        "publicationYear" INTEGER,
        "departmentId" TEXT,
        "category" TEXT NOT NULL DEFAULT 'General',
        "shelfLocation" TEXT,
        "totalCopies" INTEGER NOT NULL DEFAULT 1,
        "availableCopies" INTEGER NOT NULL DEFAULT 1,
        "coverUrl" TEXT,
        "createdById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "books_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "book_copies" (
        "id" TEXT NOT NULL,
        "bookId" TEXT NOT NULL,
        "accessionNumber" TEXT NOT NULL,
        "barcode" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "book_copies_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "book_copies_accessionNumber_key" ON "book_copies"("accessionNumber");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "book_copies_barcode_key" ON "book_copies"("barcode");`,
      `CREATE TABLE IF NOT EXISTS "book_borrows" (
        "id" TEXT NOT NULL,
        "bookCopyId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "rollOrEmpNo" TEXT NOT NULL,
        "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "dueDate" TIMESTAMP(3) NOT NULL,
        "returnDate" TIMESTAMP(3),
        "status" TEXT NOT NULL DEFAULT 'BORROWED',
        "fineAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "finePaid" BOOLEAN NOT NULL DEFAULT false,
        "issuedById" TEXT,
        "receivedById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "book_borrows_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "book_reservations" (
        "id" TEXT NOT NULL,
        "bookId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "reservationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiryDate" TIMESTAMP(3) NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'WAITING',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "book_reservations_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "bus_routes" (
        "id" TEXT NOT NULL,
        "routeNumber" TEXT NOT NULL,
        "routeName" TEXT NOT NULL,
        "startingPoint" TEXT NOT NULL,
        "destination" TEXT NOT NULL,
        "driverName" TEXT,
        "driverPhone" TEXT,
        "vehicleNumber" TEXT NOT NULL,
        "totalCapacity" INTEGER NOT NULL DEFAULT 50,
        "occupiedSeats" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bus_routes_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "bus_routes_routeNumber_key" ON "bus_routes"("routeNumber");`,
      `CREATE TABLE IF NOT EXISTS "bus_stops" (
        "id" TEXT NOT NULL,
        "busRouteId" TEXT NOT NULL,
        "stopName" TEXT NOT NULL,
        "arrivalTime" TEXT NOT NULL,
        "pickupFee" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "stopOrder" INTEGER NOT NULL,
        CONSTRAINT "bus_stops_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "bus_passes" (
        "id" TEXT NOT NULL,
        "passNumber" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "busRouteId" TEXT NOT NULL,
        "busStopId" TEXT NOT NULL,
        "paymentId" TEXT NOT NULL,
        "academicYear" TEXT NOT NULL,
        "validFrom" TIMESTAMP(3) NOT NULL,
        "validUntil" TIMESTAMP(3) NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'ACTIVE',
        "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "bus_passes_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "bus_passes_passNumber_key" ON "bus_passes"("passNumber");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "bus_passes_studentId_key" ON "bus_passes"("studentId");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "bus_passes_paymentId_key" ON "bus_passes"("paymentId");`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "admissionQuota" TEXT NOT NULL DEFAULT 'CONVENER';`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "govtReimbursementStatus" TEXT NOT NULL DEFAULT 'NA';`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "govtReimbursementAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0;`,
      `ALTER TABLE "fee_structures" ADD COLUMN IF NOT EXISTS "yearLevel" INTEGER NOT NULL DEFAULT 1;`,
      `ALTER TABLE "fee_structures" ADD COLUMN IF NOT EXISTS "quota" TEXT NOT NULL DEFAULT 'ALL';`,
      `ALTER TABLE "fee_dues" ADD COLUMN IF NOT EXISTS "yearLevel" INTEGER NOT NULL DEFAULT 1;`,
      `ALTER TABLE "fee_dues" ADD COLUMN IF NOT EXISTS "govtDues" DOUBLE PRECISION NOT NULL DEFAULT 0.0;`,
      `ALTER TABLE "fee_dues" ADD COLUMN IF NOT EXISTS "govtStatus" TEXT NOT NULL DEFAULT 'NA';`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "usesBus" BOOLEAN NOT NULL DEFAULT false;`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "busRouteId" TEXT;`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "busStopId" TEXT;`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "busFee" DOUBLE PRECISION NOT NULL DEFAULT 0.0;`,
      `ALTER TABLE "fee_dues" ADD COLUMN IF NOT EXISTS "busFee" DOUBLE PRECISION NOT NULL DEFAULT 0.0;`,
      `ALTER TABLE "fee_dues" ADD COLUMN IF NOT EXISTS "busPassStatus" TEXT NOT NULL DEFAULT 'INACTIVE';`,
      `CREATE TABLE IF NOT EXISTS "ai_audit_logs" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "query" TEXT NOT NULL,
        "intent" TEXT,
        "recordsAccessedJson" TEXT NOT NULL DEFAULT '[]',
        "ipAddress" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "ai_audit_logs_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "student_skill_profiles" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "primarySkills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "secondarySkills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "bio" TEXT,
        "githubUrl" TEXT,
        "linkedinUrl" TEXT,
        "portfolioUrl" TEXT,
        "codingRating" INTEGER NOT NULL DEFAULT 0,
        "verifiedPoints" INTEGER NOT NULL DEFAULT 0,
        "resumeUrl" TEXT,
        "readinessScore" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_skill_profiles_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "student_skill_profiles_studentId_key" ON "student_skill_profiles"("studentId");`,
      `CREATE TABLE IF NOT EXISTS "student_certifications" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "issuingOrg" TEXT NOT NULL,
        "issueDate" TIMESTAMP(3),
        "expiryDate" TIMESTAMP(3),
        "credentialId" TEXT,
        "credentialUrl" TEXT,
        "verificationStatus" TEXT NOT NULL DEFAULT 'VERIFIED',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_certifications_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "student_resumes" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "fileUrl" TEXT NOT NULL,
        "parsedText" TEXT,
        "atsScore" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "isPrimary" BOOLEAN NOT NULL DEFAULT true,
        "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_resumes_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "student_projects" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "problemStatement" TEXT,
        "technologies" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "githubUrl" TEXT,
        "liveUrl" TEXT,
        "mediaUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "projectCategory" TEXT NOT NULL DEFAULT 'ACADEMIC',
        "isTeamProject" BOOLEAN NOT NULL DEFAULT false,
        "teamRole" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_projects_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "student_achievements" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "eventName" TEXT,
        "positionOrRank" TEXT,
        "dateAchieved" TIMESTAMP(3),
        "proofDocumentUrl" TEXT,
        "isVerified" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_achievements_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "student_experiences" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "companyOrOrg" TEXT NOT NULL,
        "roleTitle" TEXT NOT NULL,
        "experienceType" TEXT NOT NULL DEFAULT 'INTERNSHIP',
        "startDate" TIMESTAMP(3) NOT NULL,
        "endDate" TIMESTAMP(3),
        "isCurrent" BOOLEAN NOT NULL DEFAULT false,
        "description" TEXT,
        "certificateUrl" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "student_experiences_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "admin_invitations" (
        "id" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "role" "UserRole" NOT NULL DEFAULT 'ADMIN',
        "responsibilityLabel" TEXT,
        "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "departmentScope" TEXT,
        "token" TEXT NOT NULL,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "acceptedAt" TIMESTAMP(3),
        "invitedById" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "admin_invitations_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "admin_invitations_token_key" ON "admin_invitations"("token");`,
      `CREATE TABLE IF NOT EXISTS "principal_approvals" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'POLICY_CHANGE',
        "description" TEXT NOT NULL,
        "payloadJson" TEXT NOT NULL DEFAULT '{}',
        "requestedById" TEXT NOT NULL,
        "requestedByName" TEXT,
        "requestedByRole" TEXT,
        "departmentId" TEXT,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "principalComments" TEXT,
        "reviewedById" TEXT,
        "reviewedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "principal_approvals_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "ai_feedback" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "role" TEXT NOT NULL,
        "query" TEXT NOT NULL,
        "answerPreview" TEXT,
        "rating" TEXT NOT NULL,
        "comment" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "ai_feedback_pkey" PRIMARY KEY ("id")
      );`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "fileHash" TEXT;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "extractedText" TEXT;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "pdfFingerprint" TEXT;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "aiGeneratedScore" DOUBLE PRECISION;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "handwritingScore" DOUBLE PRECISION;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "integrityStatus" TEXT NOT NULL DEFAULT 'PENDING';`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "integritySummary" TEXT;`,
      `ALTER TABLE "group_submissions" ADD COLUMN IF NOT EXISTS "needsReview" BOOLEAN NOT NULL DEFAULT false;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "fileHash" TEXT;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "pdfFingerprint" TEXT;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "aiGeneratedScore" DOUBLE PRECISION;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "handwritingScore" DOUBLE PRECISION;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "similarityScore" DOUBLE PRECISION;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "integrityStatus" TEXT DEFAULT 'PENDING';`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "integritySummary" TEXT;`,
      `ALTER TABLE "submissions" ADD COLUMN IF NOT EXISTS "needsReview" BOOLEAN NOT NULL DEFAULT false;`,
      `ALTER TABLE "placement_drives" ADD COLUMN IF NOT EXISTS "opportunityType" TEXT NOT NULL DEFAULT 'PLACEMENT';`,
      `ALTER TABLE "placement_drives" ADD COLUMN IF NOT EXISTS "duration" TEXT;`,
      `CREATE TABLE IF NOT EXISTS "exam_cell_configs" (
        "id" TEXT NOT NULL,
        "academicYear" TEXT NOT NULL,
        "controllerName" TEXT NOT NULL,
        "controllerDesignation" TEXT NOT NULL DEFAULT 'Controller of Examinations',
        "controllerSignatureUrl" TEXT,
        "institutionSealUrl" TEXT,
        "institutionName" TEXT NOT NULL DEFAULT 'Vignan Institute of Technology and Science',
        "institutionCode" TEXT NOT NULL DEFAULT 'VGNT',
        "autonomousNotice" TEXT NOT NULL DEFAULT '(An Autonomous Institution - Accredited by NAAC with ''A+'' Grade, Approved by AICTE, Affiliated to JNTUH)',
        "examCenter" TEXT NOT NULL DEFAULT 'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "updatedBy" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "exam_cell_configs_pkey" PRIMARY KEY ("id")
      );`,
      `ALTER TABLE "hall_tickets" ADD COLUMN IF NOT EXISTS "ticketNumber" TEXT;`,
      `ALTER TABLE "hall_tickets" ADD COLUMN IF NOT EXISTS "examCenter" TEXT NOT NULL DEFAULT 'Vignan Institute of Technology and Science (Autonomous), Deshmukhi, Hyderabad';`,
      `ALTER TABLE "hall_tickets" ADD COLUMN IF NOT EXISTS "qrCodeData" TEXT;`,
      `ALTER TABLE "hall_tickets" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'PUBLISHED';`,
      `ALTER TABLE "hall_tickets" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;`,
      `ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "mentorId" TEXT;`,
      `CREATE TABLE IF NOT EXISTS "accreditation_frameworks" (
        "id" TEXT NOT NULL,
        "code" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "version" INTEGER NOT NULL DEFAULT 1,
        "year" INTEGER NOT NULL,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "accreditation_frameworks_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "accreditation_frameworks_code_key" ON "accreditation_frameworks"("code");`,
      `CREATE TABLE IF NOT EXISTS "accreditation_criteria" (
        "id" TEXT NOT NULL,
        "frameworkId" TEXT NOT NULL,
        "parentId" TEXT,
        "code" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "weightage" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        "orderIndex" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "accreditation_criteria_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "accreditation_evidences" (
        "id" TEXT NOT NULL,
        "criteriaId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "documentUrl" TEXT NOT NULL,
        "academicYear" TEXT NOT NULL,
        "departmentId" TEXT,
        "metricValue" DOUBLE PRECISION,
        "status" TEXT NOT NULL DEFAULT 'VERIFIED',
        "verifiedById" TEXT,
        "uploadedById" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "accreditation_evidences_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "faculty_publications" (
        "id" TEXT NOT NULL,
        "facultyId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "journalOrConfName" TEXT NOT NULL,
        "publicationType" TEXT NOT NULL DEFAULT 'JOURNAL',
        "doiOrUrl" TEXT,
        "indexedIn" TEXT NOT NULL DEFAULT 'SCOPUS',
        "publicationDate" TIMESTAMP(3),
        "citationCount" INTEGER NOT NULL DEFAULT 0,
        "documentUrl" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "faculty_publications_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "mentor_alerts" (
        "id" TEXT NOT NULL,
        "studentId" TEXT NOT NULL,
        "mentorId" TEXT NOT NULL,
        "alertType" TEXT NOT NULL,
        "message" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'OPEN',
        "resolvedNotes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "resolvedAt" TIMESTAMP(3),
        CONSTRAINT "mentor_alerts_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "rag_document_chunks" (
        "id" TEXT NOT NULL,
        "sourceId" TEXT NOT NULL,
        "sourceType" TEXT NOT NULL,
        "sourceTitle" TEXT NOT NULL,
        "sectionId" TEXT,
        "courseOfferingId" TEXT,
        "chunkIndex" INTEGER NOT NULL DEFAULT 0,
        "content" TEXT NOT NULL,
        "embeddingJson" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "rag_document_chunks_pkey" PRIMARY KEY ("id")
      );`,
    ];

    for (const sql of ddlStatements) {
      try {
        await this.$executeRawUnsafe(sql);
      } catch (e: any) {
        // Ignore non-fatal notices (e.g. if enum value already exists)
        if (!e?.message?.includes('already exists')) {
          console.warn('Schema bootstrap notice:', e?.message || e);
        }
      }
    }

    // Ensure default per-year fee structures exist
    try {
      const existingCount = await (this as any).feeStructure.count();
      if (existingCount === 0) {
        const defaultStructures = [
          {
            name: '1st Year B.Tech Academic Fee (Sem 1-2)',
            yearLevel: 1,
            academicYear: '2026-2027',
            category: 'TUITION',
            quota: 'ALL',
            totalAmount: 95000,
          },
          {
            name: '2nd Year B.Tech Academic Fee (Sem 3-4)',
            yearLevel: 2,
            academicYear: '2026-2027',
            category: 'TUITION',
            quota: 'ALL',
            totalAmount: 85000,
          },
          {
            name: '3rd Year B.Tech Academic Fee (Sem 5-6)',
            yearLevel: 3,
            academicYear: '2026-2027',
            category: 'TUITION',
            quota: 'ALL',
            totalAmount: 85000,
          },
          {
            name: '4th Year B.Tech Academic Fee (Sem 7-8)',
            yearLevel: 4,
            academicYear: '2026-2027',
            category: 'TUITION',
            quota: 'ALL',
            totalAmount: 80000,
          },
          {
            name: 'College Transit & Bus Fee (Annual)',
            yearLevel: 0,
            academicYear: '2026-2027',
            category: 'TRANSPORT',
            quota: 'ALL',
            totalAmount: 18000,
          },
        ];

        for (const st of defaultStructures) {
          await (this as any).feeStructure.create({
            data: {
              ...st,
              installments: {
                create: [
                  { installmentNumber: 1, dueDate: new Date('2026-08-30'), amount: Math.round(st.totalAmount / 2), lateFinePerDay: 50 },
                  { installmentNumber: 2, dueDate: new Date('2027-01-30'), amount: st.totalAmount - Math.round(st.totalAmount / 2), lateFinePerDay: 50 },
                ],
              },
            },
          });
        }
      }
    } catch (e: any) {
      console.warn('Fee structures initial seed note:', e?.message || e);
    }
  }
}
