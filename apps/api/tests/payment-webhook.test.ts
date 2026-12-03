import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { verifyWebhookSignature } from "../src/modules/payments/webhook-security.js";

describe("Payment webhook signature verification", () => {
    const secret = "test-webhook-secret";
    const body = Buffer.from('{"eventId":"evt_123","eventType":"payment.success"}');

    const signature = createHmac("sha256", secret)
        .update(body)
        .digest("hex");

    it("accepts a valid signature", () => {
        expect(verifyWebhookSignature(body, signature, secret)).toBe(true);
    });

    it("rejects an invalid signature", () => {
        expect(verifyWebhookSignature(body, "a".repeat(64), secret)).toBe(false);
    });

    it("rejects a modified payload", () => {
        const modified = Buffer.from('{"eventId":"evt_456"}');
        expect(verifyWebhookSignature(modified, signature, secret)).toBe(false);
    });

    it("rejects an incorrect secret", () => {
        expect(verifyWebhookSignature(body, signature, "wrong-secret")).toBe(false);
    });

    it("rejects malformed signatures", () => {
        expect(verifyWebhookSignature(body, "invalid", secret)).toBe(false);
    });
});
