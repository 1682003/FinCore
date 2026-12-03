import { Router } from "express";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/entries", async (req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };
        const walletId = req.query.walletId?.toString();

        const wallets = await prisma.wallet.findMany({
            where: {
                userId: auth.sub,
                ...(walletId ? { id: walletId } : {})
            },
            select: { id: true }
        });

        const walletCodes = wallets.map(wallet => `WALLET:${wallet.id}`);

        const entries = await prisma.ledgerEntry.findMany({
            where: {
                account: { code: { in: walletCodes } }
            },
            include: {
                transaction: {
                    select: {
                        id: true,
                        reference: true,
                        description: true,
                        createdAt: true
                    }
                },
                account: {
                    select: { code: true, name: true }
                }
            },
            orderBy: { createdAt: "desc" },
            take: 200
        });

        return res.json({ entries });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve ledger entries" });
    }
});

export default router;
