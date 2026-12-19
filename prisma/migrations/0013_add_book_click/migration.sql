CREATE TABLE "BookClick" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BookClick_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookClick_bookId_day_key" ON "BookClick"("bookId", "day");

CREATE INDEX "BookClick_bookId_day_idx" ON "BookClick"("bookId", "day");

ALTER TABLE "BookClick" ADD CONSTRAINT "BookClick_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
