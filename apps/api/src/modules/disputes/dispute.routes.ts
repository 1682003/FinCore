import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import {
    canReviewDisputes,
    canTransitionDispute,
    isValidDisputeStatus
} from "../../utils/dispute-rules.js";

const router = Router();

router.use(authenticate);

const createDisputeSchema = z.object({
    transferId: z.string().min(1).max(100),
    reason: z.string().trim().min(3).max(100),
    description: z.string().trim().max(2000).optional()
});

const statusSchema = z.object({
    status: z.string()
});

// Create a dispute against the customer's own completed transfer.
router.post("/", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string; role: string };

        if (auth.role !== "CUSTOMER") {
            return res.status(403).json({
                error: "Only customers can raise disputes"
            });
        }

        const parsed = createDisputeSchema.safeParse(req.body);

        if (!parsed.success) {
            return res.status(400).json({
                error: "Invalid dispute details",
                details: parsed.error.issues
            });
        }

        const { transferId, reason, description } = parsed.data;

        const transfer = await prisma.transfer.findUnique({
            where: { id: transferId },
            include: {
                sender: {
                    select: { userId: true }
                }
            }
        });

        // Return 404 for both missing and another customer's transfer.
        if (!transfer || transfer.sender.userId !== auth.sub) {
            return res.status(404).json({
                error: "Transfer not found"
            });
        }

        if (transfer.status !== "COMPLETED") {
            return res.status(400).json({
                error: "Only completed transfers can be disputed"
            });
        }

        const existing = await prisma.dispute.findFirst({
            where: {
                transferId,
                status: { in: ["OPEN", "UNDER_REVIEW"] }
            }
        });

        if (existing) {
            return res.status(409).json({
                error: "An active dispute already exists for this transfer"
            });
        }

        const dispute = await prisma.$transaction(async (tx) => {
            const created = await tx.dispute.create({
                data: {
                    transferId,
                    reason,
                    description: description || null
                },
                include: {
                    transfer: {
                        select: {
                            id: true,
                            amount: true,
                            currency: true,
                            status: true
                        }
                    }
                }
            });

            await tx.auditLog.create({
                data: {
                    userId: auth.sub,
                    action: "DISPUTE_CREATED",
                    resource: "Dispute",
                    resourceId: created.id,
                    metadata: {
                        transferId,
                        reason
                    }
                }
            });

            return created;
        });

        return res.status(201).json({
            message: "Dispute created successfully",
            dispute
        });
    } catch (error) {
        console.error("Create dispute error:", error);

        return res.status(500).json({
            error: "Unable to create dispute"
        });
    }
});

// List disputes. Customers see their own; authorized staff see all.
router.get("/", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string; role: string };
        const status = req.query.status?.toString();

        if (status && !isValidDisputeStatus(status)) {
            return res.status(400).json({
                error: "Invalid dispute status"
            });
        }

        const isStaff = canReviewDisputes(auth.role);

        if (auth.role !== "CUSTOMER" && !isStaff) {
            return res.status(403).json({
                error: "Insufficient permissions"
            });
        }

        const disputes = await prisma.dispute.findMany({
            where: {
                ...(isStaff ? {} : {
                    transfer: {
                        is: {
                            sender: {
                                is: { userId: auth.sub }
                            }
                        }
                    }
                }),
                ...(status ? { status: status as never } : {})
            },
            include: {
                transfer: {
                    select: {
                        id: true,
                        amount: true,
                        currency: true,
                        status: true,
                        createdAt: true
                    }
                }
            },
            orderBy: { createdAt: "desc" },
            take: 100
        });

        return res.json({
            count: disputes.length,
            disputes
        });
    } catch (error) {
        console.error("List disputes error:", error);

        return res.status(500).json({
            error: "Unable to retrieve disputes"
        });
    }
});

// View an individual dispute.
router.get("/:id", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string; role: string };

        const dispute = await prisma.dispute.findUnique({
            where: { id: String(req.params.id) },
            include: {
                transfer: {
                    include: {
                        sender: {
                            select: { userId: true }
                        }
                    }
                }
            }
        });

        if (!dispute) {
            return res.status(404).json({
                error: "Dispute not found"
            });
        }

        const isStaff = canReviewDisputes(auth.role);
        const isOwner = dispute.transfer.sender.userId === auth.sub;

        if (!isStaff && !isOwner) {
            return res.status(403).json({
                error: "You cannot access this dispute"
            });
        }

        return res.json({ dispute });
    } catch (error) {
        console.error("Get dispute error:", error);

        return res.status(500).json({
            error: "Unable to retrieve dispute"
        });
    }
});

// Only authorized staff can change dispute status.
router.patch(
    "/:id/status",
    authorize(
        "SUPPORT_AGENT",
        "OPERATIONS_ANALYST",
        "FINANCE_ADMIN",
        "PLATFORM_ADMIN"
    ),
    async (req, res) => {
        try {
            const auth = res.locals.auth as { sub: string; role: string };
            const parsed = statusSchema.safeParse(req.body);

            if (!parsed.success || !isValidDisputeStatus(parsed.data?.status)) {
                return res.status(400).json({
                    error: "Invalid dispute status"
                });
            }

            const nextStatus = parsed.data.status;

            const existing = await prisma.dispute.findUnique({
                where: { id: String(req.params.id) }
            });

            if (!existing) {
                return res.status(404).json({
                    error: "Dispute not found"
                });
            }

            if (!canTransitionDispute(existing.status, nextStatus)) {
                return res.status(409).json({
                    error: `Cannot change dispute from ${existing.status} to ${nextStatus}`
                });
            }

            const updated = await prisma.$transaction(async (tx) => {
                // Conditional update prevents a stale status transition.
                const result = await tx.dispute.updateMany({
                    where: {
                        id: existing.id,
                        status: existing.status
                    },
                    data: {
                        status: nextStatus
                    }
                });

                if (result.count !== 1) {
                    throw new Error("DISPUTE_STATUS_CHANGED_CONCURRENTLY");
                }

                await tx.auditLog.create({
                    data: {
                        userId: auth.sub,
                        action: "DISPUTE_STATUS_CHANGED",
                        resource: "Dispute",
                        resourceId: existing.id,
                        metadata: {
                            previousStatus: existing.status,
                            newStatus: nextStatus
                        }
                    }
                });

                return tx.dispute.findUnique({
                    where: { id: existing.id },
                    include: {
                        transfer: {
                            select: {
                                id: true,
                                amount: true,
                                currency: true,
                                status: true
                            }
                        }
                    }
                });
            });

            return res.json({
                message: "Dispute status updated",
                dispute: updated
            });
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "DISPUTE_STATUS_CHANGED_CONCURRENTLY"
            ) {
                return res.status(409).json({
                    error: "Dispute was modified by another user. Refresh and retry."
                });
            }

            console.error("Update dispute error:", error);

            return res.status(500).json({
                error: "Unable to update dispute"
            });
        }
    }
);

export default router;

