import { Router } from "express";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/", async (_req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const wallets = await prisma.wallet.findMany({
            where: { userId: auth.sub },
            select: {
                id: true,
                currency: true,
                balance: true,
                status: true,
                createdAt: true
            }
        });

        return res.json({ wallets });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve wallets" });
    }
});

router.get("/:id", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const wallet = await prisma.wallet.findFirst({
            where: {
                id: req.params.id,
                userId: auth.sub
            }
        });

        if (!wallet) {
            return res.status(404).json({ error: "Wallet not found" });
        }

        return res.json({ wallet });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve wallet" });
    }
});

export default router;
