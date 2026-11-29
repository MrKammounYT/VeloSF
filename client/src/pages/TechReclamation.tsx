import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ErreurApi } from '../api';
import { useAuth } from '../auth';
import { Icone } from '../icones';
import { Alerte, Champ, Dialogue, EnTete, Pagination, jjmmaaaa, useDonnees, usePagination } from '../composants/commun';

interface InfoVelo { numero_serie: string; type: string; couleur: string; station: string | null; reclamation_ouverte: number }
interface MaReclamation { id: number; diagnostic: string; date_reclamation: string; statut: string; numero_serie: string; type: string; station: string | null; date_prevue: string | null }
const STATUT: Record<string, [string, string]> = { a_planifier: ['À planifier', 'warn'], planifiee: ['Planifiée', 'ok'], traitee: ['Traitée', ''] };
const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Écran 21 – CU8 réclamations du technicien ; nouvelle réclamation dans un dialogue (technicien et date automatiques). */
export function TechReclamation() {
  const [params, setParams] = useSearchParams();
  const { donnees, erreur, recharger } = useDonnees(() => api.get<{ reclamations: MaReclamation[] }>('/mes-reclamations'));
  const [ouvert, setOuvert] = useState<string | null>(null); // n° de série pré-rempli, '' pour un dialogue vide
  const [msg, setMsg] = useState<string | null>(null);
  const pag = usePagination(donnees?.reclamations ?? [], 10);

  // Arrivée depuis le contrôle quotidien (« Signaler » sur un vélo)
  useEffect(() => {
    const v = params.get('velo');
    if (v) {
      setOuvert(v);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  return (
    <>
      <EnTete titre="Réclamations de réparation" sousTitre="Pannes constatées lors du contrôle et transmises au Responsable"
        actions={<button type="button" className="btn p" onClick={() => setOuvert('')}><Icone nom="ajouter" taille={15} />Nouvelle réclamation</button>} />
      <Alerte>{erreur}</Alerte>
      {msg && <Alerte type="ok" onFermer={() => setMsg(null)}>{msg}</Alerte>}
      <section className="card">
        <h3>Mes réclamations</h3>
        <table>
          <thead><tr><th>Date</th><th>Vélo</th><th>Station</th><th>Diagnostic</th><th>Statut</th><th>Réparation prévue</th></tr></thead>
          <tbody>
            {pag.visibles.map((r) => (
              <tr key={r.id}>
                <td>{jjmmaaaa(r.date_reclamation)}</td>
                <td><span className="nm">{r.numero_serie}</span> <span className="mut">· {r.type}</span></td>
                <td>{r.station ?? '—'}</td>
                <td>{r.diagnostic}</td>
                <td><span className={`chip ${STATUT[r.statut]?.[1] ?? ''}`}>{STATUT[r.statut]?.[0] ?? r.statut}</span></td>
                <td>{r.date_prevue ? jjmmaaaa(r.date_prevue) : '—'}</td>
              </tr>
            ))}
            {donnees && donnees.reclamations.length === 0 && <tr><td colSpan={6} className="vide">Aucune réclamation déposée.</td></tr>}
          </tbody>
        </table>
        <Pagination {...pag} />
      </section>
      {ouvert != null && (
        <DialogueReclamation veloInitial={ouvert} onFermer={() => setOuvert(null)}
          onEnvoye={(serie) => { setOuvert(null); setMsg(`Réclamation du vélo ${serie} envoyée au Responsable.`); recharger(); }} />
      )}
    </>
  );
}

function DialogueReclamation({ veloInitial, onFermer, onEnvoye }: { veloInitial: string; onFermer: () => void; onEnvoye: (serie: string) => void }) {
  const { utilisateur } = useAuth();
  const [velo, setVelo] = useState(veloInitial);
  const [diagnostic, setDiagnostic] = useState('');
  const [info, setInfo] = useState<InfoVelo | null>(null);
  const [msg, setMsg] = useState<{ texte: string; champ?: string } | null>(null);

  useEffect(() => {
    setInfo(null);
    if (!velo.trim()) return;
    const t = setTimeout(() => {
      api.get<{ velo: InfoVelo }>(`/reclamation/velo/${encodeURIComponent(velo.trim())}`).then((r) => setInfo(r.velo)).catch(() => setInfo(null));
    }, 250);
    return () => clearTimeout(t);
  }, [velo]);

  const envoyer = async (e?: FormEvent) => {
    e?.preventDefault();
    setMsg(null);
    try {
      await api.post('/reclamations', { numero_serie: velo, diagnostic });
      onEnvoye(velo.trim().toUpperCase());
    } catch (err) {
      setMsg({ texte: (err as Error).message, champ: (err as ErreurApi).champ });
    }
  };

  return (
    <Dialogue titre="Nouvelle réclamation" onFermer={onFermer} actions={<>
      <button type="button" className="btn p" onClick={() => envoyer()}>Envoyer</button>
      <button type="button" className="btn" onClick={onFermer}>Annuler</button>
    </>}>
      <form className="col" style={{ gap: 12 }} onSubmit={envoyer} noValidate>
        <div className="g2">
          <Champ libelle="Vélo" erreur={msg && (msg.champ === 'numero_serie' || msg.champ === 'velo') ? msg.texte : null}
            aide={info ? `${info.type} · ${info.couleur} · ${info.station ?? 'hors station'}` : velo ? 'Vélo introuvable' : undefined}>
            <span className="in"><input type="text" value={velo} onChange={(e) => setVelo(e.target.value)} placeholder="Ex. : VS-0201" autoFocus={!veloInitial} /></span>
          </Champ>
          <Champ libelle="Date"><span className="in ro"><input type="text" value={jjmmaaaa(aujourdhui())} readOnly /></span></Champ>
        </div>
        <Champ libelle="Technicien"><span className="in ro"><input type="text" value={utilisateur?.nom ?? ''} readOnly /></span></Champ>
        <Champ libelle="Diagnostic" erreur={msg?.champ === 'diagnostic' ? msg.texte : null}>
          <textarea value={diagnostic} onChange={(e) => setDiagnostic(e.target.value)} placeholder="Décrire la panne" autoFocus={!!veloInitial} />
        </Champ>
        {info?.reclamation_ouverte ? <Alerte type="warn">Ce vélo a déjà une réclamation ouverte.</Alerte> : null}
        {msg && !['numero_serie', 'velo', 'diagnostic'].includes(msg.champ ?? '') && <Alerte>{msg.texte}</Alerte>}
        <span className="mut">La réclamation sera transmise au Responsable pour planifier la réparation.</span>
      </form>
    </Dialogue>
  );
}
