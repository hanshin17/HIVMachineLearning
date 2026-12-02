-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "alias_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone_number" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'public',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ScreeningLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT,
    "answers_json" TEXT NOT NULL,
    "total_score" INTEGER NOT NULL,
    "risk_level" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScreeningLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VctSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "booking_date" DATETIME NOT NULL,
    "time_slot" TEXT NOT NULL,
    "quota" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "VctBooking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "booking_code" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "slot_id" TEXT NOT NULL,
    "booking_date" DATETIME NOT NULL,
    "time_slot" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VctBooking_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "VctBooking_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "VctSlot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LabResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "booking_id" TEXT NOT NULL,
    "verified_by" TEXT NOT NULL,
    "result_status" TEXT NOT NULL,
    "clinical_notes" TEXT NOT NULL,
    "next_retest_date" DATETIME,
    "tested_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "LabResult_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "VctBooking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LabResult_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PatientProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "counselor_id" TEXT NOT NULL,
    "medical_code" TEXT NOT NULL,
    "therapy_start_date" DATETIME NOT NULL,
    "next_refill_date" DATETIME NOT NULL,
    "adherence_status" TEXT NOT NULL DEFAULT 'compliant',
    "discreet_reminder_text" TEXT NOT NULL DEFAULT 'Waktunya suplemen harian Anda',
    CONSTRAINT "PatientProfile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PatientProfile_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ArvSchedule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patient_id" TEXT NOT NULL,
    "regimen_name" TEXT NOT NULL,
    "daily_dose_time" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ArvSchedule_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "PatientProfile" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ArvDailyLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "schedule_id" TEXT NOT NULL,
    "log_date" TEXT NOT NULL,
    "taken_at" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    CONSTRAINT "ArvDailyLog_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "ArvSchedule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SideEffectLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patient_id" TEXT NOT NULL,
    "mood_score" INTEGER NOT NULL,
    "symptoms" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "logged_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SideEffectLog_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "PatientProfile" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConsultationMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patient_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "message_text" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "sent_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConsultationMessage_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "PatientProfile" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ConsultationMessage_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "VctSlot_booking_date_time_slot_key" ON "VctSlot"("booking_date", "time_slot");

-- CreateIndex
CREATE UNIQUE INDEX "VctBooking_booking_code_key" ON "VctBooking"("booking_code");

-- CreateIndex
CREATE INDEX "VctBooking_slot_id_status_idx" ON "VctBooking"("slot_id", "status");

-- CreateIndex
CREATE INDEX "VctBooking_user_id_booking_date_idx" ON "VctBooking"("user_id", "booking_date");

-- CreateIndex
CREATE UNIQUE INDEX "LabResult_booking_id_key" ON "LabResult"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "PatientProfile_user_id_key" ON "PatientProfile"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "PatientProfile_medical_code_key" ON "PatientProfile"("medical_code");

-- CreateIndex
CREATE INDEX "PatientProfile_counselor_id_idx" ON "PatientProfile"("counselor_id");

-- CreateIndex
CREATE INDEX "ArvSchedule_patient_id_is_active_idx" ON "ArvSchedule"("patient_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "ArvDailyLog_schedule_id_log_date_key" ON "ArvDailyLog"("schedule_id", "log_date");

-- CreateIndex
CREATE INDEX "SideEffectLog_patient_id_logged_date_idx" ON "SideEffectLog"("patient_id", "logged_date");

-- CreateIndex
CREATE INDEX "ConsultationMessage_patient_id_sent_at_idx" ON "ConsultationMessage"("patient_id", "sent_at");

