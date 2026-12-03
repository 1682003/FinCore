import { Prisma } from "../../generated/prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "../../config/database.js";
import { assertBalancedLedgerEntries } from "../../utils/ledger-validation.js";

type PaymentData = {
    walletId: string;
    amount: string;
    currency: string;
};

function parsePayment(payload: Prisma.JsonValue): PaymentData {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("INVALID_PAYMENT_PAYLOAD");
    }

    const data = (payload as Record<string, Prisma.JsonValue>).data;

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("INVALID_PAYMENT_DATA");
    }

    const value = data as Record<string, Prisma.JsonValue>;

    if (
        typeof value.walletId !== "string" ||
        typeof value.amount !== "string" ||
        !/^\d{1,16}(\.\d{1,2})?$/.test(value.amount) ||
        typeof value.currency !== "string" ||
        !/^[A-Z]{3}$/.test(value.currency)
    ) {
        throw new Error("INVALID_PAYMENT_FIELDS");
    }

    const amount = new Prisma.Decimal(value.amount);

    if (!amount.isFinite() || amount.lte(0)) {
        throw new Error("INVALID_PAYMENT_AMOUNT");
    }

    return {
        walletId: value.walletId,
        amount: value.amount,
        currency: value.currency
    };
}

export async function processPaymentEvent(
    provider: string,
    eventId: string
): Promise<{ status: string; duplicate: boolean }> {
    try {
        return await prisma.$transaction(async (tx) => {
            const events = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id"
                FROM "PaymentWebhookEvent"
                WHERE "provider" = ${provider}
                  AND "eventId" = ${eventId}
                FOR UPDATE
            `;

            if (events.length === 0) {
                throw new Error("PAYMENT_EVENT_NOT_FOUND");
            }

            const event = await tx.paymentWebhookEvent.findUnique({
                where: { provider_eventId: { provider, eventId } }
            });

            if (!event) throw new Error("PAYMENT_EVENT_NOT_FOUND");

            if (event.processingStatus === "PROCESSED") {
                return { status: "PROCESSED", duplicate: true };
            }

            if (event.eventType !== "payment.succeeded") {
                await tx.paymentWebhookEvent.update({
                    where: { id: event.id },
                    data: {
                        processingStatus: "IGNORED",
                        processedAt: new Date(),
                        processingError: null
                    }
                });

                return { status: "IGNORED", duplicate: false };
            }

            const payment = parsePayment(event.payload);

            const locked = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id"
                FROM "Wallet"
                WHERE "id" = ${payment.walletId}
                FOR UPDATE
            `;

            if (locked.length !== 1) {
                throw new Error("PAYMENT_WALLET_NOT_FOUND");
            }

            const wallet = await tx.wallet.findUnique({
                where: { id: payment.walletId }
            });

            if (!wallet || wallet.status !== "ACTIVE") {
                throw new Error("PAYMENT_WALLET_UNAVAILABLE");
            }

            if (wallet.currency !== payment.currency) {
                throw new Error("PAYMENT_CURRENCY_MISMATCH");
            }

            const amount = new Prisma.Decimal(payment.amount);
            const idempotencyKey = `PAYMENT:${provider}:${eventId}`;

            const clearingAccount = await tx.ledgerAccount.upsert({
                where: { code: `PAYMENT_CLEARING:${provider}:${payment.currency}` },
                update: {},
                create: {
                    code: `PAYMENT_CLEARING:${provider}:${payment.currency}`,
                    name: `${provider} payment clearing`,
                    type: "ASSET",
                    currency: payment.currency
                }
            });

            const walletAccount = await tx.ledgerAccount.upsert({
                where: { code: `WALLET:${wallet.id}` },
                update: {},
                create: {
                    code: `WALLET:${wallet.id}`,
                    name: `Customer wallet ${wallet.id}`,
                    type: "LIABILITY",
                    currency: wallet.currency
                }
            });

            assertBalancedLedgerEntries([
                { direction: "DEBIT", amount, currency: payment.currency },
                { direction: "CREDIT", amount, currency: payment.currency }
            ]);

            await tx.ledgerTransaction.create({
                data: {
                    reference: `FC-PAY-${randomUUID()}`,
                    description: `Payment received from ${provider}`,
                    idempotencyKey,
                    entries: {
                        create: [
                            {
                                accountId: clearingAccount.id,
                                direction: "DEBIT",
                                amount,
                                currency: payment.currency
                            },
                            {
                                accountId: walletAccount.id,
                                direction: "CREDIT",
                                amount,
                                currency: payment.currency
                            }
                        ]
                    }
                }
            });

            await tx.wallet.update({
                where: { id: wallet.id },
                data: { balance: { increment: amount } }
            });

            await tx.paymentWebhookEvent.update({
                where: { id: event.id },
                data: {
                    processingStatus: "PROCESSED",
                    processingError: null,
                    processedAt: new Date()
                }
            });

            return { status: "PROCESSED", duplicate: false };
        }, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 10000,
            timeout: 20000
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "PROCESSING_FAILED";

        await prisma.paymentWebhookEvent.updateMany({
            where: {
                provider,
                eventId,
                processingStatus: { not: "PROCESSED" }
            },
            data: {
                processingStatus: "FAILED",
                processingError: message.slice(0, 500)
            }
        });

        throw error;
    }
}

