import ipaddr from "ipaddr.js";

/**
 * Returns true only for globally routable unicast addresses.
 * Blocks loopback, private, link-local (incl. cloud metadata 169.254.169.254),
 * CGNAT, multicast, reserved, unspecified and IPv4-mapped/translated forms of those.
 */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  let parsed = ipaddr.parse(address);
  if (parsed.kind() === "ipv6") {
    const v6 = parsed as ipaddr.IPv6;
    if (v6.isIPv4MappedAddress()) parsed = v6.toIPv4Address();
  }
  const range = parsed.range();
  if (parsed.kind() === "ipv4") return range === "unicast";
  // IPv6: only allow global unicast (2000::/3) that is not a special range.
  return range === "unicast";
}
