-- AlterTable: đếm số ngày đã tick trong tuần cho cam kết "mỗi tuần", để tự chuyển hoàn thành
-- khi đạt đủ mục tiêu thay vì chỉ bấm tay 1 lần.
ALTER TABLE "JourneyCommitmentCheck" ADD COLUMN "count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "JourneyCommitmentCheck" ADD COLUMN "lastCheckedDate" TEXT;
