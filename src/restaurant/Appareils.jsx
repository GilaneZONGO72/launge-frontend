import { useCallback, useEffect, useState } from "react";
import Ico from "./IconeGerant";
import { appel } from "../stock/api";
import { ilYa } from "../admin/outils";

const LIBELLE_ROLE = { restaurant: "Gérant", personnel: "Équipe", cuisine: "Cuisine" };

export default function Appareils() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    try {
      const d = await appel("/api/auth/sessions", { cache: "no-store" });
      setListe(Array.isArray(d) ? d : []);
      setErreur("");
    } catch (e) {
      setErreur(e.message || "Impossible de charger les appareils.");
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);

  const couper = async (id) => {
    if (!window.confirm("Déconnecter cet appareil ?")) return;
    setOccupe(true);
    try { await appel(`/api/auth/sessions/${id}`, { method: "DELETE" }); await charger(); }
    catch (e) { setErreur(e.message); }
    setOccupe(false);
  };

  const toutCouper = async () => {
    if (!window.confirm("Déconnecter tous les autres appareils ? Vous resterez connecté ici.")) return;
    setOccupe(true);
    try { await appel("/api/auth/sessions/revoquer-tout", { method: "POST" }); await charger(); }
    catch (e) { setErreur(e.message); }
    setOccupe(false);
  };

  const autres = (liste || []).filter((l) => !l.courante).length;

  return (
    <section className="lg-bloc">
      <h2 className="lg-bloc-titre"><Ico nom="reglages" taille={18} /> Appareils connectés</h2>
      <p className="lg-legende" style={{ marginBottom: 12 }}>
        Les appareils (téléphone, tablette, ordinateur) connectés à votre restaurant. Si un appareil est perdu ou prêté, déconnectez-le ici.
      </p>
      {erreur && <p className="lg-legende" role="alert" style={{ color: "#DC5252" }}>{erreur}</p>}
      {liste === null && !erreur && <p className="lg-legende">Chargement…</p>}
      {liste && liste.length === 0 && <p className="lg-legende">Aucun appareil connecté.</p>}
      {liste && liste.map((l) => (
        <div key={l.id} className="lg-ligne-inter" style={{ padding: "10px 0", borderTop: "1px solid #eee" }}>
          <div>
            <strong>{LIBELLE_ROLE[l.role] || l.role}{l.nom && l.role !== "restaurant" ? ` · ${l.nom}` : ""}{l.courante ? " (cet appareil)" : ""}</strong>
            <div className="lg-legende">{l.appareil || "Appareil inconnu"} · actif {ilYa(l.dernier_acces)}</div>
          </div>
          {!l.courante && <button className="lg-btn lg-danger" disabled={occupe} onClick={() => couper(l.id)}>Déconnecter</button>}
        </div>
      ))}
      {autres > 0 && (
        <button className="lg-btn lg-danger lg-pleine" style={{ marginTop: 12 }} disabled={occupe} onClick={toutCouper}>
          Déconnecter tous les autres appareils
        </button>
      )}
    </section>
  );
}
