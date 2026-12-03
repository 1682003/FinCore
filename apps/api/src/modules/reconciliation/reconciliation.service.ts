import { Prisma } from "../../generated/prisma/client";

type WalletInput = {
    id: string;
    balance: Prisma.Decimal | string | number;
    currency: string;
};

type LedgerAccountInput = {
    code: string;
    currency: string;
    entries: {
        direction: "DEBIT" | "CREDIT";
        amount: Prisma.Decimal | string | number;
        currency: string;
    }[];
};

export type ReconciliationResult = {
    walletId: string;
    currency: string;
    walletBalance: string;
    ledgerBalance: string | null;
    difference: string | null;
    status: "MATCHED" | "MISMATCH" | "MISSING_LEDGER_ACCOUNT" | "CURRENCY_MISMATCH";
};

export function reconcileWallets(
    wallets: WalletInput[],
    accounts: LedgerAccountInput[]
) {
    const accountMap = new Map(accounts.map(account => [account.code, account]));

    const results: ReconciliationResult[] = wallets.map(wallet => {
        const account = accountMap.get(`WALLET:${wallet.id}`);
        const walletBalance = new Prisma.Decimal(wallet.balance);

        if (!account) {
            return {
                walletId: wallet.id,
                currency: wallet.currency,
                walletBalance: walletBalance.toFixed(2),
                ledgerBalance: null,
                difference: null,
                status: "MISSING_LEDGER_ACCOUNT"
            };
        }

        if (account.currency.toUpperCase() !== wallet.currency.toUpperCase()) {
            return {
                walletId: wallet.id,
                currency: wallet.currency,
                walletBalance: walletBalance.toFixed(2),
                ledgerBalance: null,
                difference: null,
                status: "CURRENCY_MISMATCH"
            };
        }

        let ledgerBalance = new Prisma.Decimal(0);

        for (const entry of account.entries) {
            if (entry.currency.toUpperCase() !== wallet.currency.toUpperCase()) {
                return {
                    walletId: wallet.id,
                    currency: wallet.currency,
                    walletBalance: walletBalance.toFixed(2),
                    ledgerBalance: null,
                    difference: null,
                    status: "CURRENCY_MISMATCH"
                };
            }

            const amount = new Prisma.Decimal(entry.amount);

            if (!amount.isFinite() || amount.lt(0)) {
                throw new Error("INVALID_LEDGER_ENTRY_AMOUNT");
            }

            ledgerBalance = entry.direction === "CREDIT"
                ? ledgerBalance.plus(amount)
                : ledgerBalance.minus(amount);
        }

        const difference = walletBalance.minus(ledgerBalance);

        return {
            walletId: wallet.id,
            currency: wallet.currency,
            walletBalance: walletBalance.toFixed(2),
            ledgerBalance: ledgerBalance.toFixed(2),
            difference: difference.toFixed(2),
            status: difference.equals(0) ? "MATCHED" : "MISMATCH"
        };
    });

    return {
        generatedAt: new Date().toISOString(),
        summary: {
            totalWallets: results.length,
            matched: results.filter(item => item.status === "MATCHED").length,
            mismatched: results.filter(item => item.status === "MISMATCH").length,
            missingLedgerAccounts: results.filter(item => item.status === "MISSING_LEDGER_ACCOUNT").length,
            currencyMismatches: results.filter(item => item.status === "CURRENCY_MISMATCH").length
        },
        results
    };
}

