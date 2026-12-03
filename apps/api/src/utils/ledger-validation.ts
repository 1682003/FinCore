import { Prisma } from "../generated/prisma/client";

type LedgerEntryInput = {
    direction: "DEBIT" | "CREDIT";
    amount: Prisma.Decimal | string | number;
    currency: string;
};

export function assertBalancedLedgerEntries(
    entries: LedgerEntryInput[]
): void {
    if (entries.length < 2) {
        throw new Error("LEDGER_REQUIRES_AT_LEAST_TWO_ENTRIES");
    }

    const totals = new Map<string, { debit: Prisma.Decimal; credit: Prisma.Decimal }>();

    for (const entry of entries) {
        const amount = new Prisma.Decimal(entry.amount);

        if (!amount.isFinite() || amount.lte(0)) {
            throw new Error("LEDGER_AMOUNT_MUST_BE_POSITIVE");
        }

        if (!["DEBIT", "CREDIT"].includes(entry.direction)) {
            throw new Error("LEDGER_INVALID_DIRECTION");
        }

        const currency = entry.currency.toUpperCase();

        if (!totals.has(currency)) {
            totals.set(currency, {
                debit: new Prisma.Decimal(0),
                credit: new Prisma.Decimal(0)
            });
        }

        const total = totals.get(currency)!;

        if (entry.direction === "DEBIT") {
            total.debit = total.debit.plus(amount);
        } else {
            total.credit = total.credit.plus(amount);
        }
    }

    for (const total of totals.values()) {
        if (!total.debit.equals(total.credit)) {
            throw new Error("LEDGER_DEBIT_CREDIT_MISMATCH");
        }
    }
}

