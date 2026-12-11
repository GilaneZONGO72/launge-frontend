// ============================================================
//  src/temps_reel.js — flux d'événements en direct (SSE)
//  Le serveur envoie un petit message dès qu'une commande change.
//  Si le flux se coupe, on se reconnecte tout seul (délai croissant) ;
//  pendant la coupure, l'appelant garde un sondage régulier de secours.
// ============================================================

// Ouvre un flux. `surEvenement(evt)` : message reçu. `surEtat(etat)` : "connecte" | "coupe" | "refuse".
// Renvoie { fermer }. Le jeton de connexion est ajouté par le site (supabaseClient.js).
export function ouvrirFlux(url, { surEvenement, surEtat }) {
  let ferme = false;
  let controle = null;
  let essai = 0;
  let minuteur = null;

  const etat = (e) => { if (!ferme && surEtat) surEtat(e); };

  const lire = async () => {
    if (ferme) return;
    controle = new AbortController();
    try {
      const res = await fetch(url, { headers: { Accept: "text/event-stream" }, signal: controle.signal, cache: "no-store" });
      if (res.status === 401 || res.status === 403 || res.status === 404) { etat("refuse"); ferme = true; return; }
      if (!res.ok || !res.body) throw new Error("flux indisponible");
      essai = 0;
      etat("connecte");
      const lecteur = res.body.getReader();
      const decodeur = new TextDecoder();
      let reste = "";
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        reste += decodeur.decode(value, { stream: true });
        let i;
        while ((i = reste.indexOf("\n\n")) !== -1) {
          const bloc = reste.slice(0, i);
          reste = reste.slice(i + 2);
          const ligne = bloc.split("\n").find((l) => l.startsWith("data:"));
          if (!ligne) continue; // battement de cœur ou commentaire
          try { if (surEvenement) surEvenement(JSON.parse(ligne.slice(5).trim())); } catch { /* message illisible : ignoré */ }
        }
      }
    } catch { /* coupure : on retente plus bas */ }
    if (ferme) return;
    etat("coupe");
    essai += 1;
    const delai = Math.min(30000, 1000 * 2 ** Math.min(essai - 1, 5));
    minuteur = setTimeout(lire, delai);
  };

  // Au retour sur l'onglet (téléphone déverrouillé…), on se reconnecte sans attendre si le flux est coupé.
  const auRetour = () => {
    if (ferme || (typeof document !== "undefined" && document.hidden)) return;
    if (!controle || controle.signal.aborted || minuteur) {
      clearTimeout(minuteur); minuteur = null; essai = 0; lire();
    }
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", auRetour);
  lire();

  return {
    fermer() {
      ferme = true;
      clearTimeout(minuteur);
      if (controle) controle.abort();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", auRetour);
    },
  };
}
