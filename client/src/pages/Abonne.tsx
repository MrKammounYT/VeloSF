import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, type StationLocation, type VeloSimple } from '../api';
import { Icone } from '../icones';
import {
  Alerte, Champ, Docks, EnTete, Filtre, Pagination, Parcours, Recherche, heure, norm, useDonnees, usePagination,
} from '../composants/commun';
import { VeloIllustration } from '../composants/Illustrations';
import { useRafraichirResume } from '../composants/Coquille';

interface Etat {
  numero_carte: string;
  location: null | { id: number; velo_id: number; numero_serie: string; type: string; couleur: string; station_depart: string; station_depart_id: number; debut: string };
}
const useEtat = () => useDonnees(() => api.get<Etat>('/abonne/etat'));
const useStations = () => useDonnees(() => api.get<{ stations: StationLocation[] }>('/stations-location'));

/**
 * Parcours guidé CU5 / CU7. L'abonné s'est déjà identifié à la connexion (carte + code secret, CU12) :
 * pas de seconde saisie. Les étapes s'enchaînent sans pouvoir être sautées.
 */
const ETAPES = ['Choisir un vélo', 'Location en cours', 'Restitution'];

/** Entrée du menu « Louer un vélo » : ouvre l'étape en cours. */
export function AbonneLocation() {
  const { donnees } = useEtat();
  if (!donnees) return <div className="chargement">Chargement…</div>;
  return <Navigate to={donnees.location ? '/abonne/confirmation' : '/abonne/velos'} replace />;
}

/** Écran 13 – CU5 étape 1 : choix de la station de départ et d'un vélo disponible. */
export function AbonneVelos() {
  const navigate = useNavigate();
  const rafraichirResume = useRafraichirResume();
  const { donnees: etat } = useEtat();
  const { donnees: st } = useStations();
  const [station, setStation] = useState('');
  const { donnees: velos, recharger } = useDonnees(
    () => (station ? api.get<{ velos: VeloSimple[] }>(`/location/velos?station_id=${station}`) : Promise.resolve({ velos: [] })), [station]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('tous');
  const [msg, setMsg] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<number | null>(null);

  useEffect(() => {
    if (st && !station) setStation(String((st.stations.find((s) => s.velos_disponibles > 0) ?? st.stations[0])?.id ?? ''));
  }, [st, station]);

  const lignes = useMemo(() => (velos?.velos ?? []).filter((v) =>
    (!q || norm(v.numero_serie).includes(norm(q)) || norm(v.couleur).includes(norm(q))) && (type === 'tous' || v.type === type)), [velos, q, type]);
  const pag = usePagination(lignes, 6);

  // Une location est déjà en cours (H9 : une seule à la fois) : on reste sur l'étape suivante
  if (etat?.location) return <Navigate to="/abonne/confirmation" replace />;

  const choisir = async (v: VeloSimple) => {
    setMsg(null);
    setEnvoi(v.id);
    try {
      await api.post('/abonne/locations', { velo_id: v.id });
      rafraichirResume();
      navigate('/abonne/confirmation');
    } catch (e) {
      setMsg((e as Error).message);
      recharger();
    } finally {
      setEnvoi(null);
    }
  };

  const types = [...new Set((velos?.velos ?? []).map((v) => v.type))];
  return (
    <>
      <EnTete titre="Louer un vélo" sousTitre="Choisissez votre station de départ puis un vélo disponible" />
      <Parcours etapes={ETAPES} active={1} />
      <Alerte onFermer={() => setMsg(null)}>{msg}</Alerte>
      <div className="g21">
        <section className="card">
          <h3>Vélos disponibles</h3>
          <Champ libelle="Station de départ">
            <span className="in"><select value={station} onChange={(e) => setStation(e.target.value)}>
              {st?.stations.map((s) => <option key={s.id} value={s.id}>{s.nom} — {s.velos_disponibles} vélo(s) disponible(s)</option>)}
            </select></span>
          </Champ>
          <div className="tbar">
            <Recherche valeur={q} onChange={setQ} placeholder="Rechercher un vélo…" />
            <Filtre libelle="Type" valeur={type} onChange={setType} options={[['tous', 'Tous les types'], ...types.map((t) => [t, t] as [string, string])]} />
          </div>
          <table>
            <thead><tr><th>N° de série</th><th>Type</th><th>Couleur</th><th>État</th><th></th></tr></thead>
            <tbody>
              {pag.visibles.map((v) => (
                <tr key={v.id}>
                  <td><VeloIllustration type={v.type} couleur={v.couleur} taille="s" /><span className="nm">{v.numero_serie}</span></td>
                  <td>{v.type}</td><td>{v.couleur}</td><td><span className="chip ok">OK</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="btn sm p" onClick={() => choisir(v)} disabled={envoi != null}>
                      {envoi === v.id ? 'Un instant…' : 'Choisir ce vélo'}
                    </button>
                  </td>
                </tr>
              ))}
              {velos && lignes.length === 0 && <tr><td colSpan={5} className="vide">Aucun vélo disponible dans cette station : choisissez une autre station.</td></tr>}
            </tbody>
          </table>
          <Pagination {...pag} />
        </section>
        <section className="card">
          <h3>Votre carte</h3>
          <div className="big">{etat?.numero_carte ?? '…'}</div>
          <div className="mut">Vous êtes identifié avec cette carte d’abonné. Le vélo choisi vous est attribué jusqu’à sa restitution.</div>
          <Link to="/abonne/defectueux" className="btn danger" style={{ alignSelf: 'flex-start' }}><Icone nom="alerte" taille={15} />Signaler un vélo défectueux</Link>
        </section>
      </div>
    </>
  );
}

/** Écran 14 – CU5 étape 2 : location confirmée. */
export function AbonneConfirmation() {
  const { donnees: etat } = useEtat();
  if (!etat) return <div className="chargement">Chargement…</div>;
  const l = etat.location;
  if (!l) return <Navigate to="/abonne/velos" replace />;
  return (
    <>
      <EnTete titre="Location confirmée" sousTitre="Bon trajet" />
      <Parcours etapes={ETAPES} active={2} />
      <div className="g2">
        <section className="card">
          <h3>Votre location</h3>
          <div className="velo-scene"><VeloIllustration type={l.type} couleur={l.couleur} taille="l" /></div>
          <div className="recap">
            <div><span>Vélo</span><b>{l.numero_serie} · {l.type} · {l.couleur}</b></div>
            <div><span>Départ</span><b>{l.station_depart}</b></div>
            <div><span>Heure de départ</span><b>{heure(l.debut)}</b></div>
          </div>
          <span className="chip ok" style={{ alignSelf: 'flex-start' }}>Location en cours</span>
        </section>
        <section className="card">
          <h3>Arrivé à destination ?</h3>
          <div className="mut">Restituez le vélo dans une station proche de votre destination ayant une place libre.</div>
          <div className="btns">
            <Link to="/abonne/restitution" className="btn p">Restituer le vélo</Link>
            <Link to="/abonne/defectueux" className="btn danger">Le vélo est défectueux</Link>
          </div>
        </section>
      </div>
    </>
  );
}

/** Écran 15 – CU7 étape 3 : restitution (abonné). */
export function AbonneRestitution() {
  const rafraichirResume = useRafraichirResume();
  const { donnees: etat } = useEtat();
  const { donnees: st, recharger } = useStations();
  const [choix, setChoix] = useState<number | null>(null);
  const [bonEtat, setBonEtat] = useState(true);
  const [probleme, setProbleme] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [fini, setFini] = useState<{ station: string; reclamation: boolean } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const stations = useMemo(() => [...(st?.stations ?? [])].sort((a, b) => b.places_libres - a.places_libres), [st]);
  const pag = usePagination(stations, 6);

  if (!etat) return <div className="chargement">Chargement…</div>;
  if (!etat.location && !fini) return <Navigate to="/abonne/velos" replace />;

  const valider = async () => {
    setMsg(null);
    if (!choix) return setMsg('Choisissez une station d’arrivée.');
    setEnvoi(true);
    try {
      const r = await api.post<{ reclamation: boolean }>('/abonne/restitution', { station_id: choix, bon_etat: bonEtat, probleme });
      setFini({ station: stations.find((s) => s.id === choix)?.nom ?? '', reclamation: r.reclamation });
      rafraichirResume();
      recharger();
    } catch (e) {
      setMsg((e as Error).message);
      recharger();
    } finally {
      setEnvoi(false);
    }
  };

  if (fini) {
    return (
      <>
        <EnTete titre="Vélo restitué" sousTitre="Merci d’avoir utilisé VéloSf" />
        <Parcours etapes={ETAPES} active={4} />
        <section className="card">
          <h3>Location terminée</h3>
          <Alerte type="ok">
            Vélo restitué à {fini.station}.{fini.reclamation ? ' Le problème signalé a été transmis au Responsable.' : ''}
          </Alerte>
          <Link to="/abonne/velos" className="btn p" style={{ alignSelf: 'flex-start' }}>Nouvelle location</Link>
        </section>
      </>
    );
  }

  return (
    <>
      <EnTete titre="Restituer le vélo" sousTitre="Choisissez la station d’arrivée et indiquez l’état du vélo" />
      <Parcours etapes={ETAPES} active={3} />
      <Alerte onFermer={() => setMsg(null)}>{msg}</Alerte>
      <div className="g21">
        <section className="card">
          <h3>1. Station d’arrivée</h3>
          <table>
            <thead><tr><th>Station</th><th>Places libres</th><th></th></tr></thead>
            <tbody>
              {pag.visibles.map((s) => (
                <tr key={s.id} className={choix === s.id ? 'sel' : ''}>
                  <td><span className="nm">{s.nom}</span></td>
                  <td><span className="occ"><Docks compact capacite={s.capacite} velos={s.nb_velos} disponibles={s.velos_disponibles} /><span className="mono">{s.places_libres}</span></span></td>
                  <td style={{ textAlign: 'right' }}>{s.places_libres > 0
                    ? (
                      <button type="button" className={`btn sm${choix === s.id ? ' p' : ''}`} aria-pressed={choix === s.id} onClick={() => setChoix(s.id)}>
                        {choix === s.id ? <><Icone nom="valide" taille={14} />Choisie</> : 'Choisir'}
                      </button>
                    )
                    : <span className="chip warn">Pleine</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...pag} />
        </section>
        <section className="card">
          <h3>2. État du vélo</h3>
          <label className="chk"><input type="checkbox" checked={bonEtat} onChange={(e) => setBonEtat(e.target.checked)} /> Le vélo est en bon état</label>
          {!bonEtat && (
            <label className="f">Problème constaté<textarea value={probleme} onChange={(e) => setProbleme(e.target.value)} placeholder="Ex. : frein inefficace" /></label>
          )}
          <div className="recap">
            <div><span>Vélo</span><b>{etat.location?.numero_serie}</b></div>
            <div><span>Station d’arrivée</span><b>{stations.find((s) => s.id === choix)?.nom ?? 'à choisir'}</b></div>
          </div>
          <button type="button" className="btn p" onClick={valider} disabled={!choix || envoi}>{envoi ? 'Restitution…' : 'Valider la restitution'}</button>
        </section>
      </div>
    </>
  );
}

/** CU5 scénario alternatif (H8) – signaler un vélo défectueux, accessible depuis le menu. */
export function AbonneDefectueux() {
  const navigate = useNavigate();
  const rafraichirResume = useRafraichirResume();
  const { donnees: etat, recharger: rechargerEtat } = useEtat();
  const { donnees: st } = useStations();
  const [station, setStation] = useState('');
  const { donnees: velos, recharger } = useDonnees(
    () => (station ? api.get<{ velos: VeloSimple[] }>(`/location/velos?station_id=${station}`) : Promise.resolve({ velos: [] })), [station]);
  const [velo, setVelo] = useState('');
  const [diag, setDiag] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<{ serie: string; etaitLoue: boolean } | null>(null);

  const enCours = etat?.location ?? null;
  useEffect(() => { if (enCours) setVelo(String(enCours.velo_id)); }, [enCours]);
  useEffect(() => {
    if (st && !station) setStation(String((st.stations.find((s) => s.velos_disponibles > 0) ?? st.stations[0])?.id ?? ''));
  }, [st, station]);
  useEffect(() => { if (!enCours && velos) setVelo(String(velos.velos[0]?.id ?? '')); }, [velos, enCours]);

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (!velo) return setErreur('Choisissez le vélo concerné.');
    try {
      await api.post('/abonne/signaler', { velo_id: Number(velo), diagnostic: diag });
      const etaitLoue = !!enCours && String(enCours.velo_id) === velo;
      const serie = etaitLoue ? enCours!.numero_serie : velos?.velos.find((v) => String(v.id) === velo)?.numero_serie ?? '';
      setFait({ serie, etaitLoue });
      setDiag('');
      rafraichirResume();
      rechargerEtat();
      recharger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  };

  return (
    <>
      <EnTete titre="Vélo défectueux" sousTitre="Signalez un vélo en mauvais état : il est retiré de la location et le Responsable est prévenu" />
      {fait ? (
        <section className="card">
          <h3>Merci pour votre signalement</h3>
          <Alerte type="ok">
            Le vélo {fait.serie} est signalé défectueux et retiré de la location.
            {fait.etaitLoue ? ' Votre location est clôturée : vous pouvez prendre un autre vélo.' : ''}
          </Alerte>
          <div className="btns">
            <button type="button" className="btn p" onClick={() => navigate('/abonne/location')}>{fait.etaitLoue ? 'Choisir un autre vélo' : 'Louer un vélo'}</button>
            <button type="button" className="btn" onClick={() => setFait(null)}>Signaler un autre vélo</button>
          </div>
        </section>
      ) : (
        <div className="g21">
          <form className="card" onSubmit={envoyer} noValidate>
            <h3>Quel vélo pose problème ?</h3>
            {enCours && <div className="velo-scene"><VeloIllustration type={enCours.type} couleur={enCours.couleur} taille="m" /></div>}
            {enCours ? (
              <div className="recap">
                <div><span>Votre vélo en location</span><b>{enCours.numero_serie} · {enCours.type} · {enCours.couleur}</b></div>
                <div><span>Pris à</span><b>{enCours.station_depart} à {heure(enCours.debut)}</b></div>
              </div>
            ) : (
              <div className="g2">
                <Champ libelle="Station">
                  <span className="in"><select value={station} onChange={(e) => setStation(e.target.value)}>
                    {st?.stations.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                  </select></span>
                </Champ>
                <Champ libelle="Vélo">
                  <span className="in"><select value={velo} onChange={(e) => setVelo(e.target.value)}>
                    {velos?.velos.length === 0 && <option value="">Aucun vélo disponible ici</option>}
                    {velos?.velos.map((v) => <option key={v.id} value={v.id}>{v.numero_serie} · {v.type} · {v.couleur}</option>)}
                  </select></span>
                </Champ>
              </div>
            )}
            <label className="f">Problème constaté<textarea value={diag} onChange={(e) => setDiag(e.target.value)} placeholder="Ex. : pneu dégonflé, frein inefficace…" /></label>
            <Alerte>{erreur}</Alerte>
            <div className="btns">
              <button type="submit" className="btn p" disabled={!velo}>{enCours ? 'Signaler et rendre le vélo' : 'Signaler le vélo'}</button>
            </div>
          </form>
          <section className="card">
            <h3>Que se passe-t-il ensuite ?</h3>
            <ol className="col" style={{ margin: 0, paddingLeft: 18, gap: 8 }}>
              {enCours && <li>Votre location est clôturée et le vélo reste dans sa station de départ.</li>}
              <li>Le vélo n’est plus proposé à la location.</li>
              <li>Une réclamation est transmise au Responsable, qui planifie la réparation.</li>
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
