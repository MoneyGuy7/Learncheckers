import { DurableObject } from "cloudflare:workers";
import { moves, apply, rank, start } from "../public/engine.js";

const BOTS = { rookie: [1, 0.4, 500], mid: [3, 0.15, 900], boss: [7, 0, 1400] };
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
    this.q("CREATE TABLE IF NOT EXISTS s(t TEXT PRIMARY KEY, name TEXT, exp INT)");
  }
  q(sql, ...p) { return this.ctx.storage.sql.exec(sql, ...p).toArray(); }
  user(name) { return this.q("SELECT * FROM u WHERE name=?", name)[0]; }
  settle(u, result) {
    const bot = BOTS[JSON.parse(u.game).bot];
    const expected = 1 / (1 + 10 ** ((bot[2] - u.rating) / 400));
    const rating = Math.max(100, u.rating + Math.round(32 * ((result + 1) / 2 - expected)));
    const delta = rating - u.rating;
    const hist = JSON.stringify([...JSON.parse(u.hist), rating].slice(-100));
    this.q("UPDATE u SET rating=?, w=w+?, l=l+?, d=d+?, hist=?, game=NULL WHERE name=?", rating, +(result > 0), +(result < 0), +(result == 0), hist, u.name);
    return { rating, delta };
  }
  async fetch(req) {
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
    if (path === "me") return out({ name: u.name, rating: u.rating, hist: JSON.parse(u.hist), game: u.game && JSON.parse(u.game) });
    if (req.method !== "POST") return fail("Not found.", 404);
    if (path === "logout") { this.q("DELETE FROM s WHERE t=?", t); return out({}); }
    if (path === "game/new") {
      if (!Object.hasOwn(BOTS, body.bot)) return fail("Unknown opponent.");
      if (u.game && JSON.parse(u.game).n > 1) this.settle(u, -1);
      const game = { bot: body.bot, b: start(), n: 0, quiet: 0 };
      this.q("UPDATE u SET game=? WHERE name=?", JSON.stringify(game), u.name);
      return out({ board: game.b });
    }
    if (path === "game/move") {
      if (!u.game) return fail("Start a new game first.");
      const g = JSON.parse(u.game);
      let result = null;
      const play = (m, side) => {
        g.quiet = m.caps.length || Math.abs(g.b[m.path[0]]) === 1 ? 0 : g.quiet + 1;
        g.b = apply(g.b, m);
        if (!moves(g.b, -side).length) result = side;
        else if (g.quiet >= 40) result = 0;
      };
      const mine = moves(g.b, 1).find(m => String(m.path) === String(body.path));
      if (!mine) return fail("That move isn’t allowed.");
      play(mine, 1); g.n++;
      if (result === null) {
        const [depth, random] = BOTS[g.bot], list = rank(g.b, -1, depth);
        play((Math.random() < random ? list[Math.random() * list.length | 0] : list[0]).m, -1);
      }
      if (result === null) {
        this.q("UPDATE u SET game=? WHERE name=?", JSON.stringify(g), u.name);
        return out({ board: g.b, result });
      }
      return out({ board: g.b, result, ...this.settle(u, result) });
    }
    return fail("Not found.", 404);
  }
}

export default {
  fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.CLUB.get(env.CLUB.idFromName("main")).fetch(req);
  }
};
