import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Ico from "./IconeGerant";
import { Champ, Interrupteur } from "./Champs";
import Profil from "./Profil";
import Appareils from "./Appareils";
// Fabrique l'image (PNG) d'un QR code de table : nom du restaurant, QR code, numéro de table.
async function imageQR(figure, table, nomResto) {
  const svg = figure.querySelector("svg").cloneNode(true);
  svg.setAttribute("width", "1024");
  svg.setAttribute("height", "1024");
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`; });
  const L = 1000, H = 1300;
  const c = document.createElement("canvas");
  c.width = L; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, L, H);
  x.fillStyle = "#111827"; x.textAlign = "center";
  let t = String(nomResto || "");
  x.font = "700 56px Arial, Helvetica, sans-serif";
  while (t.length > 3 && x.measureText(t).width > L - 80) t = t.slice(0, -2);
  x.fillText(t, L / 2, 110);
  x.drawImage(img, 100, 170, 800, 800);
  x.font = "800 96px Arial, Helvetica, sans-serif";
  x.fillText(`Table ${table}`, L / 2, 1100);
  x.fillStyle = "#6b7280"; x.font = "500 40px Arial, Helvetica, sans-serif";
  x.fillText("Scannez pour commander", L / 2, 1180);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  if (!blob) throw new Error("image");
  return new File([blob], `QR-table-${table}.png`, { type: "image/png" });
}
function telecharger(fichier) {
  const url = URL.createObjectURL(fichier);
  const a = document.createElement("a");
  a.href = url; a.download = fichier.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
// Sur téléphone : ouvre le partage (WhatsApp, email…). Sinon : enregistre les images.
async function partagerOuTelecharger(fichiers, titre) {
  if (navigator.canShare && navigator.canShare({ files: fichiers })) {
    try { await navigator.share({ files: fichiers, title: titre }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  for (const f of fichiers) { telecharger(f); await new Promise((r) => setTimeout(r, 400)); }
}

export default function Reglages({ gerant, recrutement, setRecrutement, sauvegarderRecrutement, codeCuisine, nouveauCodeCuisine, setNouveauCodeCuisine, sauvegarderCodeCuisine, nbTables, setNbTables, lienQR, onQuitter, onEquipe, onFinances }) {
  const [occupeQR, setOccupeQR] = useState(false);
  const nomResto = gerant && gerant.nom;
  const exporterQR = async (tables, bouton) => {
    if (occupeQR) return;
    setOccupeQR(true);
    try {
      const fichiers = [];
      for (const t of tables) fichiers.push(await imageQR(document.getElementById(`qr-table-${t}`), t, nomResto));
      await partagerOuTelecharger(fichiers, bouton);
    } catch { alert("Impossible de préparer les QR codes. Réessayez, ou faites une capture d'écran."); }
    setOccupeQR(false);
  };

  return (
    <div className="lg-pile">
      <h1 className="lg-titre lg-h1">Réglages</h1>
      {onFinances && (
        <button type="button" className="lg-reglage-equipe" onClick={onFinances}>
          <span><strong>Finances</strong><small>Commissions, semaine en cours et règlements</small></span>
          <Ico nom="suivant" taille={20} />
        </button>
      )}
      {onEquipe && (
        <button type="button" className="lg-reglage-equipe" onClick={onEquipe}>
          <span><strong>Équipe et recrutement</strong><small>Comptes du personnel, droits par poste, candidatures</small></span>
          <Ico nom="suivant" taille={20} />
        </button>
      )}

      <Profil gerant={gerant} />

      <section className="lg-bloc">
        <h2 className="lg-bloc-titre"><Ico nom="flamme" taille={18} /> Accès cuisine</h2>
        <p className="lg-legende" style={{ marginBottom: 12 }}>Ce code permet à votre cuisinier d'ouvrir uniquement la vue cuisine, sans voir vos chiffres.</p>
        <div className="lg-codes">
          <div><span className="lg-legende">Code restaurant</span><strong className="lg-code">{gerant && gerant.code_unique}</strong></div>
          <div>
            <span className="lg-legende">Code cuisine</span>
            <strong className="lg-code">{codeCuisine ? "Défini" : "Non défini"}</strong>
            {codeCuisine && <span className="lg-legende">Le code est protégé : pour le changer, saisissez-en un nouveau ci-dessous.</span>}
          </div>
        </div>
        <Champ label="Nouveau code cuisine" aide="4 caractères minimum.">
          <input className="lg-input" value={nouveauCodeCuisine} onChange={(e) => setNouveauCodeCuisine(e.target.value)} placeholder="Ex : 4321" />
        </Champ>
        <button className="lg-btn lg-btn-nuit lg-pleine" style={{ marginTop: 12 }} onClick={sauvegarderCodeCuisine}>Enregistrer le code</button>
      </section>

      <section className="lg-bloc">
        <h2 className="lg-bloc-titre"><Ico nom="mallette" taille={18} /> Recrutement</h2>
        <div className="lg-ligne-inter">
          <span><strong>Afficher « Nous recrutons »</strong><span className="lg-champ-aide">Visible par vos clients sur le menu.</span></span>
          <Interrupteur actif={Boolean(recrutement.actif)} onChange={(v) => setRecrutement({ ...recrutement, actif: v })} label="Recrutement actif" />
        </div>
        {recrutement.actif && (
          <div className="lg-form" style={{ marginTop: 14 }}>
            <Champ label="Poste recherché"><input className="lg-input" value={recrutement.poste || ""} onChange={(e) => setRecrutement({ ...recrutement, poste: e.target.value })} placeholder="Ex : Serveur, cuisinier…" /></Champ>
            <Champ label="Contact"><input className="lg-input" value={recrutement.contact || ""} onChange={(e) => setRecrutement({ ...recrutement, contact: e.target.value })} placeholder="Téléphone ou email" /></Champ>
            <Champ label="Conditions"><textarea className="lg-input lg-zone" rows={3} value={recrutement.conditions || ""} onChange={(e) => setRecrutement({ ...recrutement, conditions: e.target.value })} placeholder="Expérience, horaires, salaire…" /></Champ>
          </div>
        )}
        <button className="lg-btn lg-btn-nuit lg-pleine" style={{ marginTop: 14 }} onClick={sauvegarderRecrutement}>Enregistrer</button>
      </section>

      <section className="lg-bloc">
        <h2 className="lg-bloc-titre"><Ico nom="qr" taille={18} /> QR codes des tables</h2>
        <div className="lg-pas-tables">
          <span>Nombre de tables</span>
          <div className="lg-pas lg-pas-clair" role="group" aria-label="Nombre de tables">
            <button onClick={() => setNbTables((n) => Math.max(1, n - 1))} aria-label="Une table de moins"><Ico nom="moins" taille={18} /></button>
            <span>{nbTables}</span>
            <button onClick={() => setNbTables((n) => Math.min(100, n + 1))} aria-label="Une table de plus"><Ico nom="plus" taille={18} /></button>
          </div>
        </div>
        <div className="lg-qr-grille">
          {Array.from({ length: nbTables }, (_, i) => i + 1).map((t) => (
            <figure className="lg-qr" key={t} id={`qr-table-${t}`}>
              <QRCodeSVG value={lienQR(t)} size={132} bgColor="#ffffff" fgColor="#111827" />
              <figcaption>Table {t}</figcaption>
              <button type="button" className="lg-btn lg-clair" style={{ marginTop: 8, minHeight: 40, fontSize: 13 }} disabled={occupeQR} onClick={() => exporterQR([t], `Table ${t}`)}>Enregistrer / envoyer</button>
            </figure>
          ))}
        </div>
        <button className="lg-btn lg-btn-nuit lg-pleine" style={{ marginTop: 14 }} disabled={occupeQR} onClick={() => exporterQR(Array.from({ length: nbTables }, (_, i) => i + 1), "QR codes des tables")}>{occupeQR ? "Préparation…" : "Envoyer / enregistrer tous les QR codes"}</button>
        <button className="lg-btn lg-pleine lg-clair" style={{ marginTop: 10 }} onClick={() => window.print()}><Ico nom="imprimante" taille={18} /> Imprimer les QR codes</button>
      </section>

      {gerant && !gerant.poste ? <Appareils /> : null}

      <button className="lg-btn lg-danger lg-pleine" onClick={onQuitter}><Ico nom="deconnexion" taille={18} /> Se déconnecter</button>
    </div>
  );
}
