import { Router } from "express";
import { prisma } from "../../config/database.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { reconcileWallets } from "./reconciliation.service.js";

const router = Router();

router.use(authenticate);
router.use(authorize(
    "OPERATIONS_ANALYST",
    "FINANCE_ADMIN",
    "PLATFORM_ADMIN"
));

router.get("/wallets", async (req, res) => {
    try {
        const wallets = await prisma.wallet.findMany({
            select: {
                id: true,
                balance: true,
                currency: true
            },
            orderBy: { createdAt: "asc" }
        });

        const walletCodes = wallets.map(wallet => `WALLET:${wallet.id}`);

        const accounts = await prisma.ledgerAccount.findMany({
            where: {
                code: { in: walletCodes },
                type: "LIABILITY"
            },
            select: {
                code: true,
                currency: true,
                entries: {
                    select: {
                        direction: true,
                        amount: true,
                        currency: true
                    }
                }
            }
        });

        const report = reconcileWallets(wallets, accounts);

        return res.status(200).json({
            success: true,
            reconciliation: report
        });
    } catch (error) {
        req.log?.error?.({ err: error }, "Wallet reconciliation failed");

        return res.status(500).json({
            success: false,
            error: "Unable to generate reconciliation report"
        });
    }
});

export default router;

