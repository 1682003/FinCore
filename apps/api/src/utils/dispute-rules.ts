export const DISPUTE_STATUSES = [
    "OPEN",
    "UNDER_REVIEW",
    "RESOLVED",
    "REJECTED"
] as const;

export type DisputeStatus = typeof DISPUTE_STATUSES[number];

export const REVIEWER_ROLES = [
    "SUPPORT_AGENT",
    "OPERATIONS_ANALYST",
    "FINANCE_ADMIN",
    "PLATFORM_ADMIN"
] as const;

export function canReviewDisputes(role: string): boolean {
    return (REVIEWER_ROLES as readonly string[]).includes(role);
}

export function isValidDisputeStatus(value: unknown): value is DisputeStatus {
    return typeof value === "string" &&
        (DISPUTE_STATUSES as readonly string[]).includes(value);
}

export function canTransitionDispute(
    current: DisputeStatus,
    next: DisputeStatus
): boolean {
    const transitions: Record<DisputeStatus, DisputeStatus[]> = {
        OPEN: ["UNDER_REVIEW", "RESOLVED", "REJECTED"],
        UNDER_REVIEW: ["RESOLVED", "REJECTED"],
        RESOLVED: [],
        REJECTED: []
    };

    return transitions[current].includes(next);
}
