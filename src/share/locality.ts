/**
 * True when other devices can't reach this address, so secret links would only
 * open here (FR-026c, research R7). `.local` mDNS names are reachable on the LAN.
 */
export function isLocalOnly(loc: Pick<Location, "protocol" | "hostname">): boolean {
  if (loc.protocol === "file:") return true;
  const host = loc.hostname.toLowerCase();
  return (
    host === "" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost")
  );
}
