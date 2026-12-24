import { execFileSync, spawnSync } from "node:child_process";
import { createSocket } from "node:dgram";
import { resolve4 } from "node:dns/promises";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { connect, createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer as createTlsServer } from "node:tls";

const HOST = "auth.iiitkottayam.ac.in";
const PORTAL = `https://${HOST}:1442`;
const PORTAL_IP = "192.168.90.1";
const ports = { dns: 5300, http: 8300, https: 8443, portal: 1442 };

const jump = (address: string) => `<html><body><script language="JavaScript">window.location="${address}";</script></body></html>`;
const form = `<form action="/" method="post"><input type="hidden" name="4Tredir" value="${PORTAL}/login?0330"><input type="hidden" name="magic" value="0374ab"><input name="username" type="text"><input name="password" type="password"></form>`;
const keepalive = `<a href="${PORTAL}/logout?0700aa"> logout </a><script>var countDownTime=10800 + 1;function countDown(){ location.href="${PORTAL}/keepalive?0700bb"; }</script>`;

const reply = (status: string, body = "") => `HTTP/1.1 ${status}\r\nContent-Type: text/html\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`;

/** A certificate for the portal's name from an authority that only the test app trusts. */
const certificates = () => {
  const folder = mkdtempSync(path.join(tmpdir(), "fake-portal-"));
  const file = (name: string) => path.join(folder, name);
  const openssl = (...args: string[]) => execFileSync("openssl", args, { stdio: "ignore" });
  const key = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-days", "2"];
  try {
    openssl("req", "-x509", ...key, "-subj", "/CN=Fake portal authority", "-keyout", file("ca.key"), "-out", file("ca.pem"));
    openssl("req", "-x509", ...key, "-subj", `/CN=${HOST}`, "-addext", `subjectAltName=DNS:${HOST}`, "-addext", "basicConstraints=critical,CA:FALSE",
      "-CA", file("ca.pem"), "-CAkey", file("ca.key"), "-keyout", file("key.pem"), "-out", file("cert.pem"));
    const read = (name: string) => readFileSync(file(name), "utf8");
    return { authority: read("ca.pem"), cert: read("cert.pem"), key: read("key.pem") };
  } finally {
    rmSync(folder, { recursive: true });
  }
};

const known = new Map<string, Promise<string[]>>([[HOST, Promise.resolve([PORTAL_IP])]]);
const lookUp = (name: string): Promise<string[]> => {
  const addresses = known.get(name) ?? resolve4(name).catch(() => {
    known.delete(name);
    return [];
  });
  known.set(name, addresses);
  return addresses;
};

/** An answer to an IPv4 question, or "no such record" for anything else. */
const dnsAnswer = async (query: Buffer): Promise<Buffer> => {
  const labels: string[] = [];
  let at = 12;
  for (let size = query[at] ?? 0; size > 0; size = query[at] ?? 0) {
    labels.push(query.toString("ascii", at + 1, at + 1 + size));
    at += size + 1;
  }
  const name = labels.join(".").toLowerCase();
  const isIpv4 = query.readUInt16BE(at + 1) === 1;
  const addresses = isIpv4 ? await lookUp(name) : [];
  const head = Buffer.from(query.subarray(0, 12));
  head.writeUInt16BE(0x8180, 2);
  [1, addresses.length, 0, 0].forEach((count, index) => head.writeUInt16BE(count, 4 + index * 2));
  const records = addresses.map((address) => Buffer.from([0xc0, 12, 0, 1, 0, 1, 0, 0, 0, 5, 0, 4, ...address.split(".").map(Number)]));
  return Buffer.concat([head, query.subarray(12, at + 5), ...records]);
};

/** How a device's Wi-Fi traffic gets here. */
export interface PortalRoute {
  /** The laptop's address for its own servers, and the one the device knows it by. */
  listen: string;
  laptop: string;
  /** The device's packets, as iptables names them. */
  packets: string;
  /** Set where the laptop itself passes the device's traffic on. It then blocks that until the sign-in. */
  forwarded?: string;
  /** Runs one iptables command and says whether it worked. */
  iptables: (rule: string) => boolean;
}

/** An emulator with root sends its own packets here. */
export const emulatorRoute: PortalRoute = {
  listen: "127.0.0.1",
  laptop: "10.0.2.2",
  packets: "OUTPUT -o wlan0",
  iptables: (rule) => spawnSync("adb", ["shell", `iptables ${rule}`]).status === 0,
};

/**
 * A stand-in for the campus portal, with the pages the real one sent (see `PortalPagesTest`).
 * Only the device's Wi-Fi is led here. So Android itself finds a sign-in page.
 */
export const startFakePortal = async (route: PortalRoute, login: { username: string; password: string }) => {
  let signedIn = false;
  const nat = (match: string, port: number) => `${route.packets} ${match} -j DNAT --to-destination ${route.laptop}:${port}`;
  const always = [nat("-p udp --dport 53", ports.dns), nat(`-p tcp -d ${PORTAL_IP} --dport ${ports.portal}`, ports.portal)];
  const web = [nat("-p tcp --dport 80", ports.http), nat("-p tcp --dport 443", ports.https)];
  const remove = (rule: string, table: string) => { while (route.iptables(`-t ${table} -D ${rule}`)); };
  const add = (rule: string, table: string) => {
    if (!route.iptables(`-t ${table} -I ${rule}`)) throw new Error(`Could not lead the device here: iptables ${rule}`);
  };
  /** Also those of a run that was cut short. */
  const release = () => {
    [...always, ...web].forEach((rule) => remove(rule, "nat"));
    if (route.forwarded) remove(`${route.forwarded} -j DROP`, "filter");
  };
  const setSession = (on: boolean) => {
    if (on === signedIn) return;
    signedIn = on;
    if (!route.forwarded) return;
    const change = on ? remove : add;
    web.forEach((rule) => change(rule, "nat"));
    change(`${route.forwarded} -j DROP`, "filter");
  };
  const { authority, cert, key } = certificates();
  const quiet = (socket: Socket) => socket.on("error", () => socket.destroy());

  const answer = (request: string): { body: string; afterMs?: number } => {
    const [head = "", body = ""] = request.split("\r\n\r\n");
    const target = head.split(" ")[1] ?? "";
    if (target.startsWith("/logout?")) {
      setSession(false);
      return { body: jump(`${PORTAL}/login?0330`) };
    }
    if (target.startsWith("/keepalive?")) return { body: signedIn ? keepalive : form };
    if (!head.startsWith("POST")) return { body: form };
    const sent = new URLSearchParams(body);
    setSession(sent.get("magic") === "0374ab" && sent.get("username") === login.username && sent.get("password") === login.password);
    return signedIn ? { body: jump(`${PORTAL}/keepalive?0700cc`) } : { body: form, afterMs: 7000 };
  };

  const dns = createSocket("udp4").on("message", (query, from) => {
    void dnsAnswer(query).then((bytes) => dns.send(bytes, from.port, from.address));
  });
  const http = createServer((socket) => quiet(socket).once("data", () => {
    socket.end(signedIn ? reply("204 No Content") : reply("200 OK", jump(`${PORTAL}/fgtauth?037f`)));
  }));
  // Android trusts Wi-Fi only after a real answer from Google.
  const https = createServer((socket) => {
    quiet(socket);
    if (!signedIn) return socket.destroy();
    const google = quiet(connect(443, "www.google.com"));
    socket.pipe(google).pipe(socket);
    socket.on("close", () => google.destroy());
  });
  const portal = createTlsServer({ cert, key }, (socket) => {
    let request = "";
    quiet(socket).on("data", (bytes) => {
      request += bytes.toString();
      const size = Number(/content-length: (\d+)/i.exec(request)?.[1] ?? 0);
      if (!request.includes("\r\n\r\n") || (request.split("\r\n\r\n")[1]?.length ?? 0) < size) return;
      const { body, afterMs = 5 } = answer(request);
      setTimeout(() => socket.end(reply("200 OK", body)), afterMs);
    });
  }).on("tlsClientError", () => undefined);

  await Promise.all([
    // The laptop's own DNS can be slow, and is not what is tested.
    ...["connectivitycheck.gstatic.com", "cp.cloudflare.com", "www.google.com"].map(lookUp),
    new Promise<void>((done) => { dns.bind(ports.dns, route.listen, done); }),
    ...([[http, ports.http], [https, ports.https], [portal, ports.portal]] as const).map(([server, port]) =>
      new Promise<void>((done, fail) => { server.once("error", fail).listen(port, route.listen, done); })),
  ]);

  release();
  [...always, ...web].forEach((rule) => add(rule, "nat"));
  if (route.forwarded) add(`${route.forwarded} -j DROP`, "filter");
  return {
    authority,
    stop: () => {
      release();
      dns.close();
      [http, https, portal].forEach((server) => server.close());
    },
  };
};
