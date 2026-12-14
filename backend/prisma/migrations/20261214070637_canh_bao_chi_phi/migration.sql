-- CreateTable
CREATE TABLE "budget_alerts" (
    "month" DATE NOT NULL,
    "claimed_at" TIMESTAMP(3) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "spent_usd_micros" BIGINT NOT NULL,
    "budget_usd_micros" BIGINT NOT NULL,

    CONSTRAINT "budget_alerts_pkey" PRIMARY KEY ("month")
);
