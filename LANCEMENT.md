# Lancer CyberSafe Écoles : de la mise en ligne aux premiers clients

Ce guide complète `DEPLOY.md` (technique) avec ce qui se passe autour : créer la structure, encaisser, facturer le public, faire un pilote, prospecter.

> Les éléments juridiques et fiscaux ci-dessous sont des repères **vérifiés en octobre 2026**. Ils ne remplacent pas un expert-comptable ou un avocat, à consulter avant de choisir un statut et de signer un premier contrat.

---

## 1. Créer la structure qui facture

Pour vendre aux établissements, il faut un **numéro SIREN** : il figure sur les devis, les factures, les mentions légales et sur Chorus Pro.

| | Micro-entreprise | Société (SASU, EURL…) |
|---|---|---|
| Création | Gratuite, en ligne, quelques jours | Statuts, capital, annonce légale : quelques centaines d'euros |
| Plafond de CA (prestations de services, 2026) | **83 600 € HT / an** | Aucun |
| TVA | Franchise possible jusqu'à **37 500 €** (seuil majoré **41 250 €**) : mention « TVA non applicable, art. 293 B du CGI » | Facturée (20 %), récupérable sur vos achats |
| Responsabilité | Patrimoine professionnel séparé (entrepreneur individuel) | Limitée aux apports |
| Image auprès des universités et rectorats | Correcte pour démarrer | Plus rassurante pour les gros comptes |

Démarches (dans l'ordre) :
1. Déclarer l'activité sur le guichet unique **formalites.entreprises.gouv.fr** : activité « édition de logiciels / services en ligne de formation ». Vous recevez le SIREN.
2. Ouvrir un **compte bancaire dédié** (obligatoire en micro-entreprise au-delà de 10 000 € de CA deux années de suite, recommandé dès le départ) : son IBAN va dans `BANK_IBAN`.
3. Souscrire une **assurance responsabilité civile professionnelle** (idéalement avec un volet cyber). Les acheteurs publics la demandent souvent.
4. Remplir les variables `COMPANY_*` (voir `.env.example`), puis vérifier avec `npm run check` et sur `/legal.html`.
5. Faire relire les CGV et le contrat de sous-traitance RGPD de `/legal.html`.

## 2. Acheteurs publics : ce qu'il faut savoir

- **Pas d'appel d'offres pour vos montants.** Depuis le 1er avril 2026, un acheteur public peut commander sans publicité ni mise en concurrence en dessous de **60 000 € HT** (décret n° 2025-1386, art. R2122-8 du Code de la commande publique). À 390 € ou 890 € par an, un lycée ou une université vous achète sur simple devis ou bon de commande.
- **Le parcours d'achat** : le chef d'établissement ou le service demande un devis → l'adjoint gestionnaire (lycée) ou le service financier (université) émet un **bon de commande** avec un **numéro d'engagement** → vous livrez (activation) et facturez → paiement par **mandat administratif** sous 30 jours.
- Dans l'application, la direction fait tout cela depuis l'onglet **Abonnement → Virement ou mandat administratif** : elle saisit le SIRET, le n° d'engagement et le **code service**, et télécharge le devis PDF. Vous marquez le paiement reçu sur `/owner.html`, et la facture est générée.
- **Chorus Pro est obligatoire** pour facturer l'État, les collectivités et les établissements publics. Créez votre compte fournisseur sur **chorus-pro.gouv.fr**, puis déposez chaque facture PDF générée par l'application en indiquant le **SIRET de l'acheteur**, le **code service** et le **numéro d'engagement** (ils figurent sur le bon de commande et sur votre devis).
- Les établissements privés et centres de formation paient par carte (Stripe) ou par virement classique.

### Réforme de la facturation électronique entre entreprises

- Depuis le **1er septembre 2026**, toute entreprise doit pouvoir **recevoir** des factures électroniques via une **plateforme agréée**.
- Les TPE, PME et micro-entreprises devront **émettre** leurs factures B2B sous forme électronique à partir du **1er septembre 2027**.
- Cela concerne vos clients **privés** (écoles privées, centres de formation). Pour le public, Chorus Pro joue déjà ce rôle.
- **À prévoir d'ici septembre 2027** : choisir une plateforme agréée et soit lui transmettre les factures produites par l'application, soit générer des factures au format structuré (Factur-X). C'est une évolution du module `invoice.js` à planifier. Votre expert-comptable vous orientera vers une plateforme.

## 3. Tester le paiement par carte avant d'ouvrir

À faire **une fois en mode test**, puis une fois en réel avec une petite somme.

1. Dans Stripe, restez en **mode test**. Copiez la clé `sk_test_…` dans `STRIPE_SECRET_KEY`.
2. Créez le webhook (voir `DEPLOY.md` §5) avec l'URL de votre serveur, puis copiez `whsec_…` dans `STRIPE_WEBHOOK_SECRET`. Redémarrez et lancez `npm run check` (« Stripe est en mode TEST »).
3. Inscrivez un établissement de test, puis allez dans **Abonnement → Payer par carte** (formule École).
4. Carte **4242 4242 4242 4242**, une date future, un CVC quelconque. Payez.
5. Vérifiez :
   - le retour sur l'application affiche « Abonnement actif » ;
   - dans Stripe, le webhook montre des réponses **200** ;
   - le bouton « Gérer l'abonnement et les factures » ouvre le portail ;
   - dans le portail, la résiliation passe l'état en « non renouvelée ».
6. Carte refusée : refaites le test avec la carte **4000 0000 0000 0002**. Stripe affiche le refus et l'état ne change pas. Pour simuler un renouvellement en échec (état « Paiement en échec », 7 jours de grâce), utilisez une *horloge de test* Stripe (Facturation → Horloges de test).
7. Passez en réel : clés `sk_live_…`, **nouveau** webhook en mode live (son `whsec_` est différent), redémarrez. Faites un vrai paiement, puis remboursez-le depuis Stripe.

Faites aussi un **test de virement** : créez un devis, marquez-le payé sur `/owner.html`, puis vérifiez la facture (numéro, mentions, montant) et l'e-mail reçu par la direction.

## 4. Le pilote : 2 à 3 établissements, 8 semaines

L'objectif est d'obtenir de vrais retours et une première référence, avant de prospecter largement.

**Recrutement** : un lycée (idéalement une classe de SNT ou de STI2D) et une formation du supérieur (BTS SIO, BUT Réseaux et Télécoms, licence informatique). Passez par votre réseau : anciens enseignants, collègues, la DANE (Délégation académique au numérique éducatif) de votre académie.

**Conditions** : accès gratuit pendant le pilote, en échange d'un point d'étape toutes les 2 semaines et d'un bilan écrit. Sur `/owner.html` → **Établissements** → **Gérer** : prolongez l'essai (par exemple 60 jours), relevez la limite d'élèves si les classes dépassent 50 élèves, et notez le contact et les conditions dans la note interne. Pour un partenariat plus long, utilisez **Accès offert** (une formule pendant quelques mois, sans facture).

| Semaine | Action |
|---|---|
| 0 | Visio de 30 min avec l'enseignant : création des classes, import des élèves (CSV), premier devoir |
| 1–2 | 2 cours + leurs quiz, premier défi CTF en classe |
| 3–4 | Point d'étape : ce qui bloque, ce qui plaît (notez les mots exacts) |
| 5–6 | Quiz final, devoir écrit, cours créé par l'enseignant lui-même |
| 7 | Relevés de notes PDF signés envoyés aux familles ou au jury |
| 8 | Bilan : taux d'élèves actifs, moyenne au quiz final, temps passé, intention d'achat |

**Indicateurs à suivre** (onglet Suivi et `/owner.html`) : part d'élèves ayant terminé au moins 3 cours, nombre de devoirs donnés par enseignant, progression entre le premier quiz et le quiz final.

**Témoignages** : demandez à l'enseignant ou au proviseur d'écrire lui-même 2 ou 3 phrases, et obtenez son accord écrit pour publier son nom et sa fonction. N'utilisez jamais de citation reformulée ou inventée.

## 5. Prospecter

### Qui contacter

| Cible | Décideur | Prescripteur |
|---|---|---|
| Lycée public | Proviseur (signe), adjoint gestionnaire (paie) | Professeur de SNT / NSI, référent numérique |
| Lycée privé | Chef d'établissement | Directeur pédagogique |
| BTS SIO, BUT R&T, licences | Chef de département, directeur d'IUT | Responsable de formation, enseignant réseaux |
| Université (tous publics) | Vice-président numérique, DSI | RSSI (sensibilisation des étudiants et personnels) |
| Académie, région | DANE, région (financement des lycées) | Formule Académie sur devis |

**Calendrier** : les budgets se votent à l'automne et les achats se font souvent en fin d'année civile ou à la rentrée. Le meilleur moment pour proposer un pilote est **septembre–octobre** ; la meilleure période pour vendre est **novembre–décembre**, puis **mai–juin** pour la rentrée suivante. Le **Cybermoi/s** (mois européen de la cybersécurité, en octobre) est un bon prétexte de contact.

**Salons** : Educatech Expo (novembre, Paris), Ludovia (fin août), les journées académiques du numérique.

### Modèle : premier e-mail à un lycée

> **Objet :** Cybersécurité en SNT : un parcours clé en main pour vos secondes
>
> Madame, Monsieur le Proviseur,
>
> Les élèves passent des heures en ligne, mais très peu savent reconnaître un hameçonnage ou protéger leurs comptes. CyberSafe Écoles est une plateforme française pensée pour le lycée : des cours courts sur les réseaux, le web, le cloud et la programmation, des quiz, des défis, et des relevés de notes PDF signés par la direction.
>
> Vos enseignants donnent des devoirs avec date limite et suivent la progression de chaque classe. Les données sont hébergées en France et un contrat de sous-traitance RGPD est fourni.
>
> Nous cherchons **deux lycées pilotes** pour cette année : accès gratuit pendant 8 semaines, accompagnement à la mise en route compris. Seriez-vous disponible 20 minutes la semaine prochaine pour une démonstration ?
>
> Bien cordialement,
> [Prénom Nom] · [téléphone] · [site]

### Modèle : enseignant du supérieur (BTS SIO, BUT, licence)

> **Objet :** Réseaux, TLS, OWASP : cours + exercices + mini-CTF pour vos étudiants
>
> Bonjour [Prénom],
>
> J'ai conçu CyberSafe Écoles pour les formations comme la vôtre : des cours de niveau licence (adressage et sous-réseaux, TCP/DNS/HTTP/TLS, sécurité des infrastructures, Linux, cloud, cryptographie appliquée, OWASP, réponse aux incidents), chacun avec une introduction, des schémas, des exercices corrigés et un quiz. Un mini-CTF classe vos étudiants, et vous pouvez écrire vos propres cours dans l'outil.
>
> Je vous propose de l'essayer avec un groupe ce semestre (gratuit pendant 30 jours, sans carte bancaire) : [lien].
>
> Je reste disponible pour en parler,
> [Prénom Nom]

### Modèle : relance (J+7)

> **Objet :** Re : [objet initial]
>
> Bonjour, je me permets de revenir vers vous au sujet de CyberSafe Écoles. Si le moment n'est pas idéal, puis-je vous recontacter en [mois] ? Sinon, voici un lien pour voir l'espace élève en 2 minutes : [lien démo].

### Message LinkedIn (300 caractères)

> Bonjour [Prénom], j'ai créé une plateforme de cours et de défis en cybersécurité pour [lycées / BTS SIO / BUT R&T], avec suivi des classes et relevés de notes signés. Je cherche 2 établissements pilotes cette année : seriez-vous partant pour une démo de 20 min ?

### Appel de 20 minutes (démonstration)

1. **Écouter (5 min)** : que font-ils aujourd'hui en cybersécurité ? Qui l'enseigne ? Combien d'élèves ?
2. **Montrer (10 min)** : l'espace élève (un cours avec schéma, un défi, le quiz), puis l'espace établissement (import CSV, devoir, relevé PDF signé).
3. **Conclure (5 min)** : proposer l'essai ou le pilote, fixer la date de mise en route, demander qui signe et qui paie, et s'il faut un devis ou un bon de commande.

## 6. Dossier à préparer pour les acheteurs et les DPO

Ayez ces documents prêts à envoyer en un seul e-mail :
- **Devis** : généré depuis l'application.
- **Fiche produit** d'une page : public, contenu, prix, hébergement.
- **Contrat de sous-traitance RGPD** et liste des sous-traitants : `/legal.html#dpa`.
- **Attestation d'assurance RC Pro.**
- **RIB** et **extrait Kbis** ou avis de situation SIRENE (téléchargeable gratuitement sur avis-situation-sirene.insee.fr).
- **Note de sécurité** d'une demi-page : HTTPS, mots de passe hachés, cloisonnement par établissement, sauvegardes, export. Reprenez l'annexe du contrat de sous-traitance.

## 7. Après les premiers clients

- **Avant septembre 2027** : facturation électronique B2B (plateforme agréée, Factur-X).
- **Au-delà de quelques milliers d'élèves actifs** : surveiller le serveur (taille de la base, temps de réponse), passer à un VPS plus grand et automatiser la copie des sauvegardes hors site.
- **Retours du pilote** : intégrer les demandes les plus fréquentes, en priorité ce qui fait gagner du temps aux enseignants.
