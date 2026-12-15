// Choix d'accompagnement du client (riz, plantain…), gardés le temps de la commande.
// Un choix par exemplaire commandé : 2 poulets panés peuvent avoir 2 accompagnements différents.
const choix = new Map(); // id du plat -> tableau des choix (un par exemplaire)

export const accompagnements = {
  lire: (id) => choix.get(id) || [],
  definir(id, indice, valeur) {
    const t = [...(choix.get(id) || [])];
    t[indice] = valeur;
    choix.set(id, t);
  },
  vider: () => choix.clear(),
  // Transforme les lignes du panier : une ligne par plat et par accompagnement choisi.
  appliquer(items) {
    if (!Array.isArray(items)) return items;
    const sortie = [];
    for (const it of items) {
      const c = choix.get(it && it.id);
      if (!c || !c.some(Boolean)) { sortie.push(it); continue; }
      const groupes = new Map();
      for (let i = 0; i < (Number(it.qte) || 0); i++) groupes.set(c[i] || "", (groupes.get(c[i] || "") || 0) + 1);
      for (const [acc, qte] of groupes) sortie.push({ ...it, qte, ...(acc ? { accompagnement: acc } : {}) });
    }
    return sortie;
  },
};
