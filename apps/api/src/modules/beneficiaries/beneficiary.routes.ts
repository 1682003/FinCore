import { Router } from "express";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.js";
import { z } from "zod";

const router = Router();

router.use(authenticate);

const beneficiarySchema = z.object({
    name: z.string().min(2).max(100),
    accountReference: z.string().min(4).max(100),
    bankName: z.string().max(100).optional(),
    currency: z.string().length(3).default("INR")
});

router.get("/", async (_req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const beneficiaries = await prisma.beneficiary.findMany({
            where: { userId: auth.sub },
            orderBy: { createdAt: "desc" }
        });

        return res.json({ beneficiaries });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve beneficiaries" });
    }
});

router.post("/", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };
        const data = beneficiarySchema.parse(req.body);

        const beneficiary = await prisma.beneficiary.create({
            data: {
                ...data,
                userId: auth.sub
            }
        });

        return res.status(201).json({
            message: "Beneficiary created",
            beneficiary
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                error: "Invalid beneficiary information",
                details: error.issues
            });
        }

        return res.status(500).json({ error: "Unable to create beneficiary" });
    }
});

router.delete("/:id", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const result = await prisma.beneficiary.deleteMany({
            where: {
                id: req.params.id,
                userId: auth.sub
            }
        });

        if (result.count === 0) {
            return res.status(404).json({ error: "Beneficiary not found" });
        }

        return res.json({ message: "Beneficiary deleted" });
    } catch {
        return res.status(500).json({ error: "Unable to delete beneficiary" });
    }
});

export default router;
