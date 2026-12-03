import { createHmac, timingSafeEqual } from "crypto";

export function verifyWebhookSignature(
    rawBody: Buffer,
    signature: string,
    secret: string
): boolean {
    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
        return false;
    }

    const expected = createHmac("sha256", secret)
        .update(rawBody)
        .digest();

    const received = Buffer.from(signature, "hex");

    return timingSafeEqual(expected, received);
}
