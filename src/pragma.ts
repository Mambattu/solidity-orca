// Picks a solc version from a `pragma solidity ...;` range. Supports the range forms that appear in
// real contracts: exact, =, ^, ~, >, >=, <, <=, space-separated AND, and `||`. Hyphen ranges and
// pre-release tags are not supported and resolve to null.

export type Version = readonly [number, number, number]

export const parseVersion = (text: string): Version | null => {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(text.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null
}

export const compareVersions = (a: Version, b: Version): number =>
  a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

export const formatVersion = (v: Version): string => v.join('.')

type Comparator = (v: Version) => boolean

function comparator(token: string): Comparator | null {
  const m = /^(\^|~|>=|<=|>|<|=)?\s*(\d+\.\d+(?:\.\d+)?)$/.exec(token)
  if (!m) return null
  const base = parseVersion(m[2])
  if (!base) return null
  const [major, minor] = base
  switch (m[1]) {
    case '^': {
      // Solidity follows semver caret: for 0.x the minor is the breaking component.
      const upper: Version = major === 0 ? [0, minor + 1, 0] : [major + 1, 0, 0]
      return (v) => compareVersions(v, base) >= 0 && compareVersions(v, upper) < 0
    }
    case '~': {
      const upper: Version = [major, minor + 1, 0]
      return (v) => compareVersions(v, base) >= 0 && compareVersions(v, upper) < 0
    }
    case '>=': return (v) => compareVersions(v, base) >= 0
    case '<=': return (v) => compareVersions(v, base) <= 0
    case '>': return (v) => compareVersions(v, base) > 0
    case '<': return (v) => compareVersions(v, base) < 0
    default: return (v) => compareVersions(v, base) === 0
  }
}

/** Returns a predicate for the range, or null when any part of it is unsupported. */
export function parseRange(range: string): ((v: Version) => boolean) | null {
  const alternatives: Comparator[][] = []
  for (const alt of range.split('||')) {
    // "^ 0.8.0" and ">= 0.8.0" put a space after the operator: glue it back on.
    const tokens = alt.trim().replace(/(\^|~|>=|<=|>|<|=)\s+/g, '$1').split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return null
    const parts = tokens.map(comparator)
    if (parts.some((p) => p === null)) return null
    alternatives.push(parts as Comparator[])
  }
  return (v) => alternatives.some((all) => all.every((test) => test(v)))
}

/** The first `pragma solidity <range>;` in a source file, or null. */
export function findPragma(source: string): string | null {
  const noComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const m = /\bpragma\s+solidity\s+([^;]+);/.exec(noComments)
  return m ? m[1].trim() : null
}

/** The highest of `available` that satisfies the pragma, or null. */
export function resolveSolcVersion(source: string, available: readonly string[]): string | null {
  const range = findPragma(source)
  const matches = range ? parseRange(range) : null
  if (!matches) return null
  const versions = available.map(parseVersion).filter((v): v is Version => v !== null)
  const best = versions.filter(matches).sort(compareVersions).at(-1)
  return best ? formatVersion(best) : null
}
