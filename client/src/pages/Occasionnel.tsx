import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, ErreurApi, type StationLocation, type VeloSimple } from '../api';
import { Icone } from '../icones';
import {
  Alerte, Champ, Docks, EnTete, Pagination, Parcours, duree, heure, jjmmaaaa, montant, useDonnees, usePagination,
} from '../composants/commun';
import { VeloIllustration } from '../composants/Illustrations';
import { useRafraichirResume } from '../composants/Coquille';

interface EtatOcc {
  etape: {
    infos: boolean; paye: boolean;
    carte: { numero: string; valide_jusqu_a: string; restituee: number } | null;
    location: { statut: string; debut: string; numero_serie: string; type: string; couleur: string; station_depart: string } | null;
  };
  infos: { nom: string; prenom: string; piece_identite: string } | null;
  brouillon: { stationDestinationId?: number; dureeMin?: number };
}
const useEtatOcc = () => useDonnees(() => api.get<EtatOcc>('/occ/etat'));
const useStations = () => useDonnees(() => api.get<{ stations: StationLocation[] }>('/stations-location'));

// ---------- Parcours guidé CU6 : les étapes s'enchaînent dans l'ordre, sans saut possible.
const ETAPES_LOCATION = ['Vos informations', 'Paiement', 'Carte délivrée', 'Choix du vélo'];
type PageOcc = 'informations' | 'paiement' | 'carte' | 'velo';

/** Étape atteinte : 1 informations, 2 paiement, 3 carte délivrée (vélo à choisir), 5 vélo pris (parcours terminé). */
function etapeAtteinte(e: EtatOcc) {
  if (!e.etape.infos) return 1;
  if (!e.etape.paye) return 2;
  if (!e.etape.location) return 3;
  return 5;
}
const PAGE_DE_L_ETAPE: Record<number, PageOcc> = { 1: 'informations', 2: 'paiement', 3: 'carte', 5: 'velo' };
const PAGE_AUTORISEE: Record<PageOcc, (etape: number) => boolean> = {
  informations: (n) => n <= 2, // retour possible pour modifier tant que le paiement n'est pas fait
  paiement: (n) => n === 2,
  carte: (n) => n === 3,
  velo: (n) => n === 3 || n === 5,
};

/** Redirige vers l'étape en cours si la page demandée n'est pas encore (ou plus) accessible. */
function useGarde(page: PageOcc) {
  const occ = useEtatOcc();
  const n = occ.donnees ? etapeAtteinte(occ.donnees) : null;
  const redirection = n != null && !PAGE_AUTORISEE[page](n) ? <Navigate to={`/occasionnel/${PAGE_DE_L_ETAPE[n]}`} replace /> : null;
  return { ...occ, redirection };
}

/** Entrée du menu « Louer un vélo » : ouvre l'étape en cours. */
export function OccLocation() {
  const { donnees } = useEtatOcc();
  if (!donnees) return <div className="chargement">Chargement…</div>;
  return <Navigate to={`/occasionnel/${PAGE_DE_L_ETAPE[etapeAtteinte(donnees)]}`} replace />;
}

/** Écran 16 – CU6 étape 1 : identité (H10), station de destination et durée. */
export function OccInformations() {
  const navigate = useNavigate();
  const { donnees: etat, redirection } = useGarde('informations');
  const { donnees: st } = useStations();
  const [f, setF] = useState({ nom: '', prenom: '', type_piece: 'CIN', numero_piece: '', station_destination_id: '', duree: '' });
  const [msg, setMsg] = useState<{ texte: string; champ?: string } | null>(null);

  useEffect(() => {
    if (!etat) return;
    const [type, ...num] = (etat.infos?.piece_identite ?? '').split(' ');
    setF((x) => ({
      ...x,
      nom: etat.infos?.nom ?? x.nom, prenom: etat.infos?.prenom ?? x.prenom,
      type_piece: type === 'Passeport' ? 'Passeport' : 'CIN', numero_piece: num.join(' ') || x.numero_piece,
      station_destination_id: etat.brouillon.stationDestinationId ? String(etat.brouillon.stationDestinationId) : x.station_destination_id,
      duree: etat.brouillon.dureeMin ? duree(etat.brouillon.dureeMin) : x.duree,
    }));
  }, [etat]);
  useEffect(() => {
    if (st && !f.station_destination_id) setF((x) => ({ ...x, station_destination_id: String(st.stations.find((s) => s.places_libres > 0)?.id ?? '') }));
  }, [st, f.station_destination_id]);

  if (redirection) return redirection;

  const continuer = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.post('/occ/informations', { ...f, station_destination_id: Number(f.station_destination_id) });
      navigate('/occasionnel/paiement');
    } catch (err) {
      setMsg({ texte: (err as Error).message, champ: (err as ErreurApi).champ });
    }
  };

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const err = (c: string) => (msg?.champ === c ? msg.texte : null);
  return (
    <>
      <EnTete titre="Louer sans abonnement" sousTitre="Renseignez votre identité, votre destination et la durée souhaitée" />
      <Parcours etapes={ETAPES_LOCATION} active={1} />
      <div className="g21">
        <form className="card" onSubmit={continuer} noValidate>
          <h3>Vos informations</h3>
          <div className="g2">
            <Champ libelle="Nom" erreur={err('nom')}><span className="in"><input type="text" value={f.nom} onChange={set('nom')} /></span></Champ>
            <Champ libelle="Prénom" erreur={err('prenom')}><span className="in"><input type="text" value={f.prenom} onChange={set('prenom')} /></span></Champ>
          </div>
          <Champ libelle="Pièce d’identité" erreur={err('numero_piece') ?? err('type_piece')}>
            <span style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 8 }}>
              <span className="in"><select value={f.type_piece} onChange={set('type_piece')} aria-label="Type de pièce">
                <option value="CIN">CIN</option><option value="Passeport">Passeport</option>
              </select></span>
              <span className="in"><input type="text" value={f.numero_piece} onChange={set('numero_piece')} placeholder="N° de CIN ou passeport" aria-label="Numéro de pièce" /></span>
            </span>
          </Champ>
          <div className="g2">
            <Champ libelle="Station de destination" erreur={err('station_destination_id')}>
              <span className="in"><select value={f.station_destination_id} onChange={set('station_destination_id')}>
                {st?.stations.map((s) => <option key={s.id} value={s.id}>{s.nom}{s.places_libres === 0 ? ' (pleine)' : ''}</option>)}
              </select></span>
            </Champ>
            <Champ libelle="Durée d’utilisation" erreur={err('duree')} aide="Par exemple « 45 min », « 2 h » ou « 1h30 ».">
              <span className="in"><input type="text" value={f.duree} onChange={set('duree')} placeholder="Ex. : 2 h" /></span>
            </Champ>
          </div>
          {msg && !msg.champ && <Alerte>{msg.texte}</Alerte>}
          <div className="btns"><button type="submit" className="btn p">Continuer vers le paiement</button></div>
        </form>
        <section className="card">
          <h3>Comment ça marche ?</h3>
          <ol className="col" style={{ margin: 0, paddingLeft: 18, gap: 8 }}>
            <li>Vous indiquez qui vous êtes, où vous allez et pour combien de temps.</li>
            <li>Vous payez les frais d’utilisation et une caution.</li>
            <li>Vous recevez une carte courte durée.</li>
            <li>Vous choisissez un vélo dans votre station de départ.</li>
          </ol>
          <span className="mut">Au retour, rendez le vélo et la carte dans une station : la caution vous est remboursée.</span>
        </section>
      </div>
    </>
  );
}

interface Devis { frais: number | null; caution: number | null; total: number | null; devise: string; duree_min: number; destination: string; modes: Record<string, string>; paye: boolean }

/** Écran 17 – CU6 étape 2 : frais d'utilisation, caution, paiement (H11). */
export function OccPaiement() {
  const navigate = useNavigate();
  const { redirection } = useGarde('paiement');
  const { donnees: d, erreur } = useDonnees(() => api.get<Devis>('/occ/devis'));
  const [mode, setMode] = useState('carte_bancaire');
  const [msg, setMsg] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  if (redirection) return redirection;

  const payer = async () => {
    setMsg(null);
    setEnvoi(true);
    try {
      await api.post('/occ/paiement', { mode });
      navigate('/occasionnel/carte');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  };

  const tarifsDefinis = d != null && d.total != null;
  return (
    <>
      <EnTete titre="Paiement" sousTitre="Réglez les frais d’utilisation et la caution pour recevoir votre carte" />
      <Parcours etapes={ETAPES_LOCATION} active={2} />
      <Alerte type="warn">{erreur}</Alerte>
      {d && (
        <div className="g2">
          <section className="card">
            <h3>À payer</h3>
            <div className="recap">
              <div><span>Durée</span><b>{duree(d.duree_min)}</b></div>
              <div><span>Destination</span><b>{d.destination}</b></div>
              <div><span>Frais d’utilisation</span><b>{montant(d.frais, d.devise)}</b></div>
              <div><span>Caution (rendue au retour)</span><b>{montant(d.caution, d.devise)}</b></div>
              <div className="total"><span>Total</span><b>{montant(d.total, d.devise)}</b></div>
            </div>
            {!tarifsDefinis && (
              <Alerte type="info">
                Les tarifs et le montant de la caution n’ont pas encore été fixés par CycloSfaxcity : aucun montant n’est encaissé pour le moment.
              </Alerte>
            )}
          </section>
          <section className="card">
            <h3>Règlement</h3>
            <Champ libelle="Mode de paiement">
              <span className="in"><select value={mode} onChange={(e) => setMode(e.target.value)}>
                {Object.entries(d.modes).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></span>
            </Champ>
            <span className="mut">
              {mode === 'especes' ? 'Réglez en espèces à la borne.' : 'Présentez votre carte bancaire au terminal de la borne.'}
              {' '}La carte courte durée est délivrée dès que le paiement est accepté.
            </span>
            <Alerte>{msg}</Alerte>
            <div className="btns">
              <button type="button" className="btn p" onClick={payer} disabled={envoi}>
                {envoi ? 'Paiement…' : tarifsDefinis ? `Payer ${montant(d.total, d.devise)}` : 'Valider le paiement'}
              </button>
              <Link to="/occasionnel/informations" className="btn">Retour</Link>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

/** Écran 18 – CU6 étape 3 : carte courte durée délivrée. */
export function OccCarte() {
  const { donnees: etat, redirection } = useGarde('carte');
  if (redirection) return redirection;
  if (!etat?.etape.carte) return <div className="chargement">Chargement…</div>;
  const c = etat.etape.carte;
  return (
    <>
      <EnTete titre="Votre carte courte durée" sousTitre="Paiement accepté. Conservez cette carte : elle vous sera demandée au retour" />
      <Parcours etapes={ETAPES_LOCATION} active={3} />
      <div className="g2">
        <div className="sw carte-objet" aria-label={`Carte courte durée ${c.numero}`}>
          <div className="co-haut">
            <span className="co-marque"><Icone nom="velo" taille={18} />VéloSf</span>
            <span className="co-type">Courte durée</span>
          </div>
          <span className="co-puce" aria-hidden="true" />
          <div>
            <div className="co-l">N° de carte</div>
            <div className="co-num">{c.numero}</div>
          </div>
          <div className="co-bas">
            <span><span className="co-l">Valable jusqu’au</span>{jjmmaaaa(c.valide_jusqu_a)} · {heure(c.valide_jusqu_a)}</span>
            <span className="co-docks" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          </div>
        </div>
        <section className="card">
          <h3>Étape suivante</h3>
          <div className="mut">Choisissez un vélo disponible dans votre station de départ. Il sera associé à cette carte jusqu’à son retour.</div>
          <Link to="/occasionnel/velo" className="btn p" style={{ alignSelf: 'flex-start' }}>Choisir un vélo</Link>
        </section>
      </div>
    </>
  );
}

/** CU6 étape 4 – choix du vélo avec la carte courte durée (même présentation que l'écran 13). */
export function OccVelo() {
  const rafraichirResume = useRafraichirResume();
  const { donnees: etat, redirection, recharger: rechargerEtat } = useGarde('velo');
  const { donnees: st } = useStations();
  const [station, setStation] = useState('');
  const { donnees: velos, recharger } = useDonnees(
    () => (station ? api.get<{ velos: VeloSimple[] }>(`/location/velos?station_id=${station}`) : Promise.resolve({ velos: [] })), [station]);
  const [msg, setMsg] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<number | null>(null);
  const pag = usePagination(velos?.velos ?? [], 6);
  useEffect(() => {
    if (st && !station) setStation(String((st.stations.find((s) => s.velos_disponibles > 0) ?? st.stations[0])?.id ?? ''));
  }, [st, station]);

  if (redirection) return redirection;
  if (!etat) return <div className="chargement">Chargement…</div>;

  const choisir = async (v: VeloSimple) => {
    setMsg(null);
    setEnvoi(v.id);
    try {
      await api.post('/occ/location', { velo_id: v.id });
      rafraichirResume();
      await rechargerEtat();
    } catch (e) {
      setMsg((e as Error).message);
      recharger();
    } finally {
      setEnvoi(null);
    }
  };
  const nouvelle = async () => { await api.post('/occ/recommencer'); rechargerEtat(); };

  const loc = etat.etape.location;
  if (loc) {
    return (
      <>
        <EnTete titre="Bon trajet" sousTitre="Votre location est en cours" />
        <Parcours etapes={ETAPES_LOCATION} active={5} />
        <div className="g2">
          <section className="card">
            <h3>Votre location</h3>
            <div className="velo-scene"><VeloIllustration type={loc.type} couleur={loc.couleur} taille="l" /></div>
            <div className="recap">
              <div><span>Carte</span><b>{etat.etape.carte?.numero}</b></div>
              <div><span>Vélo</span><b>{loc.numero_serie} · {loc.type} · {loc.couleur}</b></div>
              <div><span>Départ</span><b>{loc.station_depart} à {heure(loc.debut)}</b></div>
            </div>
            <span className="chip ok" style={{ alignSelf: 'flex-start' }}>Location en cours</span>
          </section>
          <section className="card">
            <h3>À la fin du trajet</h3>
            <div className="mut">Rendez le vélo <b>et</b> la carte dans une station ayant une place libre : la caution vous est alors remboursée.</div>
            <div className="btns">
              <Link to="/occasionnel/restitution" className="btn p">Rendre le vélo</Link>
              <button type="button" className="btn" onClick={nouvelle}>Nouvelle location</button>
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <EnTete titre="Choisir un vélo" sousTitre="Choisissez votre station de départ puis un vélo disponible" />
      <Parcours etapes={ETAPES_LOCATION} active={4} />
      <Alerte onFermer={() => setMsg(null)}>{msg}</Alerte>
      <div className="g21">
        <section className="card">
          <h3>Vélos disponibles</h3>
          <Champ libelle="Station de départ">
            <span className="in"><select value={station} onChange={(e) => setStation(e.target.value)}>
              {st?.stations.map((s) => <option key={s.id} value={s.id}>{s.nom} — {s.velos_disponibles} vélo(s) disponible(s)</option>)}
            </select></span>
          </Champ>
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
              {velos && velos.velos.length === 0 && <tr><td colSpan={5} className="vide">Aucun vélo disponible dans cette station : choisissez une autre station.</td></tr>}
            </tbody>
          </table>
          <Pagination {...pag} />
        </section>
        <section className="card">
          <h3>Votre carte</h3>
          <div className="big">{etat.etape.carte?.numero ?? '—'}</div>
          <div className="mut">Le vélo choisi est associé à cette carte jusqu’à son retour.</div>
        </section>
      </div>
    </>
  );
}

interface Apercu {
  carte?: string; velo?: { numero_serie: string; type: string; couleur: string };
  debut?: string; duree_prevue_min?: number | null; frais?: number | null;
  station_depart?: string | null; station_destination?: string | null; station_destination_id?: number | null;
  caution: number | null; depassement_min: number; retenue: number | null; rembourse: number | null; devise: string; regle_definie: boolean;
}
const ETAPES_RETOUR = ['Votre carte', 'Station d’arrivée', 'Remboursement'];

/** Écran 19 – CU7 restitution (occasionnel) : retour du vélo et de la carte, remboursement de la caution. */
export function OccRestitution() {
  const rafraichirResume = useRafraichirResume();
  const { donnees: etat } = useEtatOcc();
  const { donnees: st, recharger } = useStations();
  const [etape, setEtape] = useState(1);
  const [numero, setNumero] = useState('');
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [station, setStation] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Apercu | null>(null);
  const [envoi, setEnvoi] = useState(false);

  // Carte délivrée dans cette session : pré-remplie
  useEffect(() => { if (etat?.etape.carte && !etat.etape.carte.restituee) setNumero((n) => n || etat.etape.carte!.numero); }, [etat]);

  const verifierCarte = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (!numero.trim()) return setErreur('Saisissez le numéro inscrit sur votre carte.');
    setEnvoi(true);
    try {
      const a = await api.get<Apercu>(`/occ/restitution/${encodeURIComponent(numero.trim())}`);
      setApercu(a);
      // Station de destination prévue présélectionnée si elle a une place libre
      const dest = st?.stations.find((s) => s.id === a.station_destination_id);
      setStation(dest && dest.places_libres > 0 ? dest.id : null);
      setEtape(2);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoi(false);
    }
  };

  const rendre = async () => {
    setErreur(null);
    setEnvoi(true);
    try {
      const r = await api.post<Apercu>('/occ/restitution', { numero_carte: numero, station_id: station });
      setResultat(r);
      setEtape(4);
      rafraichirResume();
    } catch (err) {
      setErreur((err as Error).message);
      recharger();
    } finally {
      setEnvoi(false);
    }
  };

  const recommencer = () => { setEtape(1); setNumero(''); setApercu(null); setStation(null); setResultat(null); setErreur(null); recharger(); };
  const a = resultat ?? apercu;
  const nomStation = st?.stations.find((s) => s.id === station)?.nom;
  const ligneDepassement = !a || a.depassement_min <= 0 ? 'Aucun'
    : `${duree(a.depassement_min)} de retard${a.retenue == null ? '' : ` · − ${montant(a.retenue, a.devise)}`}`;

  return (
    <>
      <EnTete titre="Rendre le vélo et la carte" sousTitre="Rendez votre vélo dans une station et récupérez votre caution" />
      <Parcours etapes={ETAPES_RETOUR} active={etape} />
      <Alerte onFermer={() => setErreur(null)}>{etape > 1 ? erreur : null}</Alerte>

      {etape === 1 && (
        <div className="g21">
          <form className="card" onSubmit={verifierCarte} noValidate>
            <h3>Quel est le numéro de votre carte ?</h3>
            <Champ libelle="N° de carte courte durée" erreur={erreur} aide="Il est inscrit sur la carte reçue après le paiement.">
              <span className="in"><Icone nom="ticket" taille={18} />
                <input type="text" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Ex. : T-000458" autoComplete="off" />
              </span>
            </Champ>
            <div className="btns"><button type="submit" className="btn p" disabled={envoi}>{envoi ? 'Recherche…' : 'Continuer'}</button></div>
          </form>
          <section className="card">
            <h3>Comment ça marche ?</h3>
            <ol className="col" style={{ margin: 0, paddingLeft: 18, gap: 8 }}>
              <li>Saisissez le numéro de votre carte.</li>
              <li>Choisissez la station où vous déposez le vélo.</li>
              <li>Rendez le vélo et la carte : la caution vous est remboursée.</li>
            </ol>
          </section>
        </div>
      )}

      {etape === 2 && apercu && (
        <div className="g21">
          <section className="card">
            <h3>Où déposez-vous le vélo ?</h3>
            <span className="mut">Seules les stations ayant une place libre peuvent recevoir le vélo.</span>
            <div className="choix-stations" role="radiogroup" aria-label="Station d’arrivée">
              {st?.stations.map((s) => (
                <button type="button" key={s.id} role="radio" aria-checked={station === s.id} disabled={s.places_libres === 0}
                  className={`choix-station${station === s.id ? ' on' : ''}`} onClick={() => setStation(s.id)}>
                  <b>{s.nom}{station === s.id && <Icone nom="valide" taille={16} />}</b>
                  <Docks compact capacite={s.capacite} velos={s.nb_velos} disponibles={s.velos_disponibles} />
                  <span className="mut">{s.places_libres > 0 ? `${s.places_libres} place(s) libre(s)` : 'Pleine'}</span>
                  {s.id === apercu.station_destination_id && <span className="chip">Destination prévue</span>}
                </button>
              ))}
            </div>
            <div className="btns">
              <button type="button" className="btn p" disabled={!station} onClick={() => setEtape(3)}>Continuer</button>
              <button type="button" className="btn" onClick={() => setEtape(1)}>Retour</button>
            </div>
          </section>
          <RecapLocation a={apercu} />
        </div>
      )}

      {etape === 3 && apercu && (
        <div className="g2">
          <section className="card">
            <h3>Vérifiez puis rendez le vélo</h3>
            <div className="recap">
              <div><span>Vélo</span><b>{apercu.velo?.numero_serie}</b></div>
              <div><span>Carte</span><b>{apercu.carte}</b></div>
              <div><span>Station d’arrivée</span><b>{nomStation}</b></div>
            </div>
            <span className="mut">Placez le vélo sur une borne libre de la station, puis insérez la carte dans le lecteur.</span>
            <div className="btns">
              <button type="button" className="btn p" onClick={rendre} disabled={envoi}>{envoi ? 'Restitution…' : 'Rendre le vélo et la carte'}</button>
              <button type="button" className="btn" onClick={() => setEtape(2)}>Retour</button>
            </div>
          </section>
          <Remboursement a={apercu} ligneDepassement={ligneDepassement} titre="Caution à rembourser" />
        </div>
      )}

      {etape === 4 && resultat && (
        <div className="g2">
          <section className="card">
            <h3>Vélo et carte rendus</h3>
            <Alerte type="ok">Merci d’avoir utilisé VéloSf. Votre caution vous est remboursée.</Alerte>
            <div className="recap">
              <div><span>Vélo</span><b>{apercu?.velo?.numero_serie}</b></div>
              <div><span>Station d’arrivée</span><b>{nomStation}</b></div>
            </div>
            <div className="btns">
              <Link to="/connexion" className="btn p">Terminer</Link>
              <button type="button" className="btn" onClick={recommencer}>Rendre un autre vélo</button>
            </div>
          </section>
          <Remboursement a={a!} ligneDepassement={ligneDepassement} titre="Caution remboursée" />
        </div>
      )}
    </>
  );
}

function RecapLocation({ a }: { a: Apercu }) {
  return (
    <section className="card">
      <h3>Votre location</h3>
      {a.velo && <div className="velo-scene"><VeloIllustration type={a.velo.type} couleur={a.velo.couleur} taille="m" /></div>}
      <div className="recap">
        <div><span>Vélo</span><b>{a.velo ? `${a.velo.numero_serie} · ${a.velo.type}` : '—'}</b></div>
        <div><span>Départ</span><b>{a.station_depart ?? '—'}{a.debut ? ` à ${heure(a.debut)}` : ''}</b></div>
        <div><span>Durée prévue</span><b>{a.duree_prevue_min ? duree(a.duree_prevue_min) : '—'}</b></div>
        <div><span>Retard</span><b>{a.depassement_min > 0 ? duree(a.depassement_min) : 'Aucun'}</b></div>
      </div>
    </section>
  );
}

function Remboursement({ a, ligneDepassement, titre }: { a: Apercu; ligneDepassement: string; titre: string }) {
  return (
    <section className="card">
      <h3>{titre}</h3>
      <div className="recap">
        <div><span>Caution versée</span><b>{montant(a.caution, a.devise)}</b></div>
        <div><span>Dépassement de durée</span><b>{ligneDepassement}</b></div>
        <div className="total"><span>Remboursé</span><b>{montant(a.rembourse, a.devise)}</b></div>
      </div>
      {a.caution == null && <span className="mut">Le montant de la caution n’a pas encore été fixé par CycloSfaxcity.</span>}
      {a.depassement_min > 0 && !a.regle_definie && (
        <span className="mut">Le retard est enregistré ; la règle de retenue n’étant pas encore fixée, aucune somme n’est retenue.</span>
      )}
    </section>
  );
}
