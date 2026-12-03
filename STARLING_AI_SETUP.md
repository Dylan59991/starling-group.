# Starling AI — installation serveur

## État de cette première version

Cette livraison ajoute :
- un tableau de bord Starling AI dans le site ;
- une porte d'accès administrateur protégée par un code conservé côté serveur ;
- une file de tâches durable stockée sous forme d'issues GitHub préfixées `[STARLING AI]` ;
- une fonction serveur Netlify ;
- un point d'accès d'analyse IA via l'API OpenAI Responses.

**Non encore activé :** modification automatique du code, environnement de test éphémère, exécution de tests, boucle de correction automatique et déploiement automatique. Ces étapes nécessitent une orchestration GitHub Actions/Netlify Preview séparée. Le tableau de bord ne doit pas être présenté comme un agent développeur autonome tant que ce pipeline n'est pas installé et vérifié.

## Variables d'environnement Netlify

Dans Netlify → Site configuration → Environment variables, ajoute :

- `STARLING_ADMIN_PIN` : code long et aléatoire réservé à l'administrateur (au moins 32 caractères).
- `OPENAI_API_KEY` : clé API OpenAI.
- `STARLING_OPENAI_MODEL` : facultatif, modèle disponible sur ton compte (par défaut `gpt-4.1-mini`).
- `STARLING_GITHUB_TOKEN` : token GitHub limité au dépôt, avec accès Issues (lecture/écriture). Pour le futur pipeline, les permissions Contents, Pull requests et Actions devront être ajoutées uniquement lorsque nécessaires.
- `STARLING_GITHUB_REPOSITORY` : `Dylan59991/starling-group.`

Ne place aucune de ces valeurs dans `index.html`, dans Git ou dans un message public.

## Publication

Le fichier `netlify.toml` configure le dossier des fonctions. Après synchronisation du dépôt, Netlify doit reconstruire le site. Les variables doivent être ajoutées avant de tester le tableau de bord.

## Endpoints disponibles

- `POST /.netlify/functions/starling-ai` avec `action=status` : vérifie l'accès administrateur et indique les intégrations configurées.
- `action=queue` avec `title` et `idea` : crée une tâche GitHub.
- `action=list` : liste les tâches Starling AI ouvertes.
- `action=analyze` avec `idea` : demande à OpenAI un plan technique.

Toutes les actions exigent l'en-tête `x-starling-admin` avec le code configuré côté serveur.

## Prochaine étape technique

Construire un pipeline dédié qui :
1. récupère une tâche acceptée ;
2. crée une branche de travail ;
3. fait proposer les changements par l'agent dans cette branche ;
4. lance les tests et contrôles de sécurité ;
5. déploie une Netlify Deploy Preview isolée ;
6. corrige puis relance les tests en cas d'échec ;
7. attend la validation administrateur avant fusion/publication.
