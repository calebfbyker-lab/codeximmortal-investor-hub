/* world/net/gateway.js: the only code in the city that may touch the network. Read-only observations of this repository's public GitHub metadata.
   It is NOT part of the simulation: results are untrusted observations for display and for local agents' proposals, never state, never canon.
   Design: a fixed table of named operations (no caller-supplied URL, method, header, token or body), GET only, no credentials or cookies, redirects refused, a timeout that covers reading the body,
   a byte cap enforced while streaming, a content-type check, schema validation that projects only the fields we need (free text such as commit messages or descriptions is never returned, so it cannot carry instructions),
   one request at a time, a per-minute and a per-hour attempt cap, and an audit event for every attempt (start and finish). If the audit sink throws, the request does not happen.
   Off unless create({enabled:true}). In the page, install(window) enables it only with ?game=on&net=on and exposes window.CodexNet (operations plus log()). In Node: require("./gateway.js").
   Limits you should know: this is an application-level gateway, not a sandbox. Code that can run arbitrary Node or shell can bypass it, so enforce egress at the process or network level for anything sensitive.
   The destinations are fixed, but the connection IP is not pinned; that is why no operation takes a caller-supplied host. Tests: node --test tools/world_game/gateway.test.js */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CodexGateway = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var REPO = "calebfbyker-lab/codeximmortal-investor-hub";
  var API = "https://api.github.com/repos/" + REPO;
  var TIMEOUT_MS = 5000, MINUTE = 60000, HOUR = 3600000;
  function isCount(n) { return Number.isSafeInteger(n) && n >= 0; }
  function bad() { return new Error("INVALID_RESPONSE"); }
  var OPS = {
    repoSnapshot: {
      url: API, maxBytes: 128 * 1024,
      project: function (d, now) {
        if (!d || d.full_name !== REPO || !isCount(d.stargazers_count) || !isCount(d.open_issues_count) ||
            typeof d.pushed_at !== "string" || !isFinite(Date.parse(d.pushed_at))) throw bad();
        return { kind: "external-observation", op: "repoSnapshot", trust: "untrusted", source: API,
          fetchedAt: new Date(now()).toISOString(), repo: d.full_name, stars: d.stargazers_count,
          openIssues: d.open_issues_count, pushedAt: d.pushed_at };
      }
    },
    recentCommits: {
      url: API + "/commits?per_page=60", maxBytes: 1024 * 1024,
      project: function (d, now) {
        if (!Array.isArray(d) || !d.length || d.length > 100) throw bad();
        var commits = d.map(function (c) {
          var at = c && c.commit && c.commit.committer && c.commit.committer.date;
          if (!c || typeof c.sha !== "string" || !/^[0-9a-f]{40}$/.test(c.sha) || typeof at !== "string" || !isFinite(Date.parse(at))) throw bad();
          return { sha: c.sha.slice(0, 7), at: new Date(Date.parse(at)).toISOString() };
        });
        commits.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.sha < b.sha ? -1 : a.sha > b.sha ? 1 : 0; });
        return { kind: "external-observation", op: "recentCommits", trust: "untrusted", source: API + "/commits",
          fetchedAt: new Date(now()).toISOString(), repo: REPO, commits: commits };
      }
    }
  };
  function create(options) {
    options = options || {};
    var transport = options.fetch || globalThis.fetch;
    var now = options.now || Date.now;
    var audit = options.audit || function () {};
    var enabled = options.enabled === true;
    var perMinute = options.perMinute || 10, perHour = options.perHour || 30;
    var busy = false, attempts = [], gw = {};
    function stats() {
      var t = now();
      return { enabled: enabled, busy: busy, lastMinute: attempts.filter(function (x) { return t - x < MINUTE; }).length,
        lastHour: attempts.filter(function (x) { return t - x < HOUR; }).length, perMinute: perMinute, perHour: perHour };
    }
    async function run(name) {
      var op = OPS[name];
      if (!enabled) throw new Error("GATEWAY_DISABLED");
      if (typeof transport !== "function") throw new Error("FETCH_UNAVAILABLE");
      if (busy) throw new Error("GATEWAY_BUSY");
      var started = now();
      attempts = attempts.filter(function (x) { return started - x < HOUR; });
      if (attempts.filter(function (x) { return started - x < MINUTE; }).length >= perMinute) throw new Error("RATE_LIMITED_LOCALLY");
      if (attempts.length >= perHour) throw new Error("RATE_LIMITED_LOCALLY");
      attempts.push(started);
      busy = true;
      var reader = null, status = null, bytes = 0, outcome = "error";
      try {
        audit(Object.freeze({ operation: name, phase: "start", at: started, host: "api.github.com" }));
        var res = await transport(op.url, { method: "GET", headers: { Accept: "application/json" }, credentials: "omit",
          redirect: "error", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
        status = res.status;
        if (res.redirected) throw new Error("REDIRECT_REFUSED");
        if (!res.ok) throw new Error("HTTP_" + status);
        if (!/^application\/json(?:\s*;|$)/i.test(res.headers.get("content-type") || "")) throw new Error("UNEXPECTED_CONTENT_TYPE");
        var declared = res.headers.get("content-length");
        if (declared !== null && Number(declared) > op.maxBytes) throw new Error("BODY_TOO_LARGE");
        if (!res.body) throw new Error("MISSING_BODY");
        reader = res.body.getReader();
        var chunks = [];
        for (;;) {
          var part = await reader.read();
          if (part.done) break;
          bytes += part.value.byteLength;
          if (bytes > op.maxBytes) throw new Error("BODY_TOO_LARGE");
          chunks.push(part.value);
        }
        var buf = new Uint8Array(bytes), off = 0;
        chunks.forEach(function (c) { buf.set(c, off); off += c.byteLength; });
        var data;
        try { data = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { throw bad(); }
        var out = Object.freeze(op.project(data, now));
        outcome = "ok";
        return out;
      } finally {
        busy = false;
        if (reader) { try { await reader.cancel(); } catch (e) { /* already closed */ } }
        audit(Object.freeze({ operation: name, phase: "finish", at: now(), elapsedMs: Math.max(0, now() - started), status: status, bytes: bytes, outcome: outcome }));
      }
    }
    Object.keys(OPS).forEach(function (name) { gw[name] = function () { return run(name); }; });
    gw.stats = stats;
    return Object.freeze(gw);
  }
  function install(root) {
    root = root || globalThis;
    var search = (root.location && root.location.search) || "";
    if (!/[?&]game=on\b/.test(search)) return null;
    var enabled = /[?&]net=on\b/.test(search), log = [];
    var gw = create({ enabled: enabled, audit: function (e) {
      log.push(e); if (log.length > 200) log.shift();
      try { root.console.info("[net]", JSON.stringify(e)); } catch (x) { /* no console */ }
    } });
    var api = Object.freeze(Object.assign({}, gw, { enabled: enabled, log: function () { return log.slice(); } }));
    root.CodexNet = api;
    return api;
  }
  return Object.freeze({ REPO: REPO, OPERATIONS: Object.freeze(Object.keys(OPS)), create: create, install: install });
});
