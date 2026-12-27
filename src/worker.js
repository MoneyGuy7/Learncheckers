import { DurableObject } from "cloudflare:workers";
import { moves, apply, rank, start, BOTS } from "../public/engine.js";

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const rand = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const sha = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
async function pbkdf(pass, salt) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256));
}
const out = (data, status = 200) => Response.json(data, { status });
const fail = (error, status = 400) => out({ error }, status);

export class Club extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.hits = new Map();
    this.q("CREATE TABLE IF NOT EXISTS u(name TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT, hash TEXT, rating INT, w INT, l INT, d INT, hist TEXT, game TEXT)");
    this.q("CREATE TABLE IF NOT EXISTS r(id INTEGER PRIMARY KEY, a TEXT, b TEXT, data TEXT)");
    this.q("CREATE TABLE IF NOT EXISTS s(t TEXT PRIMARY KEY, name TEXT, exp INT)");
  }
  q(sql, ...p) { return this.ctx.storage.sql.exec(sql, ...p).toArray(); }
  user(name) { return this.q("SELECT * FROM u WHERE name=?", name)[0]; }
  room(name) {
    const x = this.q("SELECT * FROM r WHERE a=? OR b=?", name, name)[0];
    return x && { id: x.id, ...JSON.parse(x.data) };
  }
  send(name, data) {
    for (const ws of this.ctx.getWebSockets()) if (ws.deserializeAttachment()?.name === name) ws.send(JSON.stringify(data));
  }
  show(r, over) {
    r.p.forEach((name, i) => {
      if (!name) return;
      const side = i ? -1 : 1;
      this.send(name, {
        t: "state", board: side > 0 ? r.board : r.board.slice().reverse().map(x => -x || 0),
        turn: r.turn === side, vs: r.bot ? BOTS[r.bot].n : r.p[1 - i], over: over?.[i]
      });
    });
  }
  create(a, b, bot) {
    const r = { p: [a, b], bot, board: start(), turn: 1, quiet: 0, at: Date.now() };
    this.q("INSERT INTO r(a,b,data) VALUES(?,?,?)", a, b, JSON.stringify(r));
    this.show(r);
  }
  finish(r, winner) {
    const users = r.p.map(n => n && this.user(n));
    const elo = users.map(u => u ? u.rating : BOTS[r.bot].elo);
    const over = users.map((u, i) => {
      if (!u) return null;
      const result = winner * (i ? -1 : 1);
      const expected = 1 / (1 + 10 ** ((elo[1 - i] - elo[i]) / 400));
      const rating = Math.max(100, elo[i] + Math.round(32 * ((result + 1) / 2 - expected)));
      this.q("UPDATE u SET rating=?, w=w+?, l=l+?, d=d+?, hist=? WHERE name=?", rating, +(result > 0), +(result < 0), +(result === 0),
        JSON.stringify([...JSON.parse(u.hist), rating].slice(-100)), u.name);
      return { result, rating, delta: rating - elo[i] };
    });
    this.q("DELETE FROM r WHERE id=?", r.id);
    this.show(r, over);
  }
  async webSocketMessage(ws, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || String(raw).length > 500) return;
    const reply = data => ws.send(JSON.stringify(data));
    if (m.t === "auth") {
      const t = await sha(String(m.token));
      const s = this.q("SELECT name FROM s WHERE t=? AND exp>?", t, Date.now())[0];
      if (!s) return reply({ t: "error", error: "Please log in again." });
      ws.serializeAttachment({ name: s.name });
      const r = this.room(s.name);
      return r ? this.show(r) : reply({ t: "lobby" });
    }
    const name = ws.deserializeAttachment()?.name;
    if (!name) return;
    const r = this.room(name);
    if (!r) {
      if (m.t === "bot" && Object.hasOwn(BOTS, m.bot)) return this.create(name, null, m.bot);
      if (m.t === "find" || m.t === "join") {
        const code = String(m.code || "").toUpperCase();
        const other = this.ctx.getWebSockets().find(x => {
          const o = x.deserializeAttachment();
          return o && o.name !== name && (m.t === "find" ? o.wait : code && o.code === code);
        });
        if (other) {
          const host = other.deserializeAttachment().name;
          other.serializeAttachment({ name: host });
          ws.serializeAttachment({ name });
          return this.create(host, name, null);
        }
        if (m.t === "join") return reply({ t: "error", error: "No game is waiting with that code." });
        ws.serializeAttachment({ name, wait: true });
        return reply({ t: "wait" });
      }
      if (m.t === "host") {
        const code = rand().slice(0, 5).toUpperCase();
        ws.serializeAttachment({ name, code });
        return reply({ t: "wait", code });
      }
      return reply({ t: "lobby" });
    }
    const side = r.p[0] === name ? 1 : -1;
    if (m.t === "resign") return this.finish(r, -side);
    if (m.t === "claim") {
      if (r.turn !== side && Date.now() - r.at > 120000) return this.finish(r, side);
      return reply({ t: "error", error: "You can claim after your opponent has been away for 2 minutes." });
    }
    if (m.t !== "move" || r.turn !== side || !Array.isArray(m.path)) return this.show(r);
    const path = side > 0 ? m.path : m.path.map(i => 63 - i);
    const mine = moves(r.board, side).find(x => String(x.path) === String(path));
    if (!mine) return this.show(r);
    let winner = null;
    const play = (move, s) => {
      r.quiet = move.caps.length || Math.abs(r.board[move.path[0]]) === 1 ? 0 : r.quiet + 1;
      r.board = apply(r.board, move);
      r.turn = -s;
      if (!moves(r.board, -s).length) winner = s;
      else if (r.quiet >= 40) winner = 0;
    };
    play(mine, side);
    if (r.bot && winner === null) {
      const { d, r: random } = BOTS[r.bot], list = rank(r.board, -1, d);
      play((Math.random() < random ? list[Math.random() * list.length | 0] : list[0]).m, -1);
    }
    if (winner !== null) return this.finish(r, winner);
    r.at = Date.now();
    this.q("UPDATE r SET data=? WHERE id=?", JSON.stringify(r), r.id);
    this.show(r);
  }
  webSocketClose(ws) { try { ws.close(); } catch {} }
  async fetch(req) {
    if (req.headers.get("upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    const path = new URL(req.url).pathname.slice(5);
    if (path === "leaderboard") return out({ top: this.q("SELECT name,rating,w,l,d FROM u WHERE w+l+d>0 ORDER BY rating DESC, w DESC LIMIT 50") });
    if (path.startsWith("player/")) {
      const u = this.user(decodeURIComponent(path.slice(7)));
      return u ? out({ name: u.name, rating: u.rating, w: u.w, l: u.l, d: u.d, hist: JSON.parse(u.hist) }) : fail("No player with that name.", 404);
    }
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    if (path === "signup" || path === "login") {
      const ip = req.headers.get("cf-connecting-ip") || "local", now = Date.now();
      const recent = (this.hits.get(ip) || []).filter(t => now - t < 60000);
      if (recent.length >= 8) return fail("Too many tries. Wait a minute.", 429);
      this.hits.set(ip, [...recent, now]);
      const name = String(body.name || ""), pass = String(body.pass || "");
      if (!/^\w{3,16}$/.test(name)) return fail("Usernames are 3 to 16 letters, numbers or underscores.");
      if (pass.length < 8 || pass.length > 100) return fail("Passwords need 8 to 100 characters.");
      let u = this.user(name);
      if (path === "signup") {
        const salt = rand(), hash = await pbkdf(pass, salt);
        if (this.user(name)) return fail("That username is taken.");
        this.q("INSERT INTO u VALUES(?,?,?,600,0,0,0,'[600]',NULL)", name, salt, hash);
        u = this.user(name);
      } else if (!u || (await pbkdf(pass, u.salt)) !== u.hash) return fail("Wrong username or password.");
      const token = rand();
      this.q("DELETE FROM s WHERE exp<?", now);
      this.q("INSERT INTO s VALUES(?,?,?)", await sha(token), u.name, now + 30 * 864e5);
      return out({ token, name: u.name });
    }
    const t = await sha((req.headers.get("authorization") || "").slice(7));
    const session = this.q("SELECT name FROM s WHERE t=? AND exp>?", t, Date.now())[0];
    if (!session) return fail("Please log in again.", 401);
    let u = this.user(session.name);
    if (path === "me") return out({ name: u.name, rating: u.rating, hist: JSON.parse(u.hist) });
    if (req.method !== "POST") return fail("Not found.", 404);
    if (path === "logout") { this.q("DELETE FROM s WHERE t=?", t); return out({}); }
    return fail("Not found.", 404);
  }
}

export default {
  fetch(req, env) {
    const { pathname, origin } = new URL(req.url);
    if (pathname === "/robots.txt") return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
    if (pathname === "/sitemap.xml") return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/rules", "/strategy"].map(p => `<url><loc>${origin}${p}</loc></url>`).join("")}</urlset>`, { headers: { "content-type": "application/xml" } });
    if (!pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.CLUB.get(env.CLUB.idFromName("main")).fetch(req);
  }
};
