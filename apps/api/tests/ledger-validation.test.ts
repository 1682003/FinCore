import { describe, expect, it } from "vitest";
import { Prisma } from "../src/generated/prisma/client";
import { assertBalancedLedgerEntries } from "../src/utils/ledger-validation";

describe("FinCore double-entry ledger validation", () => {
    it("accepts balanced debit and credit entries", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: "100.00", currency: "INR" },
            { direction: "CREDIT", amount: "100.00", currency: "INR" }
        ])).not.toThrow();
    });

    it("rejects unbalanced entries", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: "100.00", currency: "INR" },
            { direction: "CREDIT", amount: "90.00", currency: "INR" }
        ])).toThrow("LEDGER_DEBIT_CREDIT_MISMATCH");
    });

    it("rejects a single entry", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: "100", currency: "INR" }
        ])).toThrow("LEDGER_REQUIRES_AT_LEAST_TWO_ENTRIES");
    });

    it("rejects zero amounts", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: "0", currency: "INR" },
            { direction: "CREDIT", amount: "0", currency: "INR" }
        ])).toThrow("LEDGER_AMOUNT_MUST_BE_POSITIVE");
    });

    it("uses exact decimal arithmetic", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: new Prisma.Decimal("0.10").plus("0.20"), currency: "INR" },
            { direction: "CREDIT", amount: "0.30", currency: "INR" }
        ])).not.toThrow();
    });

    it("checks currencies independently", () => {
        expect(() => assertBalancedLedgerEntries([
            { direction: "DEBIT", amount: "100", currency: "INR" },
            { direction: "CREDIT", amount: "100", currency: "USD" }
        ])).toThrow("LEDGER_DEBIT_CREDIT_MISMATCH");
    });
});
