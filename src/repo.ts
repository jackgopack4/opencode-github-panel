/**
 * A repository is named `owner/name` on github.com and `host/owner/name` anywhere else (GitHub Enterprise), the same
 * `[HOST/]OWNER/REPO` form gh takes. Keeping the host inside the string means every ref, cache key and tab id carries it.
 */
export const DEFAULT_HOST = "github.com"

export interface RepoName {
  readonly host: string
  readonly owner: string
  readonly name: string
}

const PART = /^[\w.-]+$/
const HOST = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/

const part = (value: string | undefined): value is string => !!value && PART.test(value) && value !== "." && value !== ".."

/** `www.` and `ssh.` are the same site as the host without them (ssh.github.com:443 is github.com). */
export function normalizeHost(host: string) {
  const lower = host.trim().toLowerCase().replace(/^(?:www|ssh)\./, "")
  return lower.replace(/:(?:22|443|80)$/, "")
}

export function parseRepo(repo: string): RepoName | undefined {
  const parts = repo.trim().split("/")
  if (parts.length === 2 && part(parts[0]) && part(parts[1])) return { host: DEFAULT_HOST, owner: parts[0], name: parts[1] }
  const [host, owner, name] = parts
  if (parts.length === 3 && host && HOST.test(host.toLowerCase()) && part(owner) && part(name)) return { host: host.toLowerCase(), owner, name }
  return undefined
}

/** The repository as an `owner/name` string; the host is left out for github.com. */
export function repoString(host: string, owner: string, name: string) {
  const known = normalizeHost(host)
  return known === DEFAULT_HOST ? `${owner}/${name}` : `${known}/${owner}/${name}`
}

/** A bare `owner/name` written in text means the repository on `host`; a name that already has a host is left alone. */
export function withHost(repo: string, host: string) {
  const parts = repo.split("/")
  return parts.length === 2 && parts[0] && parts[1] ? repoString(host, parts[0], parts[1]) : repo
}

/**
 * A repository as a person or the agent typed it. A bare `owner/name` means the repository on the session's server, so
 * `github.com/owner/name` is how to name one on github.com from a session on another server.
 */
export function resolveRepo(typed: string, session: string | null | undefined) {
  const parsed = requireRepo(typed)
  const bare = typed.trim().split("/").length === 2
  return repoString(bare && session ? hostOf(session) : parsed.host, parsed.owner, parsed.name)
}

/** Throws for a name that is not a repository, since it ends up in URLs and command lines. */
export function requireRepo(repo: string): RepoName {
  const parsed = parseRepo(repo)
  if (!parsed) throw new Error(`"${repo}" is not a GitHub repository name.`)
  return parsed
}

export const hostOf = (repo: string) => requireRepo(repo).host

/** `owner/name` without the host, as GitHub's own search qualifiers and GraphQL arguments take it. */
export function ownerName(repo: string) {
  const { owner, name } = requireRepo(repo)
  return `${owner}/${name}`
}

/** `HOST/owner/name` always, for gh's --repo: with a bare `owner/name` gh uses GH_HOST, which may be another server. */
export function ghRepo(repo: string) {
  const { host, owner, name } = requireRepo(repo)
  return `${host}/${owner}/${name}`
}

/** A REST path under a repository; the name comes from links and the window, so it must not climb out of `repos/`. */
export function apiPath(repo: string, path: string) {
  const { owner, name } = requireRepo(repo)
  return `repos/${owner}/${name}/${path}`
}

export function apiUrl(host: string) {
  return host === DEFAULT_HOST ? "https://api.github.com" : `https://${host}/api/v3`
}

export function graphqlUrl(host: string) {
  return host === DEFAULT_HOST ? "https://api.github.com/graphql" : `https://${host}/api/graphql`
}

export function webUrl(repo: string) {
  const { host, owner, name } = requireRepo(repo)
  return `https://${host}/${owner}/${name}`
}

/**
 * Reads `[https://][HOST/]OWNER/REPO[.git]`, such as the value of gh's --repo or GH_REPO, as written: a name with a host
 * keeps it (even github.com), and one without stays `owner/name` for the caller to place on its own server.
 */
export function repoFromGh(value: string | undefined): string | undefined {
  const parts = value?.trim().replace(/^https?:\/\//, "").replace(/\.git$/, "").split("/").filter(Boolean) ?? []
  if (parts.length === 2 && part(parts[0]) && part(parts[1])) return `${parts[0]}/${parts[1]}`
  const [host, owner, name] = parts
  if (parts.length === 3 && host && HOST.test(host.toLowerCase()) && part(owner) && part(name)) return `${normalizeHost(host)}/${owner}/${name}`
  return undefined
}
