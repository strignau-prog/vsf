// Supabase Edge Function « trello-chantiers » : la liste CHANTIERS du tableau Trello « Communication Ets Gesret »,
// affichée dans la page Notion partagée avec la communication, avec quelques notes par chantier (photos reçues, publié…).
// Trello est lu seulement (jamais modifié) ; la clé et le jeton Trello restent dans les secrets TRELLO_KEY et TRELLO_TOKEN.
// Accès par un lien secret (table comm_acces, migration 86). IMPORTANT : « Verify JWT » doit être DÉSACTIVÉ (pas de compte à ouvrir).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const TABLEAU = "7qz3jmQg";   // « COMMUNICATION ETS GESRET »
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const nettoie = (v?: string) => (v || "").trim().replace(/^["']|["']$/g, "").trim();

async function trello() {
  const cle = nettoie(Deno.env.get("TRELLO_KEY")), jeton = nettoie(Deno.env.get("TRELLO_TOKEN"));
  if (!cle || !jeton) return { erreur: "secrets", statut: 500 };
  const q = `key=${encodeURIComponent(cle)}&token=${encodeURIComponent(jeton)}`;
  const rl = await fetch(`https://api.trello.com/1/boards/${TABLEAU}/lists?fields=name&filter=open&${q}`);
  if (!rl.ok) return { erreur: "trello " + rl.status, statut: 502 };
  const liste = (await rl.json()).find((l: { name: string }) => /^\s*chantiers\s*$/i.test(l.name));
  if (!liste) return { erreur: "liste CHANTIERS introuvable", statut: 502 };
  const rc = await fetch(`https://api.trello.com/1/lists/${liste.id}/cards?fields=name,due,labels,pos&${q}`);
  if (!rc.ok) return { erreur: "trello " + rc.status, statut: 502 };
  return { cartes: await rc.json() };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);
  try {
    const corps = await req.json().catch(() => ({}));
    const cle = String(corps.cle ?? "");
    if (!/^[a-f0-9]{64}$/.test(cle)) return json({ erreur: "lien" }, 401);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const acces = await sb.from("comm_acces").select("cle").eq("cle", cle).maybeSingle();
    if (acces.error) return json({ erreur: "base" }, 500);
    if (!acces.data) return json({ erreur: "lien" }, 401);

    if (corps.action === "noter") {
      const carte = String(corps.carte ?? "");
      if (!/^[a-f0-9]{24}$/.test(carte)) return json({ erreur: "carte" }, 400);
      const ligne: Record<string, unknown> = { carte_id: carte, maj_le: new Date().toISOString() };
      if (typeof corps.photos === "boolean") ligne.photos = corps.photos;
      if (typeof corps.publie === "boolean") ligne.publie = corps.publie;
      if (corps.prevu !== undefined) ligne.prevu = /^\d{4}-\d{2}-\d{2}$/.test(String(corps.prevu)) ? corps.prevu : null;
      if (corps.note !== undefined) ligne.note = String(corps.note).slice(0, 500);
      const r = await sb.from("comm_chantiers").upsert(ligne, { onConflict: "carte_id" });
      return r.error ? json({ erreur: "base" }, 500) : json({ ok: true });
    }

    const t = await trello();
    if (!t.cartes) return json({ erreur: t.erreur }, t.statut);
    const notes = await sb.from("comm_chantiers").select("carte_id,photos,publie,prevu,note");
    if (notes.error) return json({ erreur: "base" }, 500);
    const parCarte = new Map((notes.data || []).map((n) => [n.carte_id, n]));
    // seulement le nom, les étiquettes, l'échéance et les notes : ni description, ni téléphone, ni lien
    const chantiers = t.cartes
      .sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos)
      .map((c: { id: string; name: string; due: string | null; labels: { name: string; color: string }[] }) => {
        const n = parCarte.get(c.id);
        return {
          id: c.id, nom: c.name, echeance: c.due,
          etiquettes: (c.labels || []).map((l) => ({ nom: l.name || "", couleur: l.color || "" })),
          photos: n?.photos ?? false, publie: n?.publie ?? false, prevu: n?.prevu ?? "", note: n?.note ?? "",
        };
      });
    return json({ chantiers });
  } catch (e) {
    console.error("trello-chantiers", e);
    return json({ erreur: "interne" }, 500);
  }
});
