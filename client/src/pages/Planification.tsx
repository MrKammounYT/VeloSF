import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ErreurApi } from '../api';
import { Icone } from '../icones';
import { Alerte, Champ, Dialogue, EnTete, jjmmaaaa, useDonnees, versIso } from '../composants/commun';
import { useRafraichirResume } from '../composants/Coquille';

interface Reponse {
  debut: string; jours: string[];
  reparations: { id: number; date_prevue: string; technicien_id: number; reclamation_id: number; statut: string; numero_serie: string }[];
  techniciens: { id: number; nom: string }[];
  reclamations: { id: number; diagnostic: string; statut: string; numero_serie: string; date_prevue: string | null; technicien_id: number | null }[];
}
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const ajouter = (iso: string, n: number) => {
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(a, m - 1, j + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

interface Saisie { reclamation: string; date: string; tech: string }

/** Écran 08 – CU4 planifier une réparation. */
export function Planification() {
  const [params, setParams] = useSearchParams();
  const rafraichirResume = useRafraichirResume();
  const [semaine, setSemaine] = useState(aujourdhui());
  const { donnees, erreur, recharger } = useDonnees(() => api.get<Reponse>(`/planification?semaine=${semaine}`), [semaine]);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [erreurForm, setErreurForm] = useState<{ texte: string; champ?: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  /** Ouvre le dialogue, pré-rempli avec la planification existante (scénario alternatif « modifier »). */
  const ouvrir = (init: Partial<Saisie> = {}) => {
    if (!donnees) return;
    const r = donnees.reclamations.find((x) => String(x.id) === init.reclamation) ?? donnees.reclamations[0];
    setErreurForm(null);
    setSaisie({
      reclamation: r ? String(r.id) : '',
      date: init.date ?? (r?.date_prevue ? jjmmaaaa(r.date_prevue) : ''),
      tech: init.tech ?? String(r?.technicien_id ?? donnees.techniciens[0]?.id ?? ''),
    });
  };

  // Arrivée depuis l'écran 07 (« Planifier » sur une réclamation)
  useEffect(() => {
    const id = params.get('reclamation');
    if (id && donnees) {
      ouvrir({ reclamation: id });
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees]);

  const changerReclamation = (id: string) => {
    const r = donnees?.reclamations.find((x) => String(x.id) === id);
    setSaisie((s) => s && {
      ...s, reclamation: id,
      date: r?.date_prevue ? jjmmaaaa(r.date_prevue) : s.date,
      tech: r?.technicien_id ? String(r.technicien_id) : s.tech,
    });
  };

  const planifier = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!saisie) return;
    setErreurForm(null);
    if (!saisie.reclamation) return setErreurForm({ texte: 'Choisissez une réclamation.' });
    const iso = versIso(saisie.date);
    if (!iso) return setErreurForm({ texte: 'Date invalide : utilisez le format JJ/MM/AAAA.', champ: 'date' });
    try {
      await api.post('/reparations', { reclamation_id: Number(saisie.reclamation), date: iso, technicien_id: Number(saisie.tech) });
      const r = donnees?.reclamations.find((x) => String(x.id) === saisie.reclamation);
      setMsg(`Réparation du vélo ${r?.numero_serie} planifiée le ${saisie.date}.`);
      setSaisie(null);
      setSemaine(iso);
      recharger();
      rafraichirResume();
    } catch (err) {
      setErreurForm({ texte: (err as Error).message, champ: (err as ErreurApi).champ });
    }
  };

  const auj = aujourdhui();
  const reclamationChoisie = saisie && donnees?.reclamations.find((x) => String(x.id) === saisie.reclamation);
  return (
    <>
      <EnTete titre="Planifier une réparation" sousTitre="Affecter une date et un technicien à une réclamation"
        actions={<button type="button" className="btn p" onClick={() => ouvrir()} disabled={!donnees?.reclamations.length}><Icone nom="ajouter" taille={15} />Planifier</button>} />
      <Alerte>{erreur}</Alerte>
      {msg && <Alerte type="ok" onFermer={() => setMsg(null)}>{msg}</Alerte>}
      <section className="card">
        <div className="row">
          <h3>Semaine du {jjmmaaaa(donnees?.debut)}</h3>
          <div className="btns">
            <button type="button" className="btn" aria-label="Semaine précédente" onClick={() => setSemaine(ajouter(donnees!.debut, -7))}><Icone nom="gauche" taille={14} /></button>
            <button type="button" className="btn" onClick={() => setSemaine(auj)}>Cette semaine</button>
            <button type="button" className="btn" aria-label="Semaine suivante" onClick={() => setSemaine(ajouter(donnees!.debut, 7))}><Icone nom="droite" taille={14} /></button>
          </div>
        </div>
        <table className="cal">
          <thead><tr><th></th>{donnees?.jours.map((j, i) => <th key={j} className={j === auj ? 'auj' : ''}>{JOURS[i]} {j.slice(8)}</th>)}</tr></thead>
          <tbody>
            {donnees?.techniciens.map((t) => (
              <tr key={t.id}>
                <td><b>{t.nom}</b></td>
                {donnees.jours.map((j) => {
                  const libre = j >= auj && donnees.reclamations.length > 0;
                  return (
                    <td key={j} className={j === auj ? 'auj' : ''} onClick={() => { if (libre) ouvrir({ date: jjmmaaaa(j), tech: String(t.id) }); }}
                      style={{ cursor: libre ? 'pointer' : 'default' }} title={libre ? 'Planifier une réparation ce jour avec ce technicien' : undefined}>
                      {donnees.reparations.filter((r) => r.date_prevue === j && r.technicien_id === t.id).map((r) => (
                        <span key={r.id} className={`chip ${r.statut === 'traitee' ? '' : 'ok'}`}>{r.numero_serie}</span>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <span className="mut">Cliquez sur une case pour planifier une réparation ce jour-là avec ce technicien.</span>
      </section>

      <section className="card">
        <h3>Réclamations à planifier</h3>
        <table>
          <thead><tr><th>Vélo</th><th>Diagnostic</th><th>Statut</th><th>Date prévue</th><th></th></tr></thead>
          <tbody>
            {donnees?.reclamations.map((r) => (
              <tr key={r.id}>
                <td className="nm">{r.numero_serie}</td>
                <td>{r.diagnostic}</td>
                <td>{r.statut === 'planifiee' ? <span className="chip ok">Planifiée</span> : <span className="chip warn">À planifier</span>}</td>
                <td>{r.date_prevue ? jjmmaaaa(r.date_prevue) : '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className={`btn sm${r.statut === 'planifiee' ? '' : ' p'}`} onClick={() => ouvrir({ reclamation: String(r.id) })}>
                    {r.statut === 'planifiee' ? 'Modifier' : 'Planifier'}
                  </button>
                </td>
              </tr>
            ))}
            {donnees?.reclamations.length === 0 && <tr><td colSpan={5} className="vide">Aucune réclamation à planifier.</td></tr>}
          </tbody>
        </table>
      </section>

      {saisie && (
        <Dialogue titre="Planifier une réparation" onFermer={() => setSaisie(null)} actions={<>
          <button type="button" className="btn p" onClick={() => planifier()}>Planifier</button>
          <button type="button" className="btn" onClick={() => setSaisie(null)}>Annuler</button>
        </>}>
          <form className="col" style={{ gap: 12 }} onSubmit={planifier} noValidate>
            <Champ libelle="Réclamation">
              <span className="in"><select value={saisie.reclamation} onChange={(e) => changerReclamation(e.target.value)}>
                {donnees?.reclamations.map((r) => (
                  <option key={r.id} value={r.id}>{r.numero_serie} · {r.diagnostic}{r.statut === 'planifiee' ? ' (planifiée)' : ''}</option>
                ))}
              </select></span>
            </Champ>
            {reclamationChoisie?.date_prevue && <span className="mut">Déjà planifiée le {jjmmaaaa(reclamationChoisie.date_prevue)} : la nouvelle date la remplace.</span>}
            <div className="g2">
              <Champ libelle="Date de réparation" erreur={erreurForm?.champ === 'date' ? erreurForm.texte : null}>
                <span className="in"><input type="text" value={saisie.date} onChange={(e) => setSaisie({ ...saisie, date: e.target.value })} placeholder="JJ/MM/AAAA" autoFocus /></span>
              </Champ>
              <Champ libelle="Technicien" erreur={erreurForm?.champ === 'technicien_id' ? erreurForm.texte : null}>
                <span className="in"><select value={saisie.tech} onChange={(e) => setSaisie({ ...saisie, tech: e.target.value })}>
                  {donnees?.techniciens.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
                </select></span>
              </Champ>
            </div>
            <span className="mut">Un technicien déjà occupé ce jour-là ne peut pas être affecté.</span>
            {erreurForm && (!erreurForm.champ || !['date', 'technicien_id'].includes(erreurForm.champ)) && <Alerte>{erreurForm.texte}</Alerte>}
            <button type="submit" hidden />
          </form>
        </Dialogue>
      )}
    </>
  );
}
