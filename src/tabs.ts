import type { ItemRef } from "./contract"
import { parseRepo } from "./repo"

/** What a side tab of this plugin shows, besides the main Git panel. `~` appears in no GitHub owner or repo name. */
export type TabTarget =
  | { readonly kind: "item"; readonly ref: ItemRef }
  | { readonly kind: "run"; readonly repo: string; readonly id: number }
  | { readonly kind: "commit"; readonly repo: string; readonly sha: string }

const encode = (repo: string) => repo.split("/").join("~")

export function tabId(target: TabTarget) {
  if (target.kind === "item") return `ref~${encode(target.ref.repo)}~${target.ref.number}`
  if (target.kind === "run") return `run~${encode(target.repo)}~${target.id}`
  return `commit~${encode(target.repo)}~${target.sha}`
}

/** A repository is `owner~name`, or `host~owner~name` on an enterprise server, between the kind and the last part. */
export function parseTab(id: string): TabTarget | undefined {
  const match = /^(ref|run|commit)~([^~]+~[^~]+(?:~[^~]+)?)~([^~]+)$/.exec(id)
  if (!match?.[1] || !match[2] || !match[3]) return undefined
  const repo = match[2].split("~").join("/")
  if (!parseRepo(repo)) return undefined
  if (match[1] === "ref" && /^\d+$/.test(match[3])) return { kind: "item", ref: { repo, number: Number(match[3]) } }
  if (match[1] === "run" && /^\d+$/.test(match[3])) return { kind: "run", repo, id: Number(match[3]) }
  if (match[1] === "commit" && /^[0-9a-f]{7,40}$/.test(match[3])) return { kind: "commit", repo, sha: match[3] }
  return undefined
}
