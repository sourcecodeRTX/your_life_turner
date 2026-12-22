import type { Env } from "./db";
const enc = new TextEncoder();
const hex = (v: ArrayBuffer) =>
  Array.from(new Uint8Array(v), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
async function sign(
  key: Uint8Array<ArrayBuffer>,
  msg: Uint8Array<ArrayBuffer>,
  hash = "SHA-256",
) {
  const k = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", k, msg);
}
export async function totp(secret: string, step: number) {
  const bits = Array.from(secret, (x) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(x).toString(2).padStart(5, "0"),
  ).join("");
  const key = new Uint8Array(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, step);
  const mac = await sign(key, msg, "SHA-1");
  return String(
    (new DataView(mac).getUint32(new Uint8Array(mac)[19] & 15) & 0x7fffffff) %
      1000000,
  ).padStart(6, "0");
}
async function verify(password: string, owner: any, code: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const h = hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: enc.encode(owner.salt),
        hash: "SHA-256",
        iterations: 100000,
      },
      k,
      256,
    ),
  );
  let diff = 0;
  for (let j = 0; j < h.length; j++)
    diff |= h.charCodeAt(j) ^ owner.password.charCodeAt(j);
  if (diff) return 0;
  const step = Math.floor(Date.now() / 30000);
  for (const n of [step, step - 1, step + 1])
    if ((await totp(owner.totp, n)) === code) return n;
  return 0;
}
export const digest = async (secret: string, v: string) =>
  hex(await sign(enc.encode(secret), enc.encode(v)));

export async function authenticateOwner(
  { DB, SESSION_SECRET }: Env,
  address: string,
  { email, password, code }: Record<string, unknown>,
) {
  if (!SESSION_SECRET || SESSION_SECRET.length < 32)
    return Response.json(
      { error: "SESSION_SECRET is missing or shorter than 32 characters." },
      { status: 503 },
    );
  const ip = await digest(SESSION_SECRET, address);
  const attempts = await DB.prepare(
    "SELECT COUNT(*) AS n FROM attempts WHERE ip=? AND created>?",
  )
    .bind(ip, Date.now() - 600000)
    .first<number>("n");
  if (Number(attempts) >= 6)
    return Response.json(
      { error: "Too many attempts. Try again in ten minutes." },
      { status: 429 },
    );
  const user = await DB.prepare("SELECT * FROM owner WHERE id=1").first<any>();
  if (!user)
    return Response.json(
      { error: "Owner account has not been seeded." },
      { status: 503 },
    );

  const n =
    typeof email === "string" &&
    email.toLowerCase() === user.email &&
    typeof password === "string" &&
    typeof code === "string" &&
    /^\d{6}$/.test(code)
      ? await verify(password, user, code)
      : 0;
  if (
    !n ||
    !(
      await DB.prepare(
        "UPDATE owner SET last_code=? WHERE id=1 AND last_code<?",
      )
        .bind(n, n)
        .run()
    ).meta.changes
  ) {
    await DB.prepare("INSERT INTO attempts VALUES(?,?)")
      .bind(ip, Date.now())
      .run();
    return Response.json(
      { error: "Check the login and use a fresh authenticator code." },
      { status: 401 },
    );
  }
}
