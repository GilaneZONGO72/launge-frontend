import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const API = "https://launge-backend-production.up.railway.app";

async function appel(chemin, options) {
  const res = await fetch(`${API}${chemin}`, options && options.body
    ? { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } }
    : options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = new Error(data.error || "Une erreur est survenue.");
    e.statut = res.status;
    e.code = data.code;
    throw e;
  }
  return data;
}

// Double authentification de l'administrateur (application d'authentification + codes de secours).
export default function Securite({ requise, onQuitter, onActive }) {
  const [etat, setEtat] = useState(null); // { actif, codes_restants, obligatoire }
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [config, setConfig] = useState(null); // { secret, uri } pendant l'activation
  const [code, setCode] = useState("");
  const [codesSecours, setCodesSecours] = useState(null); // affichés une seule fois
  const [desactivation, setDesactivation] = useState(false);
  const [mdp, setMdp] = useState("");
  const [saisie2, setSaisie2] = useState("");

  const charger = useCallback(async () => {
    try { setEtat(await appel("/api/admin/2fa", { cache: "no-store" })); setErreur(""); }
    catch (e) { setErreur(e.message); }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const commencer = async () => {
    setOccupe(true); setErreur("");
    try { setConfig(await appel("/api/admin/2fa/initier", { method: "POST" })); setCode(""); }
    catch (e) { setErreur(e.message); }
    setOccupe(false);
  };

  const activer = async (ev) => {
    ev.preventDefault();
    if (occupe) return;
    setOccupe(true); setErreur("");
    try {
      const d = await appel("/api/admin/2fa/activer", { method: "POST", body: JSON.stringify({ code: code.trim() }) });
      setCodesSecours(d.codes_secours || []);
      setConfig(null); setCode("");
      await charger();
      if (onActive) onActive();
    } catch (e) { setErreur(e.message); }
    setOccupe(false);
  };

  const desactiver = async (ev) => {
    ev.preventDefault();
    if (occupe) return;
    setOccupe(true); setErreur("");
    try {
      const s = saisie2.trim();
      const corps = { mot_de_passe: mdp };
      if (/^\d{6}$/.test(s.replace(/\s/g, ""))) corps.code = s; else corps.code_secours = s;
      await appel("/api/admin/2fa/desactiver", { method: "POST", body: JSON.stringify(corps) });
      if (onQuitter) onQuitter(); // les sessions ont été coupées : reconnexion nécessaire
    } catch (e) { setErreur(e.message); setOccupe(false); }
  };

  return (
    <section className="lg-bloc" aria-labelledby="sec-titre">
      <h2 id="sec-titre" className="lg-bloc-titre">Double authentification</h2>
      {requise && <div className="lg-bandeau" role="alert">L'activation de la double authentification est obligatoire pour continuer.</div>}
      {erreur && <div className="lg-bandeau" role="alert">{erreur}</div>}

      {codesSecours && (
        <div role="status">
          <p><strong>Double authentification activée.</strong> Conservez ces codes de secours dans un endroit sûr : chacun ne sert qu'une fois si vous perdez votre téléphone. Ils ne seront plus affichés.</p>
          <pre data-testid="codes-secours" style={{ background: "#F7F6F2", padding: 12, borderRadius: 12, fontSize: 16, lineHeight: 1.8 }}>{codesSecours.join("\n")}</pre>
          <button type="button" className="lg-btn lg-btn-nuit" onClick={() => setCodesSecours(null)}>J'ai noté mes codes</button>
        </div>
      )}

      {!codesSecours && etat && !etat.actif && !config && (
        <>
          <p className="lg-legende">Protégez le compte administrateur : en plus du mot de passe, un code à 6 chiffres généré par une application (Google Authenticator, Microsoft Authenticator, Aegis…) sera demandé à chaque connexion.</p>
          <button type="button" className="lg-btn lg-btn-orange" disabled={occupe} onClick={commencer}>Activer la double authentification</button>
        </>
      )}

      {config && (
        <form onSubmit={activer} noValidate>
          <ol className="lg-legende" style={{ paddingLeft: 18 }}>
            <li>Ouvrez votre application d'authentification et ajoutez un compte en scannant ce code.</li>
            <li>Saisissez le code à 6 chiffres affiché pour confirmer.</li>
          </ol>
          <div style={{ background: "#fff", padding: 12, display: "inline-block", borderRadius: 12 }}><QRCodeSVG value={config.uri} size={184} /></div>
          <p className="lg-legende">Impossible de scanner ? Saisissez cette clé : <strong style={{ wordBreak: "break-all" }}>{config.secret}</strong></p>
          <div className="lg-champ">
            <label className="lg-champ-label" htmlFor="sec-code">Code à 6 chiffres</label>
            <input id="sec-code" className="lg-input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
          </div>
          <button type="submit" className="lg-btn lg-btn-orange" disabled={occupe}>{occupe ? "Vérification…" : "Confirmer et activer"}</button>
        </form>
      )}

      {etat && etat.actif && !codesSecours && (
        <>
          <p>La double authentification est <strong>active</strong>. Codes de secours restants : <strong>{etat.codes_restants}</strong>.</p>
          {!etat.obligatoire && !desactivation && (
            <button type="button" className="lg-btn lg-danger" onClick={() => setDesactivation(true)}>Désactiver</button>
          )}
          {etat.obligatoire && <p className="lg-legende">Elle est exigée par la configuration du serveur et ne peut pas être désactivée ici.</p>}
          {desactivation && (
            <form onSubmit={desactiver} noValidate style={{ marginTop: 12 }}>
              <p className="lg-legende">Pour désactiver, confirmez votre mot de passe et un code (application ou secours). Vous serez déconnecté.</p>
              <div className="lg-champ">
                <label className="lg-champ-label" htmlFor="sec-mdp">Mot de passe</label>
                <input id="sec-mdp" className="lg-input" type="password" autoComplete="current-password" value={mdp} onChange={(e) => setMdp(e.target.value)} />
              </div>
              <div className="lg-champ">
                <label className="lg-champ-label" htmlFor="sec-c2">Code de l'application ou code de secours</label>
                <input id="sec-c2" className="lg-input" autoComplete="one-time-code" value={saisie2} onChange={(e) => setSaisie2(e.target.value)} />
              </div>
              <button type="submit" className="lg-btn lg-danger" disabled={occupe}>Désactiver et me déconnecter</button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
