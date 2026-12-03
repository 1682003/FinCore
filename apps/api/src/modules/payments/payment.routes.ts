import { Router, Request } from "express";
import { Prisma } from "../../generated/prisma/client";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { verifyWebhookSignature } from "./webhook-security.js";
import { processPaymentEvent } from "./payment-processing.service.js";

const router = Router();

const eventSchema = z.object({
    eventId: z.string().min(1).max(200),
    eventType: z.string().min(1).max(150)
}).passthrough();

router.post("/:provider", async (req, res) => {
    try {
        const secret = process.env.PAYMENT_WEBHOOK_SECRET;

        if (!secret) {
            return res.status(503).json({ error: "Payment webhook is not configured" });
        }

        const provider = typeof req.params.provider === "string"
            ? req.params.provider.toLowerCase()
            : "";

        if (!/^[a-z0-9_-]{2,40}$/.test(provider)) {
            return res.status(400).json({ error: "Invalid provider" });
        }

        const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
        const signature = req.header("x-fincore-signature");

        if (!rawBody || !signature ||
            !verifyWebhookSignature(rawBody, signature, secret)) {
            return res.status(401).json({ error: "Invalid webhook signature" });
        }

        const parsed = eventSchema.safeParse(req.body);

        if (!parsed.success) {
            return res.status(400).json({
                error: "Invalid webhook event",
                details: parsed.error.flatten()
            });
        }

        try {
            await prisma.paymentWebhookEvent.create({
                data: {
                    provider,
                    eventId: parsed.data.eventId,
                    eventType: parsed.data.eventType,
                    payload: parsed.data as Prisma.InputJsonValue,
                    signatureVerified: true
                }
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2002"
            ) {
                const existing = await prisma.paymentWebhookEvent.findUnique({
                    where: {
                        provider_eventId: {
                            provider,
                            eventId: parsed.data.eventId
                        }
                    }
                });

                if (existing?.processingStatus === "PROCESSED") {
                    return res.status(200).json({
                        success: true,
                        duplicate: true,
                        status: "PROCESSED"
                    });
                }

                if (existing?.processingStatus === "IGNORED") {
                    return res.status(200).json({
                        success: true,
                        duplicate: true,
                        status: "IGNORED"
                    });
                }

                if (existing?.processingStatus === "RECEIVED" ||
                    existing?.processingStatus === "FAILED") {
                    // Existing event can be retried below.
                } else {
                    return res.status(409).json({ error: "Event is already processing" });
                }
            } else {
                throw error;
            }
        }

        const result = await processPaymentEvent(provider, parsed.data.eventId);

        return res.status(200).json({
            success: true,
            accepted: true,
            status: result.status,
            duplicate: result.duplicate
        });
    } catch (error) {
        console.error("Payment webhook error:", error);

        return res.status(500).json({
            error: "Payment event processing failed"
        });
    }
});

export default router;

