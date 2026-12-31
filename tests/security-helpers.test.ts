// tests/security-helpers.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  parseCapturedPayment,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "@/lib/payments";
import { hasImageExtension, isOwnedPath } from "@/lib/storagePaths";
import { isAllowedResultUrl } from "@/lib/safeFetch";
import { safeNextPath } from "@/lib/safeRedirect";

const hmac = (secret: string, data: string) =>
  crypto.createHmac("sha256", secret).update(data).digest("hex");

// --- Razorpay signatures ----------------------------------------------------

test("webhook signature: accepts the genuine HMAC of the raw body", () => {
  const body = '{"event":"payment.captured"}';
  assert.equal(verifyWebhookSignature(body, hmac("s3cret", body), "s3cret"), true);
});

test("webhook signature: rejects tampering, wrong secret, missing parts", () => {
  const body = '{"event":"payment.captured"}';
  const sig = hmac("s3cret", body);
  assert.equal(verifyWebhookSignature(body + " ", sig, "s3cret"), false);
  assert.equal(verifyWebhookSignature(body, sig, "other"), false);
  assert.equal(verifyWebhookSignature(body, null, "s3cret"), false);
  assert.equal(verifyWebhookSignature(body, sig, undefined), false);
  assert.equal(verifyWebhookSignature(body, "short", "s3cret"), false);
  assert.equal(verifyWebhookSignature(body, "", ""), false);
});

test("checkout signature: order_id|payment_id with the key secret", () => {
  const sig = hmac("keysecret", "order_1|pay_1");
  assert.equal(verifyCheckoutSignature("order_1", "pay_1", sig, "keysecret"), true);
  assert.equal(verifyCheckoutSignature("order_1", "pay_2", sig, "keysecret"), false);
  assert.equal(verifyCheckoutSignature("order_1", "pay_1", sig, undefined), false);
  assert.equal(verifyCheckoutSignature("order_1", "pay_1", undefined, "keysecret"), false);
});

// --- Webhook payload --------------------------------------------------------

const captured = (over: Record<string, unknown> = {}) => ({
  event: "payment.captured",
  payload: {
    payment: {
      entity: { id: "pay_1", order_id: "order_1", amount: 299, currency: "USD", ...over },
    },
  },
});

test("only payment.captured is parsed", () => {
  assert.deepEqual(parseCapturedPayment(captured()), {
    paymentId: "pay_1",
    orderId: "order_1",
    amountMinor: 299,
    currency: "USD",
  });
  assert.equal(parseCapturedPayment({ ...captured(), event: "order.paid" }), null);
  assert.equal(parseCapturedPayment({ ...captured(), event: "payment.failed" }), null);
});

test("malformed payloads never parse", () => {
  assert.equal(parseCapturedPayment(null), null);
  assert.equal(parseCapturedPayment("x"), null);
  assert.equal(parseCapturedPayment({ event: "payment.captured" }), null);
  assert.equal(parseCapturedPayment(captured({ amount: "299" })), null);
  assert.equal(parseCapturedPayment(captured({ amount: 2.5 })), null);
  assert.equal(parseCapturedPayment(captured({ order_id: undefined })), null);
});

// --- Storage paths ----------------------------------------------------------

const UID = "11111111-2222-3333-4444-555555555555";

test("owned paths: own folder + a plain file name only", () => {
  assert.equal(isOwnedPath(`${UID}/abc.jpg`, UID), true);
  assert.equal(isOwnedPath(`${UID}/a-b_c.PNG`, UID), true);
});

test("owned paths: rejects other users, traversal and odd input", () => {
  assert.equal(isOwnedPath(`other/abc.jpg`, UID), false);
  assert.equal(isOwnedPath(`${UID}/../other/abc.jpg`, UID), false);
  assert.equal(isOwnedPath(`${UID}/sub/abc.jpg`, UID), false);
  assert.equal(isOwnedPath(`${UID}/..`, UID), false);
  assert.equal(isOwnedPath(`${UID}/a..b.jpg`, UID), false);
  assert.equal(isOwnedPath(`${UID}/a b.jpg`, UID), false);
  assert.equal(isOwnedPath(`${UID}/`, UID), false);
  assert.equal(isOwnedPath(`${UID}\\x.jpg`, UID), false);
  assert.equal(isOwnedPath(undefined, UID), false);
  assert.equal(isOwnedPath(42, UID), false);
  assert.equal(isOwnedPath(`${UID}/${"a".repeat(400)}.jpg`, UID), false);
});

test("image extensions", () => {
  assert.equal(hasImageExtension("x.jpg"), true);
  assert.equal(hasImageExtension("x.JPEG"), true);
  assert.equal(hasImageExtension("x.webp"), true);
  assert.equal(hasImageExtension("x.svg"), false);
  assert.equal(hasImageExtension("x.jpg.exe"), false);
});

// --- Result download allow-list (SSRF) --------------------------------------

test("result URLs: only https Replicate hosts", () => {
  assert.equal(isAllowedResultUrl("https://replicate.delivery/pbxt/abc/out.png"), true);
  assert.equal(isAllowedResultUrl("https://pbxt.replicate.delivery/x.png"), true);
  assert.equal(isAllowedResultUrl("http://replicate.delivery/x.png"), false);
  assert.equal(isAllowedResultUrl("https://evil.example/x.png"), false);
  assert.equal(isAllowedResultUrl("https://replicate.delivery.evil.example/x.png"), false);
  assert.equal(isAllowedResultUrl("https://notreplicate.delivery/x.png"), false);
  assert.equal(isAllowedResultUrl("https://replicate.delivery@evil.example/x.png"), false);
  assert.equal(isAllowedResultUrl("https://user:pw@replicate.delivery/x.png"), false);
  assert.equal(isAllowedResultUrl("https://replicate.delivery:8443/x.png"), false);
  assert.equal(isAllowedResultUrl("http://169.254.169.254/latest/meta-data"), false);
  assert.equal(isAllowedResultUrl("file:///etc/passwd"), false);
  assert.equal(isAllowedResultUrl("not a url"), false);
});

// --- OAuth redirect (open redirect) -----------------------------------------

test("safeNextPath keeps same-site paths", () => {
  assert.equal(safeNextPath("/dashboard"), "/dashboard");
  assert.equal(safeNextPath("/dashboard/gallery?x=1"), "/dashboard/gallery?x=1");
  assert.equal(safeNextPath("/reset-password"), "/reset-password");
});

test("safeNextPath refuses anything that can leave the site", () => {
  for (const evil of [
    "@evil.example",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "/%2F%2Fevil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "dashboard",
    "",
  ]) {
    assert.equal(safeNextPath(evil), "/dashboard", JSON.stringify(evil));
  }
  assert.equal(safeNextPath(null), "/dashboard");
  assert.equal(safeNextPath(undefined, "/x"), "/x");
});
