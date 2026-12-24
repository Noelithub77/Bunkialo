import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readlinkSync } from "node:fs";
import type { PortalRoute } from "./fake-portal";

/** The noel.hotspot plugin. It finds a channel this laptop may use and shares its internet. */
const HELPER = "/usr/local/bin/omarchy-hotspot-helper";
const STATE = "/var/lib/omarchy-hotspot";
const ACCESS_POINT = "ap0";
const LAPTOP = "10.42.0.1";

const sudo = (...args: string[]) => spawnSync("sudo", ["-n", ...args], { encoding: "utf8" });

/** Internet that comes from a phone over USB. The phone is about to get its own from here. */
const phoneLinks = (): string[] =>
  spawnSync("nmcli", ["-t", "-f", "DEVICE,TYPE,STATE", "device"], { encoding: "utf8" }).stdout.split("\n")
    .map((row) => row.split(":"))
    .filter(([name, type, state]) => type === "ethernet" && state === "connected" && readlinkSync(`/sys/class/net/${name}`).includes("/usb"))
    .flatMap(([name]) => name ?? []);

/** Turns the laptop into the Wi-Fi of a hostel. `stop` puts its own connections back. */
export const startHotspot = (): { ssid: string; passphrase: string; route: PortalRoute; stop: () => void } => {
  if (!existsSync(HELPER)) throw new Error("The stand-in needs the noel.hotspot plugin on this laptop");
  if (sudo("true").status !== 0) throw new Error("The stand-in changes the laptop's firewall, so run `sudo -v` first");
  const links = phoneLinks();
  const wasOn = sudo(HELPER, "status").stdout.startsWith("on");
  const stop = () => {
    if (!wasOn) sudo(HELPER, "stop");
    links.forEach((link) => sudo("nmcli", "device", "connect", link));
  };
  links.forEach((link) => sudo("nmcli", "device", "disconnect", link));
  const started = wasOn ? null : sudo(HELPER, "start");
  if (started && started.status !== 0) {
    stop();
    throw new Error(`The hotspot did not start. ${started.stderr.trim()}`);
  }
  const read = (name: string) => readFileSync(`${STATE}/${name}`, "utf8").trim();
  return {
    ssid: read("ssid"),
    passphrase: read("password"),
    route: {
      listen: LAPTOP,
      laptop: LAPTOP,
      packets: `PREROUTING -i ${ACCESS_POINT}`,
      forwarded: `FORWARD -i ${ACCESS_POINT}`,
      iptables: (rule) => sudo("iptables", "-w", ...rule.split(" ")).status === 0,
    },
    stop,
  };
};
