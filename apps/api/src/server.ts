import dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { prisma } from "./config/database.js";

import customerRoutes from "./modules/customers/customer.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import walletRoutes from "./modules/wallets/wallet.routes.js";
import beneficiaryRoutes from "./modules/beneficiaries/beneficiary.routes.js";
import transferRoutes from "./modules/transfers/transfer.routes.js";
import ledgerRoutes from "./modules/ledger/ledger.routes.js";
import disputeRoutes from "./modules/disputes/dispute.routes.js";
import reconciliationRoutes from "./modules/reconciliation/reconciliation.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";

const app = express();

app.use(helmet());

app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000"
}));

app.use(express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    }
}));
app.use(pinoHttp());

app.get("/health", (_req, res) => {
    res.status(200).json({
        status: "healthy",
        service: "FinCore API"
    });
});

app.get("/health/ready", async (_req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        res.status(200).json({
            status: "ready",
            database: "connected"
        });
    } catch {
        res.status(503).json({
            status: "unavailable",
            database: "disconnected"
        });
    }
});

app.get("/api/v1", (_req, res) => {
    res.json({
        name: "FinCore Financial Platform",
        version: "1.0.0",
        modules: ["auth", "customers", "wallets", "beneficiaries", "transfers", "ledger", "disputes", "reconciliation", "payments"]
    });
});

const PORT = Number(process.env.PORT || 4000);

app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/wallets", walletRoutes);
app.use("/api/v1/beneficiaries", beneficiaryRoutes);
app.use("/api/v1/transfers", transferRoutes);
app.use("/api/v1/ledger", ledgerRoutes);
app.use("/api/v1/disputes", disputeRoutes);
app.use("/api/v1/reconciliation", reconciliationRoutes);
app.use("/api/v1/payments/webhooks", paymentRoutes);

app.listen(PORT, () => {
    console.log(`FinCore API running on port ${PORT}`);
});




