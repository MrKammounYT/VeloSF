# Rapport LaTeX – VéloSf

Rapport du projet d'intégration, sur le modèle des rapports ISET Sfax (`Pfefinal.pdf`, `rapport PFE menyar.pdf`).

## Compiler

1. Installer MiKTeX (https://miktex.org/download), en acceptant l'installation automatique des paquets manquants.
2. Dans ce dossier :
   ```
   pdflatex main.tex
   pdflatex main.tex
   ```
   La deuxième passe remplit la table des matières, les listes des figures et des tableaux, et place les triangles des pages de chapitre.

## À compléter avant l'impression

- **En haut de `main.tex`** : membres, encadrant, classe, module et année universitaire. Ils sont repris automatiquement sur la page de garde, les remerciements, l'équipe, la planification et chaque chapitre de sprint.
- **Logo de la page de garde** : déposer `figures/logo-iset.png`. Sans lui, la page de garde affiche un cadre vide.

## Organisation

| Dossier / fichier | Contenu |
|---|---|
| `main.tex` | Mise en page (en-têtes, pages de chapitre, légendes), informations de la page de garde, ordre des chapitres |
| `pages/` | Page de garde, remerciements |
| `chapitres/` | Introduction, chapitres 1 à 8 (contexte, analyse, architecture, sprints 1 à 5), conclusion, webographie |
| `figures/maquettes/` | Captures des 23 maquettes HTML (`mockups/html/`) |
| `figures/ecrans/` | Captures de l'application (bureau 1440 × 900 et téléphone 390 × 844) |
| `figures/uml/` | Diagrammes PlantUML : sources `.puml` et images `.png` |
| `outils/captures.mjs` | Script qui refait toutes les captures d'écran |

## Refaire les diagrammes

```
java -jar plantuml.jar -tpng -charset UTF-8 figures/uml/diagrammes.puml figures/uml/uc-global.puml figures/uml/classes-global.puml
```
Les deux diagrammes globaux sortent sous les noms `VeloSf_Cas_d_utilisation.png` et `VeloSf_Diagramme_de_classes.png` : les renommer en `uc-global.png` et `classes-global.png`.

## Refaire les captures d'écran

Le script parcourt les écrans et effectue de vraies locations : utiliser une base réinitialisée.

```
npm run seed                      # à la racine du projet
npm start -w server               # application sur http://localhost:3001
chrome --headless=new --remote-debugging-port=9333 --user-data-dir=<dossier temporaire>
node rapport/outils/captures.mjs rapport/figures mockups/html
```
