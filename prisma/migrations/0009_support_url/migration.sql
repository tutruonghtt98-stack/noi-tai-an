-- AlterTable: thêm cột link "Hỗ trợ" cấu hình được ở /admin/settings
ALTER TABLE "AppSetting" ADD COLUMN "supportUrl" TEXT;
