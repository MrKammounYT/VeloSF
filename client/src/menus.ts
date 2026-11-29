import type { ProfilAffiche } from './api';
import type { NomIcone } from './icones';

export interface EntreeMenu { libelle: string; chemin: string; icone: NomIcone; badge?: string; actifAussi?: string[]; danger?: boolean }
export interface SectionMenu { titre: string; entrees: EntreeMenu[] }

/**
 * Menus par profil (docs/03-ecrans.md, « Menus par profil »).
 * Les parcours guidés (location abonné, location occasionnelle) n'ont qu'une entrée : les étapes
 * s'enchaînent dans la page et ne peuvent pas être sautées depuis le menu.
 */
export const MENUS: Record<ProfilAffiche, SectionMenu[]> = {
  responsable: [
    { titre: 'Flotte', entrees: [
      { libelle: 'Stations', chemin: '/stations', icone: 'epingle', badge: 'stations' },
      { libelle: 'Fournisseurs', chemin: '/fournisseurs', icone: 'camion' },
      { libelle: 'Achat de vélos', chemin: '/achat', icone: 'panier' },
    ] },
    { titre: 'Maintenance', entrees: [
      { libelle: 'Réclamations', chemin: '/reclamations', icone: 'alerte', badge: 'reclamations' },
      { libelle: 'Planification', chemin: '/planification', icone: 'calendrier' },
    ] },
    { titre: 'Répartition', entrees: [
      { libelle: 'Équilibre des stations', chemin: '/equilibre', icone: 'barres' },
      { libelle: 'Mouvements de location', chemin: '/mouvements', icone: 'horloge' },
      { libelle: 'Itinéraires', chemin: '/itineraires', icone: 'parcours' },
      { libelle: 'Ordres de mission', chemin: '/ordres', icone: 'document' },
    ] },
  ],
  technicien: [
    { titre: 'Maintenance', entrees: [
      { libelle: 'Contrôle quotidien', chemin: '/controle', icone: 'presse' },
      { libelle: 'Réclamations', chemin: '/reclamation', icone: 'alerte' },
    ] },
    { titre: 'Répartition', entrees: [
      { libelle: 'Ma mission', chemin: '/mission', icone: 'drapeau', badge: 'mission' },
      { libelle: 'Fin de mission', chemin: '/fin-mission', icone: 'coche' },
    ] },
  ],
  abonne: [
    { titre: 'Location', entrees: [
      { libelle: 'Louer un vélo', chemin: '/abonne/location', icone: 'velo', actifAussi: ['/abonne/velos', '/abonne/confirmation', '/abonne/restitution'] },
    ] },
    { titre: 'Assistance', entrees: [
      { libelle: 'Vélo défectueux', chemin: '/abonne/defectueux', icone: 'alerte', danger: true },
    ] },
  ],
  occasionnel: [
    { titre: 'Location', entrees: [
      { libelle: 'Louer un vélo', chemin: '/occasionnel/location', icone: 'velo',
        actifAussi: ['/occasionnel/informations', '/occasionnel/paiement', '/occasionnel/carte', '/occasionnel/velo'] },
    ] },
    { titre: 'Retour', entrees: [{ libelle: 'Rendre le vélo', chemin: '/occasionnel/restitution', icone: 'retour' }] },
  ],
};

export const LIBELLE_PROFIL: Record<ProfilAffiche, string> = {
  responsable: 'Responsable', technicien: 'Technicien', abonne: 'Abonné', occasionnel: 'Utilisateur occasionnel',
};

/** Page d'accueil de chaque profil après connexion. */
export const ACCUEIL: Record<ProfilAffiche, string> = {
  responsable: '/stations', technicien: '/controle', abonne: '/abonne/location', occasionnel: '/occasionnel/location',
};
