import { Router } from "express";
import { prisma } from "../../config/database.js";
import { Prisma } from "../../generated/prisma/client";
import { authenticate } from "../../middleware/auth.js";
import { z } from "zod";
import { randomUUID } from "crypto";
import { assertBalancedLedgerEntries } from "../../utils/ledger-validation.js";

const router = Router();

router.use(authenticate);

const transferSchema = z.object({
    receiverWalletId: z.string().min(1),
    amount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/),
    description: z.string().max(200).optional()
});

router.post("/", async (req, res) => {
    const auth = res.locals.auth as { sub: string };
    const idempotencyKey = req.header("Idempotency-Key");

    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 100) {
        return res.status(400).json({
            error: "A valid Idempotency-Key header is required"
        });
    }

    const parsed = transferSchema.safeParse(req.body);

    if (!parsed.success) {
        return res.status(400).json({
            error: "Invalid transfer information",
            details: parsed.error.issues
        });
    }

    const data = parsed.data;
    const amount = new Prisma.Decimal(data.amount);

    if (!amount.isFinite() || amount.lte(0)) {
        return res.status(400).json({ error: "Amount must be greater than zero" });
    }

    try {
        const existing = await prisma.transfer.findUnique({
            where: { idempotencyKey },
            include: { sender: true, receiver: true }
        });

        if (existing) {
            if (existing.sender.userId !== auth.sub) {
                return res.status(409).json({ error: "Idempotency key already used" });
            }

            const sameRequest =
                existing.receiverWalletId === data.receiverWalletId &&
                existing.amount.equals(amount) &&
                (existing.description || "") === (data.description || "");

            if (!sameRequest) {
                return res.status(409).json({
                    error: "Idempotency key was already used with different transfer details"
                });
            }

            return res.json({
                message: "Existing transfer returned",
                transfer: existing
            });
        }

        const sender = await prisma.wallet.findFirst({
            where: { userId: auth.sub, status: "ACTIVE" },
            orderBy: { createdAt: "asc" }
        });

        if (!sender) {
            return res.status(404).json({ error: "Active sender wallet not found" });
        }

        if (sender.id === data.receiverWalletId) {
            return res.status(400).json({ error: "Cannot transfer to the same wallet" });
        }

        const result = await prisma.$transaction(async (tx) => {
            const walletIds = [sender.id, data.receiverWalletId].sort();

            const locked = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id"
                FROM "Wallet"
                WHERE "id" IN (${Prisma.join(walletIds)})
                ORDER BY "id"
                FOR UPDATE
            `;

            if (locked.length !== 2) {
                throw new Error("RECEIVER_NOT_FOUND");
            }

            const [freshSender, receiver] = await Promise.all([
                tx.wallet.findUnique({ where: { id: sender.id } }),
                tx.wallet.findUnique({ where: { id: data.receiverWalletId } })
            ]);

            if (!freshSender || !receiver) {
                throw new Error("WALLET_NOT_FOUND");
            }

            if (freshSender.userId !== auth.sub || freshSender.status !== "ACTIVE") {
                throw new Error("SENDER_UNAVAILABLE");
            }

            if (receiver.status !== "ACTIVE") {
                throw new Error("RECEIVER_UNAVAILABLE");
            }

            if (freshSender.currency !== receiver.currency) {
                throw new Error("CURRENCY_MISMATCH");
            }

            if (freshSender.balance.lt(amount)) {
                throw new Error("INSUFFICIENT_BALANCE");
            }

            const senderAccount = await tx.ledgerAccount.upsert({
                where: { code: `WALLET:${freshSender.id}` },
                update: {},
                create: {
                    code: `WALLET:${freshSender.id}`,
                    name: `Customer wallet ${freshSender.id}`,
                    type: "LIABILITY",
                    currency: freshSender.currency
                }
            });

            const receiverAccount = await tx.ledgerAccount.upsert({
                where: { code: `WALLET:${receiver.id}` },
                update: {},
                create: {
                    code: `WALLET:${receiver.id}`,
                    name: `Customer wallet ${receiver.id}`,
                    type: "LIABILITY",
                    currency: receiver.currency
                }
            });

            const transfer = await tx.transfer.create({
                data: {
                    senderWalletId: freshSender.id,
                    receiverWalletId: receiver.id,
                    amount,
                    currency: freshSender.currency,
                    status: "COMPLETED",
                    idempotencyKey,
                    description: data.description
                }
            });

            assertBalancedLedgerEntries([
                {
                    direction: "DEBIT",
                    amount,
                    currency: freshSender.currency
                },
                {
                    direction: "CREDIT",
                    amount,
                    currency: receiver.currency
                }
            ]);
            const ledgerTransaction = await tx.ledgerTransaction.create({
                data: {
                    reference: `FC-${randomUUID()}`,
                    description: data.description || "Internal wallet transfer",
                    idempotencyKey,
                    entries: {
                        create: [
                            {
                                accountId: senderAccount.id,
                                direction: "DEBIT",
                                amount,
                                currency: freshSender.currency
                            },
                            {
                                accountId: receiverAccount.id,
                                direction: "CREDIT",
                                amount,
                                currency: receiver.currency
                            }
                        ]
                    }
                },
                include: { entries: true }
            });

            await tx.wallet.update({
                where: { id: freshSender.id },
                data: { balance: { decrement: amount } }
            });

            await tx.wallet.update({
                where: { id: receiver.id },
                data: { balance: { increment: amount } }
            });

            await tx.auditLog.create({
                data: {
                    userId: auth.sub,
                    action: "WALLET_TRANSFER_COMPLETED",
                    resource: "Transfer",
                    resourceId: transfer.id,
                    metadata: {
                        amount: amount.toString(),
                        currency: freshSender.currency,
                        ledgerTransactionId: ledgerTransaction.id
                    }
                }
            });

            return { transfer, ledgerTransaction };
        }, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 10000,
            timeout: 20000
        });

        return res.status(201).json({
            message: "Transfer completed",
            ...result
        });

    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const existing = await prisma.transfer.findUnique({
                where: { idempotencyKey }
            });

            if (existing && existing.senderWalletId === (
                await prisma.wallet.findFirst({
                    where: { userId: auth.sub },
                    select: { id: true }
                })
            )?.id) {
                return res.json({
                    message: "Existing transfer returned",
                    transfer: existing
                });
            }

            return res.status(409).json({ error: "Idempotency key conflict" });
        }

        const message = error instanceof Error ? error.message : "";

        const knownErrors: Record<string, { status: number; error: string }> = {
            RECEIVER_NOT_FOUND: { status: 404, error: "Receiver wallet not found" },
            WALLET_NOT_FOUND: { status: 404, error: "Wallet not found" },
            SENDER_UNAVAILABLE: { status: 403, error: "Sender wallet unavailable" },
            RECEIVER_UNAVAILABLE: { status: 400, error: "Receiver wallet unavailable" },
            CURRENCY_MISMATCH: { status: 400, error: "Wallet currencies do not match" },
            INSUFFICIENT_BALANCE: { status: 400, error: "Insufficient wallet balance" }
        };

        if (knownErrors[message]) {
            return res.status(knownErrors[message].status).json({
                error: knownErrors[message].error
            });
        }

        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
            return res.status(409).json({
                error: "Concurrent transfer conflict. Retry using the same Idempotency-Key."
            });
        }

        console.error("Transfer error:", error);
        return res.status(500).json({ error: "Transfer could not be completed" });
    }
});

router.get("/", async (_req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const transfers = await prisma.transfer.findMany({
            where: {
                OR: [
                    { sender: { userId: auth.sub } },
                    { receiver: { userId: auth.sub } }
                ]
            },
            include: {
                sender: { select: { id: true, userId: true, currency: true } },
                receiver: { select: { id: true, userId: true, currency: true } }
            },
            orderBy: { createdAt: "desc" },
            take: 100
        });

        return res.json({ transfers });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve transfers" });
    }
});

export default router;





