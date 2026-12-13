export type MailAddress = { name?: string; address?: string };

/** Outlook uses Reply-To in preference to From; display that address before sending. */
export function replyTargets(message: { from: MailAddress | null; replyTo: MailAddress[]; to: MailAddress[]; cc: MailAddress[] },
  replyAll: boolean, ownAddress?: string): MailAddress[] {
  const primary = message.replyTo.length ? message.replyTo : message.from ? [message.from] : [];
  const candidates = replyAll ? [...primary, ...message.to, ...message.cc] : primary;
  const seen = new Set<string>();
  const own = ownAddress?.toLowerCase();
  return candidates.filter((item, index) => {
    const address = item.address?.trim().toLowerCase();
    if (!address || (replyAll && index >= primary.length && address === own) || seen.has(address)) return false;
    seen.add(address);
    return true;
  });
}

export function addressPreview(address: MailAddress): string {
  return address.name && address.address ? `${address.name} <${address.address}>` : address.address ?? "";
}
