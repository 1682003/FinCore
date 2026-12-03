import { describe, expect, it } from "vitest";
import {
    canReviewDisputes,
    canTransitionDispute,
    isValidDisputeStatus
} from "../src/utils/dispute-rules";

describe("FinCore dispute management rules", () => {
    it("allows authorized support and admin roles", () => {
        expect(canReviewDisputes("SUPPORT_AGENT")).toBe(true);
        expect(canReviewDisputes("FINANCE_ADMIN")).toBe(true);
        expect(canReviewDisputes("PLATFORM_ADMIN")).toBe(true);
    });

    it("does not allow customers to review disputes", () => {
        expect(canReviewDisputes("CUSTOMER")).toBe(false);
    });

    it("accepts valid dispute statuses", () => {
        expect(isValidDisputeStatus("OPEN")).toBe(true);
        expect(isValidDisputeStatus("UNDER_REVIEW")).toBe(true);
        expect(isValidDisputeStatus("RESOLVED")).toBe(true);
        expect(isValidDisputeStatus("REJECTED")).toBe(true);
    });

    it("rejects invalid dispute statuses", () => {
        expect(isValidDisputeStatus("PENDING")).toBe(false);
        expect(isValidDisputeStatus("COMPLETED")).toBe(false);
        expect(isValidDisputeStatus(null)).toBe(false);
    });

    it("allows OPEN disputes to enter review", () => {
        expect(canTransitionDispute("OPEN", "UNDER_REVIEW")).toBe(true);
    });

    it("allows review to end in resolution or rejection", () => {
        expect(canTransitionDispute("UNDER_REVIEW", "RESOLVED")).toBe(true);
        expect(canTransitionDispute("UNDER_REVIEW", "REJECTED")).toBe(true);
    });

    it("prevents reopening resolved disputes", () => {
        expect(canTransitionDispute("RESOLVED", "OPEN")).toBe(false);
        expect(canTransitionDispute("RESOLVED", "UNDER_REVIEW")).toBe(false);
    });

    it("prevents reopening rejected disputes", () => {
        expect(canTransitionDispute("REJECTED", "OPEN")).toBe(false);
        expect(canTransitionDispute("REJECTED", "UNDER_REVIEW")).toBe(false);
    });

    it("prevents invalid direct transitions", () => {
        expect(canTransitionDispute("OPEN", "OPEN")).toBe(false);
        expect(canTransitionDispute("RESOLVED", "REJECTED")).toBe(false);
    });
});
