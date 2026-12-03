import { Resolver } from "node:dns/promises";

const resolver = new Resolver({ timeout: 900, tries: 1 });

function missingDnsRecord(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException)?.code;
  return code === "ENOTFOUND" || code === "ENODATA";
}

export async function canReceiveSellerEmail(email: string): Promise<boolean> {
  const cleaned = email.trim().toLowerCase();
  const domain = cleaned.slice(cleaned.lastIndexOf("@") + 1);
  try {
    const records = await resolver.resolveMx(domain);
    if (records.length) return records.some(record => Boolean(record.exchange) && record.exchange !== ".");
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOTFOUND") return false;
    if (!missingDnsRecord(error)) return true;
  }

  // SMTP permits an implicit MX for domains with an address record.
  const addresses = await Promise.allSettled([resolver.resolve4(domain), resolver.resolve6(domain)]);
  return addresses.some(result => result.status === "fulfilled" ? result.value.length > 0 : !missingDnsRecord(result.reason));
}
