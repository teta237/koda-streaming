# 🏊‍♂️ SwimBox - Plateforme de Natation & Application Mobile MovieBox

Plateforme complète de streaming et de masterclasses de natation composée de :
1. **Un Back-Office puissant (`/backoffice`)** : Gestion du catalogue de vidéos, découpage en leçons/épisodes, gestion multi-serveurs, régie publicitaire interne (pré-roll avec compte à rebours, bannières pause), tableau de bord des utilisateurs en direct et synchronisation Firestore.
2. **Une Application Mobile native (`/mobile`)** : Interface complète inspirée de **MovieBox**, affichage dynamique piloté par le Back-Office, catégories de nage, Top 10 stylisé, fiches détaillées et **Lecteur Vidéo Natif 100% Anti-Pub** avec analyse technique au ralenti.

---

## 🚀 Démarrage Rapide

### 1. Lancer le Back-Office (Port 3000)
```bash
cd backoffice
npm run dev
```
👉 Interface d'administration disponible sur : **http://localhost:3000**

### 2. Lancer l'Application Mobile (Port 5173)
```bash
cd mobile
npm run dev
```
👉 Application Mobile disponible sur : **http://localhost:5173**

---

## 📱 Fonctionnalités de l'Application Mobile (Style MovieBox)

* **Architecture Front-End MovieBox** :
  * **En-tête** : Logo SwimBox Pro, statut de connexion en temps réel avec le Back-Office (latence en ms), recherche instantanée, accès à "Ma Liste".
  * **Barre de catégories filtrables** : *Tous, Crawl & Vitesse, Brasse & Puissance, Papillon & Ondulation, Dos Crawlé, Programmes 30 Jours, Respiration & Endurance, Fondamentaux Débutant*.
  * **Hero Banner immersif** : Masterclass à la une avec badges (4K Ultra HD, Top 10 #1, ⭐ 9.8), bouton "Regarder la séance", ajout aux favoris.
  * **Top 10 des Masterclasses** : Grands numéros 1 à 10 en filigrane (signature MovieBox / Netflix).
  * **Lignes horizontales par catégorie** : Défilement fluide de posters verticaux (ratio 2:3) avec badges de qualité et durée.

* **Fiche Détaillée d'une Vidéo** :
  * Bannière cinématique avec grand bouton Play pulsant.
  * Badge de niveau (*Débutant, Intermédiaire, Avancé*), note, coach/entraîneur officiel.
  * Onglet **Séances & Exercices** pour les cours multi-épisodes (avec vignettes, durées et descriptions).
  * Sélecteur de serveurs sources (*Serveur 1 FHD, Serveur 2 HLS Stream*).
  * Bouton de mise en cache / téléchargement pour lecture hors-ligne au bord du bassin.

* **🛡️ Lecteur Vidéo Natif Anti-Pub** :
  * **Zéro Redirection / Zéro Pub Intrusive** : Lecture directe des flux HLS (.m3u8) ou MP4 sans aucune iframe publicitaire.
  * **Système Publicitaire Contrôlé depuis le Back-Office** :
    * **Pré-Roll** : Si activé dans le Back-Office, diffuse le sponsor avec compte à rebours (*"La vidéo commence dans 5s..."*) et bouton déverrouillable *"Passer l'annonce"*.
    * **Bannière Pause** : Affiche une carte discrète du club/sponsor en cas de pause avec bouton de fermeture.
  * **Gestes & Commandes Tactiles** :
    * Double-tap à gauche pour reculer de 10s (animation visuelle `<< 10s`).
    * Double-tap à droite pour avancer de 10s (animation visuelle `10s >>`).
  * **Outils d'Analyse Technique pour la Natation** :
    * **Vitesse de lecture réglable** : `0.5x` (ralenti pour décomposer le mouvement de bras et le battement), `0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`.
    * **Mode Verrouillage de l'écran** : Empêche les clics involontaires dus aux gouttes d'eau ou manipulations lors des séances.
    * **Format d'affichage** : Contain, Cover, Fill.
  * **Écran de Fin de Séance** :
    * Message de félicitations.
    * Compte à rebours automatique pour enchaîner l'épisode suivant (*"Épisode suivant dans 5s..."*).
    * Recommandations de séances similaires.

---

## 🛠️ Génération de l'APK Android (Mobile Natif)

Pour transformer l'application en APK installable sur Android :
```bash
cd mobile
npm run build
npx cap init "SwimBox" "com.swimbox.app" --web-dir "dist"
npx cap add android
npx cap open android
```
Dans Android Studio, cliquez sur **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
