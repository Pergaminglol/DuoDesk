# DuoDesk · Claude × Codex

Et lokalt dashbord som kjører Claude Code og Codex på samme prosjekt, ett steg om gangen. Claude lager en plan, Codex gjør endringene etter godkjenning, og Claude gjennomgår filer og kontekst du velger å dele. Ingen integrasjon med denne Dot-chatten.

## Start på Windows

Bruk **WSL** (eller Linux/macOS), med Node.js 22+, Git og oppdaterte versjoner av **Claude Code** og **Codex CLI** installert i samme miljø. Logg inn interaktivt med `claude` (Claude Max, ikke en API-/Console-konto) og `codex login` (velg ChatGPT) på forhånd. Prøv begge CLI-ene i prosjektet først. DuoDesk bruker CLI-innloggingene og trenger ikke egne API-nøkler; bruken teller mot grensene i de respektive produktene. Verifiser at CLI-ene faktisk bruker abonnementsinnlogging, ikke en tilpasset leverandør.

Fra DuoDesk-mappen:

```sh
node server.mjs /sti/til/git-prosjektet
```

Åpne **http://127.0.0.1:4317**. Med WSL kan du vanligvis åpne denne adressen i Windows-nettleseren. Stopp med Ctrl+C.

1. Skriv oppgaven og trykk **Lag plan**.
2. Velg **Bruk svaret som overlevering** og rediger planen. Godkjenn filendringer og trykk **Bygg med Codex**.
3. Se over endringene med `git status` og `git diff`. Legg inn en relevant diff uten hemmeligheter eller be Claude lese navngitte filer. Trykk **Gjennomgå**. Du bestemmer om du vil committe og pushe.

## Sikker bruk

Kjør som vanlig bruker, helst mot en egen Git-branch i en kopi av et betrodd prosjekt. Ikke pek på hjemmemappen, produksjon, Proxmox-verten eller et prosjekt med hemmeligheter. Codex bruker workspace-write. Claude-stegene bruker begrenset modus med filverktøy for lesing. Prosjektfiler og CLI-innstillinger må likevel være betrodde; dette er ikke en egen isolert sandkasse. Nettsiden starter ingen automatiske kjeder, er bare ment for localhost, og skal ikke publiseres via en tunnel eller reverse proxy. Tjenestene kan motta kode og tekst når du kjører et steg.

Appen lagrer ikke oppgaver eller svar selv; CLI-ene kan ha egne logger. Etter feil eller tidsavbrudd, sjekk `git diff` før du prøver igjen. Koden er testet mot simulerte CLI-er, ikke med dine innlogginger.

- [Claude Code CLI](https://code.claude.com/docs/en/cli-reference)
- [Codex CLI](https://developers.openai.com/codex/cli/)
