import { useState } from "react";
import "../design/tokens.css";
import "../restaurant/restaurant.css";
import "./stock.css";
import Ico from "./IconesStock";
import Niveaux from "./Niveaux";
import Inventaire from "./Inventaire";
import Historique from "./Historique";
import { estBoisson } from "../restaurant/calculs";

const ONGLETS = [
  { id: "niveaux", texte: "Niveaux" },
  { id: "inventaire", texte: "Inventaire" },
  { id: "historique", texte: "Historique" },
];

// Onglet Stock du gérant : niveaux et alertes, inventaires, historique des mouvements.
export default function EspaceStock({ gerant, menu, setMenu }) {
  const [onglet, setOnglet] = useState("niveaux");
  // Le stock ne concerne que les boissons : la nourriture n'est pas comptée.
  const boissons = (menu || []).filter((p) => estBoisson(p.categorie));
  const idsBoissons = new Set(boissons.map((p) => p.id));
  return (
    <div className="lg-pile">
      <div className="lg-titre-ligne"><div><h1 className="lg-titre lg-h1">Stock</h1><div className="lg-legende">Les boissons uniquement. Le stock baisse automatiquement à chaque commande.</div></div></div>
      <div className="lg-chips" role="tablist" aria-label="Sections du stock">
        {ONGLETS.map((o) => <button key={o.id} type="button" role="tab" className="lg-chip" aria-pressed={onglet === o.id} aria-selected={onglet === o.id} onClick={() => setOnglet(o.id)}>{o.texte}</button>)}
      </div>
      {onglet !== "historique" && boissons.length === 0 && <div className="lg-vide"><div>Le stock concerne uniquement les boissons. Ajoutez une boisson dans l'onglet Menu, section « Boissons », pour la suivre ici.</div></div>}
      {onglet === "niveaux" && boissons.length > 0 && <Niveaux menu={boissons} setMenu={setMenu} />}
      {onglet === "inventaire" && boissons.length > 0 && <Inventaire gerant={gerant} menu={boissons} setMenu={setMenu} />}
      {onglet === "historique" && <Historique gerant={gerant} ids={idsBoissons} />}
    </div>
  );
}
