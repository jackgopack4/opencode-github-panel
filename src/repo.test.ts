import { describe, expect, test } from "bun:test"
import { apiPath, apiUrl, ghRepo, graphqlUrl, hostOf, normalizeHost, ownerName, parseRepo, repoFromGh, repoString, resolveRepo, webUrl, withHost } from "./repo"
import { parseTab, tabId } from "./tabs"

describe("repository names", () => {
  test("parseRepo", () => {
    expect(parseRepo("a/b")).toEqual({ host: "github.com", owner: "a", name: "b" })
    expect(parseRepo("github.sc-corp.net/snap/tool")).toEqual({ host: "github.sc-corp.net", owner: "snap", name: "tool" })
    expect(parseRepo("GitHub.SC-Corp.net/snap/tool")?.host).toBe("github.sc-corp.net")
    expect(parseRepo("ghe.local:8443/a/b")?.host).toBe("ghe.local:8443")
    expect(parseRepo("a")).toBeUndefined()
    expect(parseRepo("a/b/c/d")).toBeUndefined()
    expect(parseRepo("../b")).toBeUndefined()
    expect(parseRepo("a/..")).toBeUndefined()
    expect(parseRepo("host/../b")).toBeUndefined()
    expect(parseRepo("a b/c")).toBeUndefined()
  })

  test("github.com is written without its host", () => {
    expect(repoString("github.com", "a", "b")).toBe("a/b")
    expect(repoString("ssh.github.com", "a", "b")).toBe("a/b")
    expect(repoString("github.sc-corp.net", "a", "b")).toBe("github.sc-corp.net/a/b")
    expect(hostOf("a/b")).toBe("github.com")
    expect(hostOf("ghe.local/a/b")).toBe("ghe.local")
    expect(normalizeHost("www.GitHub.com")).toBe("github.com")
    expect(normalizeHost("ssh.github.com:443")).toBe("github.com")
  })

  test("gh and the API always name the host", () => {
    // A bare owner/name would go to whatever GH_HOST says, so gh never gets one.
    expect(ghRepo("a/b")).toBe("github.com/a/b")
    expect(ghRepo("ghe.local/a/b")).toBe("ghe.local/a/b")
    expect(ownerName("ghe.local/a/b")).toBe("a/b")
    expect(apiPath("ghe.local/a/b", "pulls/1")).toBe("repos/a/b/pulls/1")
    expect(() => apiPath("../x", "y")).toThrow("not a GitHub repository")
    expect(apiUrl("github.com")).toBe("https://api.github.com")
    expect(apiUrl("ghe.local")).toBe("https://ghe.local/api/v3")
    expect(graphqlUrl("github.com")).toBe("https://api.github.com/graphql")
    expect(graphqlUrl("ghe.local")).toBe("https://ghe.local/api/graphql")
    expect(webUrl("a/b")).toBe("https://github.com/a/b")
    expect(webUrl("ghe.local/a/b")).toBe("https://ghe.local/a/b")
  })

  test("a bare name means the session's server", () => {
    expect(withHost("a/b", "ghe.local")).toBe("ghe.local/a/b")
    expect(withHost("a/b", "github.com")).toBe("a/b")
    expect(withHost("other.dev/a/b", "ghe.local")).toBe("other.dev/a/b")
    expect(resolveRepo("a/b", "ghe.local/x/y")).toBe("ghe.local/a/b")
    expect(resolveRepo("a/b", null)).toBe("a/b")
    // How to name a github.com repository from a session on another server.
    expect(resolveRepo("github.com/a/b", "ghe.local/x/y")).toBe("a/b")
    expect(resolveRepo("ghe.local/a/b", "github.com-session/x")).toBe("ghe.local/a/b")
  })

  test("repoFromGh keeps what gh was given", () => {
    expect(repoFromGh("o/r")).toBe("o/r")
    expect(repoFromGh("github.com/o/r")).toBe("github.com/o/r")
    expect(repoFromGh("https://ghe.local/o/r.git")).toBe("ghe.local/o/r")
    expect(repoFromGh("$REPO")).toBeUndefined()
    expect(repoFromGh(undefined)).toBeUndefined()
  })
})

describe("tab ids", () => {
  test("round trip for both kinds of repository", () => {
    const targets = [
      { kind: "item", ref: { repo: "a/b", number: 3 } },
      { kind: "item", ref: { repo: "github.sc-corp.net/snap/tool", number: 3 } },
      { kind: "run", repo: "github.sc-corp.net/snap/tool", id: 9 },
      { kind: "commit", repo: "a/b", sha: "abcdef1" },
    ] as const
    targets.forEach((target) => expect(parseTab(tabId(target))).toEqual(target))
    expect(tabId({ kind: "item", ref: { repo: "a/b", number: 3 } })).toBe("ref~a~b~3")
    expect(parseTab("ref~a~b~x")).toBeUndefined()
    expect(parseTab("ref~a~3")).toBeUndefined()
  })
})
