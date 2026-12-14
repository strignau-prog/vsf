// Supabase Edge Function « logo » : va chercher le logo d'un prospect sur SON site (aucune IA, aucun coût).
// La page Prospection ne peut pas lire un site étranger elle-même ; cette fonction le fait et lui rend quelques images candidates.
// Elle ne reçoit qu'un identifiant de prospect : l'adresse du site est lue dans la base (site, sinon domaine de l'e-mail).
// IMPORTANT : « Verify JWT » DÉSACTIVÉ ; la fonction vérifie elle-même le compte Maurice. Aucun secret à créer.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (n: string) => (Deno.env.get(n) || "").trim();
const GENERIQUES = /^(gmail|googlemail|orange|wanadoo|hotmail|yahoo|outlook|live|free|sfr|neuf|laposte|icloud|me|aol|bbox|numericable)\./i;

// uniquement de vrais sites publics
function publique(u: URL) {
  const h = u.hostname.toLowerCase();
  return /^https?:$/.test(u.protocol) && !u.port && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) && !/(^|\.)(localhost|local|internal|lan|home)$/.test(h);
}

async function lire(adresse: string, max: number) {
  let u = new URL(adresse);
  for (let saut = 0; saut < 5; saut++) {
    if (!publique(u)) throw new Error("adresse refusée");
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (compatible; recherche-logo)", Accept: "*/*" } });
    const suite = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && suite) { await r.body?.cancel(); u = new URL(suite, u); continue; }
    if (!r.ok || !r.body) throw new Error("réponse " + r.status);
    const morceaux: Uint8Array[] = [];
    let n = 0;
    for await (const m of r.body) { morceaux.push(m); n += m.length; if (n > max) throw new Error("trop lourd"); }
    const octets = new Uint8Array(n);
    let p = 0;
    for (const m of morceaux) { octets.set(m, p); p += m.length; }
    return { octets, type: (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase(), url: u };
  }
  throw new Error("trop de redirections");
}

const attribut = (balise: string, nom: string) => {
  const m = balise.match(new RegExp(`\\s${nom}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[2] ?? m[3] ?? m[4] ?? "").replace(/&amp;/g, "&").trim() : "";
};
const PARASITES = /(visa|mastercard|paypal|cb[-_.]|payment|paiement|facebook|instagram|linkedin|twitter|youtube|tripadvisor|google|qualiopi|france[-_]?num|region|europe|partenaire|partner|sponsor|flag|drapeau)/i;

function candidats(html: string, base: URL, marque: string) {
  const l: { src: string; note: number }[] = [];
  const ajouter = (src: string, note: number) => {
    if (!src || src.startsWith("data:image/gif")) return;
    try { const a = src.startsWith("data:") ? src : new URL(src, base).href; if (!l.some((x) => x.src === a)) l.push({ src: a, note }); } catch { /* adresse illisible */ }
  };
  // données structurées de l'entreprise
  for (const m of html.matchAll(/"logo"\s*:\s*(?:\{[^{}]*?"url"\s*:\s*)?"([^"]+)"/gi)) ajouter(m[1].replace(/\\\//g, "/"), 90);
  // images qui se disent « logo »
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const b = m[0];
    const src = attribut(b, "data-src") || attribut(b, "data-lazy-src") || attribut(b, "src") || attribut(b, "srcset").split(/[\s,]+/)[0];
    const indices = [src, attribut(b, "alt"), attribut(b, "class"), attribut(b, "id")].join(" ");
    if (!/logo|brand/i.test(indices)) continue;
    let note = 70;
    if (marque && indices.toLowerCase().replace(/[^a-z0-9]/g, "").includes(marque)) note += 15;
    if ((m.index || 0) < html.length * 0.3) note += 8;
    if (/\.svg(\?|$)/i.test(src)) note += 4;
    if (PARASITES.test(indices)) note -= 60;
    ajouter(src, note);
  }
  // dessin intégré à la page dans un bloc « logo »
  for (const m of html.matchAll(/(?:class|id)\s*=\s*["'][^"']*logo[^"']*["'][^>]*>[\s\S]{0,600}?(<svg\b[\s\S]{0,40000}?<\/svg>)/gi)) {
    let svg = m[1];
    if (/<use\b/i.test(svg)) continue;
    if (!/xmlns=/.test(svg)) svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    ajouter("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace(/currentColor/g, "#111")), 65);
    break;
  }
  // icônes du site, faute de mieux
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attribut(m[0], "rel").toLowerCase(), taille = parseInt(attribut(m[0], "sizes"), 10) || 0, href = attribut(m[0], "href");
    if (rel.includes("apple-touch-icon")) ajouter(href, 40);
    else if (rel.includes("icon") && (taille >= 96 || /\.svg(\?|$)/i.test(href))) ajouter(href, 30);
  }
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attribut(m[0], "property").toLowerCase() === "og:image" && /logo/i.test(attribut(m[0], "content"))) ajouter(attribut(m[0], "content"), 55);
  }
  return l.filter((x) => x.note > 20).sort((a, b) => b.note - a.note).slice(0, 8);
}

const base64 = (o: Uint8Array) => { let b = ""; for (let i = 0; i < o.length; i += 0x8000) b += String.fromCharCode(...o.subarray(i, i + 0x8000)); return btoa(b); };
const genre = (o: Uint8Array) => {
  if (o[0] === 0x89 && o[1] === 0x50) return "image/png";
  if (o[0] === 0xff && o[1] === 0xd8) return "image/jpeg";
  if (o[0] === 0x52 && o[1] === 0x49 && o[8] === 0x57) return "image/webp";
  if (/<svg[\s>]/i.test(new TextDecoder().decode(o.subarray(0, 600)))) return "image/svg+xml";
  return "";
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const porteur = req.headers.get("Authorization") || "";
    const { data: u } = await createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: porteur } } }).auth.getUser();
    if (!u?.user) return json({ erreur: "connexion" }, 401);
    const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
    const { data: droit } = await sb.from("pros_droits").select("user_id").eq("user_id", u.user.id).maybeSingle();
    if (!droit) return json({ erreur: "droits" }, 403);

    const { prospect_id } = await req.json().catch(() => ({}));
    const { data: p } = await sb.from("pros_prospects").select("nom,site,email").eq("id", String(prospect_id || "")).maybeSingle();
    if (!p) return json({ erreur: "prospect inconnu" }, 404);

    const sites: string[] = [];
    const site = String(p.site || "").trim().split(/\s+/)[0];
    if (site.includes(".")) sites.push(/^https?:\/\//i.test(site) ? site : "https://" + site);
    const domaine = String(p.email || "").split("@")[1]?.trim().toLowerCase();
    if (domaine && !GENERIQUES.test(domaine)) sites.push("https://" + domaine, "https://www." + domaine);
    // les réseaux sociaux ne sont pas le site de l'entreprise
    const utiles = sites.filter((s) => !/(facebook|instagram|linkedin)\./i.test(s));
    if (!utiles.length) return json({ logos: [], motif: "pas de site connu" });

    let page = null;
    for (const s of utiles) { try { page = await lire(s, 4_000_000); break; } catch { /* essayer le suivant */ } }
    if (!page) return json({ logos: [], motif: "site injoignable" });

    const marque = page.url.hostname.replace(/^www\./, "").split(".")[0].replace(/[^a-z0-9]/g, "");
    const logos: { type: string; data: string; source: string }[] = [];
    for (const c of candidats(new TextDecoder().decode(page.octets), page.url, marque)) {
      if (logos.length >= 4) break;
      try {
        let octets: Uint8Array;
        if (c.src.startsWith("data:")) {
          const [tete, corps] = [c.src.slice(0, c.src.indexOf(",")), c.src.slice(c.src.indexOf(",") + 1)];
          octets = tete.includes("base64") ? Uint8Array.from(atob(corps), (x) => x.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(corps));
        } else octets = (await lire(c.src, 800_000)).octets;
        const type = genre(octets);
        if (type && octets.length > 100) logos.push({ type, data: base64(octets), source: c.src.startsWith("data:") ? page.url.href : c.src });
      } catch { /* image inaccessible : passer à la suivante */ }
    }
    return json({ logos, site: page.url.href });
  } catch (e) {
    return json({ erreur: String((e as Error).message || e) }, 500);
  }
});
