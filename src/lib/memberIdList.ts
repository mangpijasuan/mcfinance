/** Member IDs pasted as a list: one per line, or separated by commas, semicolons or spaces. Upper case, no repeats, in the order given. */
export function parseMemberIds(text: string): string[] {
  const seen = new Set<string>()
  for (const part of text.split(/[\s,;]+/)) {
    const id = part.trim().toUpperCase()
    if (id) seen.add(id)
  }
  return Array.from(seen)
}
