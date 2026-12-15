import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import Ico from "./IconeGerant";
import { Champ, Feuille, Interrupteur } from "./Champs";
import { fcfa, separerCategorie, assemblerCategorie, structureMenu, estBoisson, ordonnerSous, SECTIONS_TYPES, SOUS_SPECIALITES } from "./calculs";
import { prixClient } from "../finances/outils";

const API = "https://launge-backend-production.up.railway.app";
const VIDE = { nom: "", prix: "", section: "Nos spécialités", sous: "", stock: "", seuil_alerte: "", image_url: "", disponible: true, accompagnements: [] };
// La nourriture n'est pas comptée : on lui donne un stock illimité (jamais « épuisé » à cause du stock).
const STOCK_ILLIMITE = 1000000;
const ACCOMPAGNEMENTS_SUGGERES = ["Riz", "Pomme", "Plantain frits", "Spaghetti", "Igname", "Couscous", "Miondo", "Pomme pilée", "Fufu"];

async function appel(url, options) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || "Une erreur est survenue.");
  return data;
}

function FormulairePlat({ initial, defaut, accompDefaut, gerantId, sections, actif, onFermer, onEnregistre, onRetire }) {
  const edition = Boolean(initial && initial.id);
  const noms = [...new Set([...SECTIONS_TYPES, ...sections.map((x) => x.nom)])];
  const depart = edition ? separerCategorie(initial.categorie) : { section: (defaut && defaut.section) || VIDE.section, sous: (defaut && defaut.sous) || "" };
  const [b, setB] = useState({ ...VIDE, ...(initial || {}), ...depart, accompagnements: Array.isArray(initial && initial.accompagnements) ? initial.accompagnements : edition ? [] : accompDefaut || [] });
  const [autreAcc, setAutreAcc] = useState("");
  const [autreSec, setAutreSec] = useState(!noms.includes(depart.section));
  const sousConnus = (nomSection) => {
    const x = sections.find((y) => y.nom === nomSection);
    return ordonnerSous([...(nomSection === "Nos spécialités" ? SOUS_SPECIALITES : []), ...(x ? x.sous : [])]);
  };
  const [autreSous, setAutreSous] = useState(Boolean(depart.sous) && !sousConnus(depart.section).includes(depart.sous));
  const sousListe = autreSec ? [] : sousConnus(b.section);
  const boisson = estBoisson(b.section);
  const [envoi, setEnvoi] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [erreur, setErreur] = useState("");
  const maj = (k, v) => setB((x) => ({ ...x, [k]: v }));
  const basculerAcc = (a) => setB((x) => ({ ...x, accompagnements: x.accompagnements.includes(a) ? x.accompagnements.filter((y) => y !== a) : [...x.accompagnements, a] }));
  const ajouterAcc = () => {
    const a = autreAcc.trim().slice(0, 40);
    if (!a) return;
    setB((x) => ({ ...x, accompagnements: x.accompagnements.includes(a) || x.accompagnements.length >= 12 ? x.accompagnements : [...x.accompagnements, a] }));
    setAutreAcc("");
  };

  const choisirPhoto = async (e) => {
    const fichier = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!fichier) return;
    setPhoto(true); setErreur("");
    const nom = `${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("plats").upload(nom, fichier, { cacheControl: "3600", upsert: false });
    if (error) setErreur(error.message); else maj("image_url", supabase.storage.from("plats").getPublicUrl(nom).data.publicUrl);
    setPhoto(false);
  };

  const enregistrer = async () => {
    if (!b.nom.trim()) return setErreur("Donnez un nom au plat.");
    if (b.prix === "" || isNaN(Number(b.prix)) || Number(b.prix) < 0) return setErreur("Indiquez un prix valide.");
    const categorie = assemblerCategorie(b.section, b.sous);
    if (categorie.length > 60) return setErreur("Section et catégorie sont trop longues (60 caractères au total).");
    setEnvoi(true); setErreur("");
    const corps = {
      nom: b.nom.trim(), prix: Number(b.prix), categorie,
      ...(edition ? {} : { stock: boisson ? (b.stock === "" ? 0 : Number(b.stock)) : STOCK_ILLIMITE }),
      seuil_alerte: boisson ? (b.seuil_alerte === "" ? 0 : Number(b.seuil_alerte)) : 0,
      accompagnements: boisson ? [] : b.accompagnements,
      image_url: b.image_url || null, disponible: b.disponible !== false,
    };
    try {
      const data = edition
        ? await appel(`${API}/api/menu/${b.id}`, { method: "PUT", body: JSON.stringify(corps) })
        : await appel(`${API}/api/menu`, { method: "POST", body: JSON.stringify({ ...corps, emoji: "", restaurant_id: gerantId }) });
      onEnregistre(data, edition);
    } catch (e) { setErreur(e.message); setEnvoi(false); }
  };

  const retirer = async () => {
    if (!window.confirm(`Retirer « ${b.nom} » du menu ?`)) return;
    setEnvoi(true);
    try { await appel(`${API}/api/menu/${b.id}`, { method: "DELETE" }); onRetire(b.id); }
    catch (e) { setErreur(e.message); setEnvoi(false); }
  };

  return (
    <Feuille titre={edition ? "Modifier le plat" : "Ajouter un plat"} onFermer={onFermer}>
      <label className="lg-photo-zone">
        {b.image_url ? <img src={b.image_url} alt="" /> : <span className="lg-photo-vide"><Ico nom="photo" taille={28} />{photo ? "Envoi de la photo…" : "Ajouter une photo"}</span>}
        {b.image_url && <span className="lg-photo-changer"><Ico nom="photo" taille={16} /> {photo ? "Envoi…" : "Changer"}</span>}
        <input type="file" accept="image/*" onChange={choisirPhoto} disabled={photo} hidden />
      </label>
      <div className="lg-form">
        <Champ label="Nom du plat"><input className="lg-input" value={b.nom} onChange={(e) => maj("nom", e.target.value)} placeholder="Ex : Ndolé spécial" autoFocus /></Champ>
        <Champ label="Prix (FCFA)" aide={!actif ? "Période d'essai : vos clients voient exactement ce prix." : Number(b.prix) > 0 ? `Vos clients verront ${fcfa(prixClient(b.prix))} FCFA (frais de service Launge de 1 % inclus).` : "Vos clients verront ce prix majoré de 1 % (frais de service Launge)."}><input className="lg-input" type="number" inputMode="numeric" min="0" value={b.prix} onChange={(e) => maj("prix", e.target.value)} placeholder="2500" /></Champ>
        <Champ label="Section" aide="Où le plat apparaît dans le menu. « Les plats de la semaine » est facultative.">
          <select className="lg-input" value={autreSec ? "__autre" : b.section} onChange={(e) => {
            const v = e.target.value;
            if (v === "__autre") { setAutreSec(true); setAutreSous(false); setB((x) => ({ ...x, section: "", sous: "" })); }
            else { setAutreSec(false); setAutreSous(false); setB((x) => ({ ...x, section: v, sous: "" })); }
          }}>
            {noms.map((n) => <option key={n} value={n}>{n}</option>)}
            <option value="__autre">Autre section…</option>
          </select>
          {autreSec && <input className="lg-input" style={{ marginTop: 8 }} value={b.section} onChange={(e) => maj("section", e.target.value.replace(/\//g, ""))} placeholder="Nom de la nouvelle section, ex : Desserts" autoFocus />}
        </Champ>
        <Champ label="Catégorie (facultatif)" aide={b.section === "Nos spécialités" ? "Ex : Poulet, Poisson, Autre." : "Pour ranger les plats de cette section."}>
          <select className="lg-input" value={autreSous ? "__autre" : b.sous} onChange={(e) => {
            const v = e.target.value;
            if (v === "__autre") { setAutreSous(true); setB((x) => ({ ...x, sous: "" })); }
            else { setAutreSous(false); setB((x) => ({ ...x, sous: v })); }
          }}>
            <option value="">Aucune catégorie</option>
            {sousListe.map((n) => <option key={n} value={n}>{n}</option>)}
            <option value="__autre">Nouvelle catégorie…</option>
          </select>
          {autreSous && <input className="lg-input" style={{ marginTop: 8 }} value={b.sous} onChange={(e) => maj("sous", e.target.value.replace(/\//g, ""))} placeholder="Nom de la catégorie, ex : Porc" autoFocus />}
        </Champ>
        {!boisson && (
          <div className="lg-champ">
            <span className="lg-champ-label">Accompagnements au choix (facultatif)</span>
            <div className="lg-chips" role="group" aria-label="Accompagnements proposés">
              {[...new Set([...ACCOMPAGNEMENTS_SUGGERES, ...b.accompagnements])].map((a) => (
                <button key={a} type="button" className="lg-chip" aria-pressed={b.accompagnements.includes(a)} onClick={() => basculerAcc(a)}>{a}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input className="lg-input" value={autreAcc} onChange={(e) => setAutreAcc(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouterAcc(); } }} placeholder="Autre accompagnement" aria-label="Ajouter un autre accompagnement" />
              <button type="button" className="lg-btn lg-clair" onClick={ajouterAcc}>Ajouter</button>
            </div>
            <span className="lg-champ-aide">Le client en choisit un pour chaque plat commandé. Laissez tout décoché s'il n'y a rien à choisir.</span>
          </div>
        )}
        {boisson && (
          <div className="lg-form-duo">
            {!edition && <Champ label="Stock de départ"><input className="lg-input" type="number" inputMode="numeric" min="0" value={b.stock} onChange={(e) => maj("stock", e.target.value)} placeholder="20" /></Champ>}
            <Champ label="Seuil d'alerte"><input className="lg-input" type="number" inputMode="numeric" min="0" value={b.seuil_alerte} onChange={(e) => maj("seuil_alerte", e.target.value)} placeholder="5" /></Champ>
          </div>
        )}
        {edition && boisson && <p className="lg-legende" style={{ margin: 0 }}>Pour changer la quantité en stock, utilisez l'onglet Stock : chaque changement y est enregistré.</p>}
          <div className="lg-ligne-inter">
          <span><strong>Disponible à la commande</strong><span className="lg-champ-aide">Désactivez pour masquer temporairement le plat.</span></span>
          <Interrupteur actif={b.disponible !== false} onChange={(v) => maj("disponible", v)} label="Disponible à la commande" />
        </div>
        {erreur && <div className="lg-bandeau" role="alert"><Ico nom="alerte" taille={18} /> {erreur}</div>}
        <button className="lg-btn lg-btn-orange lg-pleine" onClick={enregistrer} disabled={envoi || photo}>{envoi ? "Enregistrement…" : edition ? "Enregistrer" : "Ajouter au menu"}</button>
        {edition && <button className="lg-btn lg-danger lg-pleine" onClick={retirer} disabled={envoi}><Ico nom="corbeille" taille={18} /> Retirer du menu</button>}
      </div>
    </Feuille>
  );
}

export default function MenuGestion({ gerant, menu, setMenu }) {
  // Formule active : les plats renvoyés par le serveur portent un prix client majoré.
  const avecPrix = menu.filter((x) => Number(x.prix) > 0 && x.prix_client != null);
  const actif = avecPrix.length ? avecPrix.some((x) => Number(x.prix_client) > Number(x.prix)) : gerant.formule === "actif";
  const [filtre, setFiltre] = useState("Toutes");
  const [filtreSous, setFiltreSous] = useState("Toutes");
  const [recherche, setRecherche] = useState("");
  const [feuille, setFeuille] = useState(null); // null | {} (nouveau) | plat (modification)
  const [erreur, setErreur] = useState("");

  const sections = useMemo(() => structureMenu(menu, true), [menu]);
  const filtreEff = sections.some((x) => x.nom === filtre) ? filtre : "Toutes";

  // Les plats déjà créés avec un petit stock (hors boissons) passent en stock illimité, une seule fois.
  useEffect(() => {
    const aCorriger = menu.filter((p) => !estBoisson(p.categorie) && Number(p.stock) < 100000);
    if (!aCorriger.length) return undefined;
    let annule = false;
    (async () => {
      for (const p of aCorriger) {
        try {
          const d = await appel(`${API}/api/stock/${p.id}`, { method: "PUT", body: JSON.stringify({ stock: STOCK_ILLIMITE }) });
          if (annule) return;
          setMenu((m) => m.map((x) => (x.id === p.id ? { ...x, ...d } : x)));
        } catch { /* poste sans droit sur le stock : sans importance */ }
      }
    })();
    return () => { annule = true; };
  }, [menu.length, gerant.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sousDeFiltre = (sections.find((x) => x.nom === filtreEff) || { sous: [] }).sous;
  const plats = menu.filter((p) => {
    const { section, sous } = separerCategorie(p.categorie);
    return (filtreEff === "Toutes" || section === filtreEff) && (filtreSous === "Toutes" || sous === filtreSous)
      && (!recherche.trim() || (p.nom || "").toLowerCase().includes(recherche.trim().toLowerCase()));
  });

  const basculer = async (p) => {
    setErreur("");
    try {
      const data = await appel(`${API}/api/menu/${p.id}`, { method: "PUT", body: JSON.stringify({ disponible: p.disponible === false }) });
      setMenu((m) => m.map((x) => (x.id === data.id ? data : x)));
    } catch (e) { setErreur(e.message); }
  };

  return (
    <div className="lg-pile">
      <div className="lg-titre-ligne">
        <div><h1 className="lg-titre lg-h1">Menu</h1><div className="lg-legende">{menu.length} plat{menu.length > 1 ? "s" : ""}</div></div>
        <button className="lg-btn lg-btn-orange" onClick={() => setFeuille({})}><Ico nom="plus" taille={18} /> Ajouter</button>
      </div>
      <div className="lg-recherche"><Ico nom="recherche" taille={18} /><input type="search" placeholder="Rechercher un plat" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher dans le menu" /></div>
      {sections.length > 1 && (
        <div className="lg-chips" role="group" aria-label="Sections">
          {["Toutes", ...sections.map((x) => x.nom)].map((c) => <button key={c} className="lg-chip" aria-pressed={filtreEff === c} onClick={() => { setFiltre(c); setFiltreSous("Toutes"); }}>{c}</button>)}
        </div>
      )}
      {sousDeFiltre.length > 0 && (
        <div className="lg-chips" role="group" aria-label="Catégories de la section">
          {["Toutes", ...sousDeFiltre].map((c) => <button key={c} className="lg-chip" aria-pressed={filtreSous === c} onClick={() => setFiltreSous(c)}>{c}</button>)}
        </div>
      )}
      {erreur && <div className="lg-bandeau" role="alert"><Ico nom="alerte" taille={18} /> {erreur}</div>}

      {plats.length === 0 ? (
        <div className="lg-vide"><Ico nom="couverts" taille={32} /><div>{menu.length === 0 ? "Votre menu est vide. Ajoutez votre premier plat." : "Aucun plat trouvé."}</div></div>
      ) : (
        <div className="lg-grille">
          {plats.map((p) => {
            const boisson = estBoisson(p.categorie);
            const epuise = boisson && p.stock <= 0;
            const bas = boisson && !epuise && typeof p.seuil_alerte === "number" && p.seuil_alerte > 0 && p.stock <= p.seuil_alerte;
            return (
              <article className="lg-plat" key={p.id} data-indispo={p.disponible === false || epuise}>
                <button className="lg-plat-photo lg-plat-bouton" onClick={() => setFeuille(p)} aria-label={`Modifier ${p.nom}`}>
                  {p.image_url ? <img src={p.image_url} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : <span className="lg-plat-vide"><Ico nom="couverts" taille={44} /></span>}
                  <div className="lg-plat-badges">
                    {p.disponible === false && <span className="lg-badge lg-badge-rouge">Masqué</span>}
                    {epuise && <span className="lg-badge lg-badge-rouge">Épuisé</span>}
                    {bas && <span className="lg-badge lg-badge-orange">Plus que {p.stock}</span>}
                  </div>
                  <span className="lg-plat-edit"><Ico nom="crayon" taille={16} /></span>
                </button>
                <div className="lg-plat-corps">
                  <h3 className="lg-plat-nom">{p.nom}</h3>
                  <span className="lg-plat-cat">{(() => { const { section, sous } = separerCategorie(p.categorie); return sous ? `${section} · ${sous}` : section; })()}{boisson ? ` · ${p.stock} en stock` : ""}</span>
                  {Array.isArray(p.accompagnements) && p.accompagnements.length > 0 && <span className="lg-legende">Avec : {p.accompagnements.join(", ")}</span>}
                  <div className="lg-prix">{fcfa(p.prix)}<small>FCFA</small></div>
                  <div className="lg-ligne-inter" style={{ marginTop: 8 }}>
                    <span className="lg-legende">Disponible</span>
                    <Interrupteur actif={p.disponible !== false} onChange={() => basculer(p)} label={`Disponibilité de ${p.nom}`} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {feuille && (
        <FormulairePlat
          initial={feuille.id ? feuille : null}
          accompDefaut={[...menu].reverse().map((p) => p.accompagnements).find((a) => Array.isArray(a) && a.length > 0) || []}
          defaut={{ section: filtreEff !== "Toutes" ? filtreEff : undefined, sous: filtreEff !== "Toutes" && filtreSous !== "Toutes" ? filtreSous : "" }}
          gerantId={gerant.id}
          sections={sections}
          actif={actif}
          onFermer={() => setFeuille(null)}
          onEnregistre={(data, edition) => { setMenu((m) => (edition ? m.map((x) => (x.id === data.id ? data : x)) : [...m, data])); setFeuille(null); }}
          onRetire={(id) => { setMenu((m) => m.filter((x) => x.id !== id)); setFeuille(null); }}
        />
      )}
    </div>
  );
}
