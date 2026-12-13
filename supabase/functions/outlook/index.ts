// Supabase Edge Function « outlook » : dépose des BROUILLONS dans la boîte Outlook de Tristan (peinture@etsgesret.fr).
// Elle ne sait PAS envoyer : le seul droit demandé à Microsoft est Mail.ReadWrite (pas Mail.Send). Un humain clique sur Envoyer.
// Secrets à créer : MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET (application déclarée dans Microsoft Entra).
// IMPORTANT : « Verify JWT » DÉSACTIVÉ (Microsoft revient ici sans compte Maurice) ; la fonction vérifie elle-même l'identité.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const BOITE = "peinture@etsgesret.fr";
const PAGE = "https://vraisavoirfaire.fr/atelier/prospection.html";
const DROITS = "offline_access User.Read Mail.ReadWrite";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const retour = (etat: string) => new Response(null, { status: 302, headers: { Location: `${PAGE}?outlook=${encodeURIComponent(etat)}` } });
const env = (n: string) => (Deno.env.get(n) || "").trim();
const admin = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const redirectUri = () => `${env("SUPABASE_URL")}/functions/v1/outlook`;
const autorite = () => `https://login.microsoftonline.com/${env("MS_TENANT_ID")}/oauth2/v2.0`;
const configure = () => !!(env("MS_TENANT_ID") && env("MS_CLIENT_ID") && env("MS_CLIENT_SECRET"));

async function jeton(params: Record<string, string>) {
  const r = await fetch(`${autorite()}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("MS_CLIENT_ID"), client_secret: env("MS_CLIENT_SECRET"), redirect_uri: redirectUri(), scope: DROITS, ...params }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("microsoft : " + (j.error_description || j.error || r.status).toString().split("\n")[0]);
  return j;
}

async function graph(acces: string, chemin: string, init: RequestInit = {}) {
  const r = await fetch("https://graph.microsoft.com/v1.0" + chemin, { ...init, headers: { Authorization: `Bearer ${acces}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("outlook : " + (j?.error?.message || r.status));
  return j;
}

async function joindre(acces: string, message: string, nom: string, octets: Uint8Array) {
  if (octets.length < 3 * 1024 * 1024) {
    let b = "";
    for (let i = 0; i < octets.length; i += 0x8000) b += String.fromCharCode(...octets.subarray(i, i + 0x8000));
    await graph(acces, `/me/messages/${message}/attachments`, { method: "POST", body: JSON.stringify({ "@odata.type": "#microsoft.graph.fileAttachment", name: nom, contentType: "application/pdf", contentBytes: btoa(b) }) });
    return;
  }
  // plus de 3 Mo : envoi par morceaux (sans en-tête Authorization sur l'adresse d'envoi)
  const s = await graph(acces, `/me/messages/${message}/attachments/createUploadSession`, { method: "POST", body: JSON.stringify({ AttachmentItem: { attachmentType: "file", name: nom, size: octets.length } }) });
  const PAS = 2 * 1024 * 1024;
  for (let debut = 0; debut < octets.length; debut += PAS) {
    const morceau = octets.slice(debut, Math.min(debut + PAS, octets.length));
    const r = await fetch(s.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/octet-stream", "Content-Range": `bytes ${debut}-${debut + morceau.length - 1}/${octets.length}` }, body: morceau });
    if (!r.ok) throw new Error("outlook : envoi du PDF interrompu (" + r.status + ")");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = admin();
  try {
    // ---------- retour de Microsoft après l'accord de Tristan ----------
    if (req.method === "GET") {
      const u = new URL(req.url);
      if (u.searchParams.get("error")) return retour("refus : " + (u.searchParams.get("error_description") || u.searchParams.get("error") || "").split("\n")[0].slice(0, 160));
      const code = u.searchParams.get("code"), etat = u.searchParams.get("state");
      if (!code || !etat) return retour("demande incomplète");
      const { data: l } = await sb.from("pros_outlook").select("etat_nonce,etat_le,connecte_par").eq("id", 1).maybeSingle();
      if (!l || l.etat_nonce !== etat || Date.now() - new Date(l.etat_le).getTime() > 15 * 60000) return retour("lien expiré, recommencez");
      const t = await jeton({ grant_type: "authorization_code", code });
      const moi = await graph(t.access_token, "/me?$select=mail,userPrincipalName");
      const adresses = [moi.mail, moi.userPrincipalName].map((a: string) => String(a || "").toLowerCase());
      if (!adresses.includes(BOITE)) return retour(`compte ${adresses[0] || "inconnu"} refusé : connectez ${BOITE}`);
      if (!t.refresh_token) return retour("Microsoft n'a pas donné d'accès durable");
      await sb.from("pros_outlook").update({ email: BOITE, refresh_token: t.refresh_token, connecte_le: new Date().toISOString(), etat_nonce: null }).eq("id", 1);
      return retour("ok");
    }

    // ---------- demandes de la page Prospection : compte Maurice autorisé seulement ----------
    const porteur = req.headers.get("Authorization") || "";
    const { data: u } = await createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: porteur } } }).auth.getUser();
    if (!u?.user) return json({ erreur: "connexion" }, 401);
    const { data: droit } = await sb.from("pros_droits").select("user_id").eq("user_id", u.user.id).maybeSingle();
    if (!droit) return json({ erreur: "droits" }, 403);

    const corps = await req.json().catch(() => ({}));
    const { data: l, error } = await sb.from("pros_outlook").select("email,refresh_token,connecte_le").eq("id", 1).maybeSingle();
    if (error) return json({ erreur: "base : lancez le script SQL 88" }, 500);

    if (corps.action === "statut") return json({ configure: configure(), connecte: !!l?.refresh_token, email: l?.email || null });
    if (!configure()) return json({ erreur: "les secrets Microsoft ne sont pas encore renseignés" }, 500);

    if (corps.action === "connecter") {
      const nonce = crypto.randomUUID() + crypto.randomUUID();
      const r = await sb.from("pros_outlook").upsert({ id: 1, etat_nonce: nonce, etat_le: new Date().toISOString(), connecte_par: u.user.id });
      if (r.error) return json({ erreur: "base : " + r.error.message }, 500);
      const q = new URLSearchParams({ client_id: env("MS_CLIENT_ID"), response_type: "code", response_mode: "query", redirect_uri: redirectUri(), scope: DROITS, state: nonce, prompt: "select_account", login_hint: BOITE });
      return json({ url: `${autorite()}/authorize?${q}` });
    }

    if (corps.action === "brouillon") {
      if (!l?.refresh_token) return json({ erreur: "la boîte Outlook n'est pas connectée" }, 409);
      const to = String(corps.to || "").trim(), subject = String(corps.subject || "").slice(0, 250), html = String(corps.html || "");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(to) || !subject || !html || html.length > 200000) return json({ erreur: "mail incomplet" }, 400);
      const { data: it } = await sb.from("pros_lot_items").select("id,statut,proposition_id,pdf_nom,brouillon_id").eq("id", String(corps.item_id || "")).maybeSingle();
      if (!it || !["valide", "envoye"].includes(it.statut)) return json({ erreur: "validez la fiche avant de créer le brouillon" }, 409);

      const t = await jeton({ grant_type: "refresh_token", refresh_token: l.refresh_token });
      if (t.refresh_token) await sb.from("pros_outlook").update({ refresh_token: t.refresh_token }).eq("id", 1);
      const acces = t.access_token;

      // un ancien brouillon de la même fiche, encore non envoyé, est remplacé
      if (it.brouillon_id) {
        const vieux = await fetch(`https://graph.microsoft.com/v1.0/me/messages/${it.brouillon_id}?$select=isDraft`, { headers: { Authorization: `Bearer ${acces}` } });
        if (vieux.ok && (await vieux.json()).isDraft) await fetch(`https://graph.microsoft.com/v1.0/me/messages/${it.brouillon_id}`, { method: "DELETE", headers: { Authorization: `Bearer ${acces}` } });
      }

      // le PDF est celui de la page Proposition de cette fiche (jamais un chemin fourni par la page)
      let pdf: { nom: string; octets: Uint8Array } | null = null;
      if (it.proposition_id) {
        const { data: p } = await sb.from("propositions").select("pdf_path,pdf_nom").eq("id", it.proposition_id).maybeSingle();
        if (p?.pdf_path) {
          const f = await sb.storage.from("propositions").download(p.pdf_path);
          if (f.error) return json({ erreur: "PDF introuvable : revalidez la fiche" }, 500);
          pdf = { nom: p.pdf_nom || it.pdf_nom || "dossier.pdf", octets: new Uint8Array(await f.data.arrayBuffer()) };
        }
      }

      const m = await graph(acces, "/me/messages", { method: "POST", body: JSON.stringify({ subject, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: to } }] }) });
      try {
        if (pdf) await joindre(acces, m.id, pdf.nom, pdf.octets);
      } catch (e) {
        await fetch(`https://graph.microsoft.com/v1.0/me/messages/${m.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${acces}` } });   // pas de brouillon sans son PDF
        throw e;
      }
      await sb.from("pros_lot_items").update({ brouillon_id: m.id, brouillon_le: new Date().toISOString() }).eq("id", it.id);
      return json({ ok: true, lien: m.webLink || null, pdf: !!pdf });
    }

    return json({ erreur: "action inconnue" }, 400);
  } catch (e) {
    console.error("outlook", e);
    const msg = e instanceof Error ? e.message : "interne";
    if (req.method === "GET") return retour(msg.slice(0, 160));
    return json({ erreur: msg }, 500);
  }
});
