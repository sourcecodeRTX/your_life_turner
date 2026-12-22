import { pbkdf2Sync, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import qr from "qrcode";
const { OWNER_EMAIL: email, OWNER_PASSWORD: password } = process.env;
if (
  !email ||
  !/^\S+@\S+\.\S+$/.test(email) ||
  !password ||
  password.length < 14
)
  throw Error("Set OWNER_EMAIL and OWNER_PASSWORD (at least 14 characters).");
const salt = randomBytes(20).toString("hex"),
  hash = pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex");
const secret = Array.from(
  randomBytes(32),
  (n) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[n % 32],
).join("");
const url =
  "otpauth://totp/YLT:" +
  encodeURIComponent(email) +
  "?secret=" +
  secret +
  "&issuer=YLT";
mkdirSync("work", { recursive: true });
const file = "work/" + randomBytes(16).toString("hex") + ".sql";
writeFileSync(
  file,
  `INSERT OR REPLACE INTO owner(id,email,salt,password,totp) VALUES(1,'${email.toLowerCase().replaceAll("'", "''")}','${salt}','${hash}','${secret}'); DELETE FROM sessions; DELETE FROM mcp_tokens; DELETE FROM mcp_codes;`,
  { mode: 0o600 },
);
try {
  execFileSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
      ),
      "d1",
      "execute",
      "ylt",
      process.argv.includes("--remote") ? "--remote" : "--local",
      ...(process.env.YLT_TEST_DB
        ? ["--persist-to", process.env.YLT_TEST_DB]
        : []),
      "--file",
      file,
      "--yes",
    ],
    { stdio: "inherit" },
  );
} finally {
  unlinkSync(file);
}
console.log(
  await qr.toString(url, { type: "terminal", small: true }),
  "\nScan with your authenticator. Keep this key private:",
  secret,
);
