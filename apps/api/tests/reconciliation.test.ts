import { describe, expect, it } from "vitest";
import { reconcileWallets } from "../src/modules/reconciliation/reconciliation.service.js";

describe("Wallet reconciliation", () => {
    it("identifies matching wallet and ledger balances", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "100.00", currency: "INR" }],
            [{
                code: "WALLET:w1",
                currency: "INR",
                entries: [
                    { direction: "CREDIT", amount: "150.00", currency: "INR" },
                    { direction: "DEBIT", amount: "50.00", currency: "INR" }
                ]
            }]
        );

        expect(report.summary.matched).toBe(1);
        expect(report.results[0].status).toBe("MATCHED");
        expect(report.results[0].ledgerBalance).toBe("100.00");
    });

    it("detects balance differences", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "100.00", currency: "INR" }],
            [{
                code: "WALLET:w1",
                currency: "INR",
                entries: [
                    { direction: "CREDIT", amount: "120.00", currency: "INR" }
                ]
            }]
        );

        expect(report.summary.mismatched).toBe(1);
        expect(report.results[0].difference).toBe("-20.00");
    });

    it("detects missing ledger accounts", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "100.00", currency: "INR" }],
            []
        );

        expect(report.summary.missingLedgerAccounts).toBe(1);
        expect(report.results[0].status).toBe("MISSING_LEDGER_ACCOUNT");
    });

    it("detects account currency mismatch", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "100.00", currency: "INR" }],
            [{
                code: "WALLET:w1",
                currency: "USD",
                entries: []
            }]
        );

        expect(report.summary.currencyMismatches).toBe(1);
    });

    it("uses exact decimal arithmetic", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "0.30", currency: "INR" }],
            [{
                code: "WALLET:w1",
                currency: "INR",
                entries: [
                    { direction: "CREDIT", amount: "0.10", currency: "INR" },
                    { direction: "CREDIT", amount: "0.20", currency: "INR" }
                ]
            }]
        );

        expect(report.results[0].status).toBe("MATCHED");
    });

    it("handles wallets without ledger entries", () => {
        const report = reconcileWallets(
            [{ id: "w1", balance: "0.00", currency: "INR" }],
            [{
                code: "WALLET:w1",
                currency: "INR",
                entries: []
            }]
        );

        expect(report.results[0].status).toBe("MATCHED");
    });
});
