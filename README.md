# Archivio S.I.C. — sito di gioco

Sito statico (HTML/CSS/JS, nessun backend) per un gioco investigativo di **pura finzione**.

## Pubblicazione
Il workflow `.github/workflows/static.yml` pubblica automaticamente su GitHub Pages ogni push su `main`.
Indirizzo: https://hypee1.github.io/Helix-/

## Privacy e limiti (importante)
- Tutti i contenuti narrativi (nomi, chat, accuse di finzione) sono **cifrati** in `data.enc.js` con AES-GCM;
  la chiave deriva dal codice stampato sulla carta (PBKDF2, 100.000 iterazioni). Chi apre il repository senza
  le buste vede solo testo cifrato.
- Non è un sistema di sicurezza: i codici delle sezioni sono corti (es. 4 cifre) e un esperto potrebbe forzarli.
  È una meccanica di gioco con una protezione ragionevole contro la lettura casuale.
- I progressi sono salvati nel `localStorage` del browser di ciascun dispositivo; «Azzera progressi» li cancella.
