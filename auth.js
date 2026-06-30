const crypto = require("crypto");

const base64url = (buf) =>
  Buffer.from(buf)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

function hashPassword(password, salt) {
  return crypto.createHmac("sha256", salt).update(password).digest("hex");
}

function signToken(payload, secret, ttlMs) {
  const iat = Date.now();
  const exp = iat + ttlMs;
  const body = { ...payload, iat, exp };

  const header = { alg: "HS256", typ: "JWT" };
  const headerB64 = base64url(Buffer.from(JSON.stringify(header), "utf8"));
  const payloadB64 = base64url(Buffer.from(JSON.stringify(body), "utf8"));
  const data = `${headerB64}.${payloadB64}`;

  const sig = crypto.createHmac("sha256", secret).update(data).digest();
  const sigB64 = base64url(sig);
  return `${data}.${sigB64}`;
}

function verifyToken(token, secret) {
  if (!token) return null;
  const parts = String(token).split(".");
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const expected = base64url(
    crypto.createHmac("sha256", secret).update(data).digest(),
  );
  if (expected !== sigB64) return null;

  const payloadJson = Buffer.from(
    payloadB64.replace(/-/g, "+").replace(/_/g, "/"),
    "base64",
  ).toString("utf8");

  const payload = JSON.parse(payloadJson);
  if (!payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

module.exports = {
  signToken,
  verifyToken,
  hashPassword,
};
