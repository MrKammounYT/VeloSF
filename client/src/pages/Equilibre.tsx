import { Link } from 'react-router-dom';
import { api, type Station } from '../api';
import { StationIllustration } from '../composants/Illustrations';
import { Alerte, BoutonExport, ChipStation, EnTete, Stat, exporterCSV, useDonnees } from '../composants/commun';

interface Reponse {
  stations: Station[];
  suggestions: { de: string; vers: string | null }[];
  mouvements: { id: number; nom: string; departs: number; arrivees: number }[];
  desequilibre: boolean;
  compteurs: { pleines: number; vides: number; equilibrees: number };
  seuils: { vide: number; pleine: number };
}
const useEquilibre = () => useDonnees(() => api.get<Reponse>('/equilibre'));

/** Écran 09 – CU10 équilibre des stations. */
export function Equilibre() {
  const { donnees: d, erreur } = useEquilibre();
  if (erreur) return <Alerte>{erreur}</Alerte>;
  return (
    <>
      <EnTete titre="Équilibre des stations" sousTitre="Stations pleines, vides et à rééquilibrer"
        actions={<Link to="/mouvements" className="btn">Voir les mouvements</Link>} />
      <div className="g3">
        <Stat libelle="Stations pleines" valeur={d?.compteurs.pleines ?? '…'} />
        <Stat libelle="Stations vides" valeur={d?.compteurs.vides ?? '…'} />
        <Stat libelle="Équilibrées" valeur={d?.compteurs.equilibrees ?? '…'} />
      </div>
      <div className="g21">
        <div className="g3">
          {d?.stations.map((s) => {
            const horsService = s.nb_velos - s.velos_disponibles;
            return (
              <div className="tc" key={s.id}>
                <div className="im">
                  <StationIllustration capacite={s.capacite} velos={s.nb_velos} disponibles={s.velos_disponibles} nom={s.nom} />
                  <ChipStation statut={s.statut} />
                </div>
                <div className="bt">
                  <b>{s.nom}</b>
                  <span className="mut">{s.nb_velos}/{s.capacite} vélos · {s.occupation} %{horsService ? ` · ${horsService} en panne` : ''}</span>
                </div>
              </div>
            );
          })}
        </div>
        <section className="card">
          <h3>À rééquilibrer</h3>
          {d && !d.desequilibre && <span className="mut">Aucune station déséquilibrée.</span>}
          {d?.suggestions.map((s, i) => (
            <div className="li" key={i}><span className="n">{i + 1}</span>{s.de}{s.vers ? ` → ${s.vers}` : ' · à délester'}</div>
          ))}
          <Link to="/itineraires?nouveau=1" className="btn p" aria-disabled={d ? !d.desequilibre : true}>Préparer un itinéraire</Link>
          {d && (
            <span className="mut">
              « Vide » sous {Math.round(d.seuils.vide * 100)} % d’occupation, « Pleine » à {Math.round(d.seuils.pleine * 100)} %. Pastille bleue : vélo disponible · ambre : en panne · anneau : place libre
            </span>
          )}
        </section>
      </div>
    </>
  );
}

/** CU10 – mouvements de location des 7 derniers jours (séparé de l'écran 09). */
export function Mouvements() {
  const { donnees: d, erreur } = useEquilibre();
  if (erreur) return <Alerte>{erreur}</Alerte>;
  const mvts = d?.mouvements ?? [];
  const departs = mvts.reduce((t, m) => t + m.departs, 0);
  const arrivees = mvts.reduce((t, m) => t + m.arrivees, 0);
  const max = Math.max(1, ...mvts.flatMap((m) => [m.departs, m.arrivees]));
  return (
    <>
      <EnTete titre="Mouvements de location" sousTitre="Départs et arrivées par station sur les 7 derniers jours"
        actions={<Link to="/equilibre" className="btn">Voir l’équilibre</Link>} />
      <div className="g3">
        <Stat libelle="Départs · 7 jours" valeur={d ? departs : '…'} icone="velo" />
        <Stat libelle="Arrivées · 7 jours" valeur={d ? arrivees : '…'} icone="retour" />
        <Stat libelle="Stations qui se vident" valeur={d ? mvts.filter((m) => m.arrivees < m.departs).length : '…'} icone="alerte" />
      </div>
      <section className="card">
        <div className="tbar">
          <span className="mut">Solde positif : la station se remplit ; négatif : elle se vide.</span>
          <span className="sp" />
          <BoutonExport onClick={() => exporterCSV('mouvements.csv', ['Station', 'Départs', 'Arrivées', 'Solde'],
            mvts.map((m) => [m.nom, m.departs, m.arrivees, m.arrivees - m.departs]))} />
        </div>
        <table>
          <thead><tr><th>Station</th><th>Départs</th><th>Arrivées</th><th style={{ width: '32%' }}>Répartition</th><th>Solde</th></tr></thead>
          <tbody>
            {mvts.map((m) => {
              const solde = m.arrivees - m.departs;
              return (
                <tr key={m.id}>
                  <td className="nm">{m.nom}</td><td>{m.departs}</td><td>{m.arrivees}</td>
                  <td>
                    <div className="col" style={{ gap: 4 }} aria-hidden="true">
                      <div className="bar"><i style={{ width: `${(m.departs / max) * 100}%`, background: 'var(--ink)' }} /></div>
                      <div className="bar"><i style={{ width: `${(m.arrivees / max) * 100}%`, background: 'var(--accent)' }} /></div>
                    </div>
                  </td>
                  <td><span className={`pc ${solde > 0 ? 'warn' : solde < 0 ? 'bad' : 'ok'}`}>{solde > 0 ? `+${solde}` : solde}</span></td>
                </tr>
              );
            })}
            {d && mvts.length === 0 && <tr><td colSpan={5} className="vide">Aucun mouvement sur la période.</td></tr>}
          </tbody>
        </table>
        <span className="mut">Barre foncée : départs · barre bleue : arrivées</span>
      </section>
    </>
  );
}
