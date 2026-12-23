# ContentOps · A 0. és 1. fázis átadása

**Első használat** · [Indítás, ötperces próba, import és négyhetes kísérlet](TUDASTAR_HU.md) · [MCP és ChatGPT / Claude](MCP_HU.md) · [Mentés és helyreállítás](RECOVERY.md)

## Műszaki döntések

A megállapítások alapja a helyi megvalósítás, a korábbi [projektértékelés](../AUDIT.md) és az elkülönített, szintetikus próba. A cél a szerző saját anyagainak megőrzése és visszakeresése, tételenként szabályozott asszisztensi hozzáféréssel.

| Terület | Saját megállapítás és döntés |
|---|---|
| F1, a fejlesztői MCP elérheti a személyes fájlt | A kiinduló állapotban igazolt. A projektindító a közös beállításokat használta, az MCP modul betöltése már létrehozta az adattárat. Egy íróeszköz meghívása nélkül is létrejöhetett kapcsolat. A `dev_mcp.py` az import előtt választ fejlesztői módot. Ezt külön folyamatból, mesterséges, változatlanul hagyandó fájllal is ellenőriztük. |
| Láthatóság és engedélyek | A profilmezők kiválasztása önmagában nem korlátozza az egyes ötletek közvetlen lekérését, a régi megfogalmazásokra keresést vagy egy korábbi válasz visszajátszását. A határt a szervernek már a keresés, lapozás és írás előtt alkalmaznia kell. Az AI-olvasás és a nyilvános felhasználás külön döntés. |
| Törlés | Az archiválás visszakereshető állapot. A teljes korábbi válaszokat tároló ismétlési napló külön másolatot képezett. Az aktív példányok tranzakciós törlése és a biztonsági másolatok megőrzése külön művelet. |
| Emberi döntés | A jóváhagyás az aktuális változat és tartalmi lenyomat ellenőrzésével maradt meg. A kód felfedése helyi emberi művelet. A lap memóriájában megjegyzett kód mellett is külön gombnyomás kell minden döntéshez. A böngészőhöz hozzáférő másik személy ezért kockázatot jelent. |
| Keresés | A rövid magyar szavak, az ékezet nélküli részegyezés és az SQLite / PostgreSQL egyező viselkedése fontosabb az első négy hétben a külön indexnél. Az FTS5 vizsgálatát alább részletezem. |
| LinkedIn | A [hivatalos leírás](https://www.linkedin.com/help/linkedin/answer/a1339364/downloading-your-account-data?lang=en) segít az adatkör kiválasztásában. Az aktuális export pontos oszlopait, elválasztóit és kódolását valódi fájl hiányában nem igazoltuk. A válogatott szöveg előnézetes átvétele elkerüli a teljes archívum szükségtelen feldolgozását. |

## Munkaterek és hozzáférés

| Indítás | Adatforrás | Korlát |
|---|---|---|
| `ContentOps.cmd`, dupla kattintás vagy `--personal` | Személyes SQLite. Alaphely `backend/.data/contentops.db`, web 3000, API 18000. | A Windows-parancsfájl `--shortcut` kapcsolót ad át. A személyes mód a környezet vagy a `backend/.env` egyedi útvonalát is elfogadja. |
| `ContentOps.cmd --development`, közvetlen `python launcher.py`, fejlesztői API | `backend/.workspaces/development.db`, web 3100, API 8000 | A fejlesztői mód figyelmen kívül hagyja a személyes SQLite-címet és a hosztolt adatbáziscímet. A meglévő, kifejezetten konfigurált éles adapter külön útvonal. |
| `.mcp.json` → `backend/dev_mcp.py` | Fejlesztői SQL-adattár | Az örökölt személyes munkatér és az éles alkalmazásmód sem írja felül. A projekt megnyitása nem kapcsolja az asszisztenst a személyes munkatérhez. |
| `--preview-db` abszolút fájlnévvel | Külön próba. Alapportok 18627 és 18626. | A `backend/.data` mappát elutasítja. Az átadott próba saját 19847 / 19846 portot használ. Egyedi helyen tárolt saját fájlt sose válassz próbához. |
| `local_mcp.py --database` | Kifejezetten választott, létező SQLite-fájl, stdio | A személyes mappához `--personal` is kell. Egyedi helyű fájl személyes jellegét a program nem tudja kitalálni. Az útvonalat és a kliensben aktív szervereket ellenőrizd. |
| pytest | Ideiglenes szintetikus fájlok | A tesztkonfiguráció import előtt felülírja a munkateret. A tesztmód csak abszolút ideiglenes SQLite-útvonalat enged. Valós PostgreSQL-próba csak külön `CONTENTOPS_TEST_DATABASE_URL` és elkülönített tesztséma mellett fut. |

A helyi web és a tulajdonosi API a hozzáférő gépet megbízhatónak tekinti. A kód a jóváhagyást, az engedélyek módosítását és a végleges törlést védi. A helyi web olvasása és az export nem kér külön jelszót. A géphez, helyi HTTP-hez, böngészőhöz vagy fájlrendszerhez hozzáférő programok több jogot kaphatnak az MCP-ügyfélnél. Az írói asszisztensnek csak a kiválasztott MCP-t add át. A fejlesztői és a személyes kliensbeállítást tartsd külön. A gép és a böngésző zárolása különösen fontos a kód első használata után. Külső erőforrás nyilvános megosztására nincs szükség.

A kód indításonként változik. A lap csak sikeres kérés után, memóriában őrzi. Elfelejtéskor, hibásnak minősített kódnál vagy újratöltéskor elvész. A webes közvetítő kizárólag a helyi tulajdonosi műveleteknél továbbítja. Az MCP nem kap hozzáférést a kódhoz, a jóváhagyáshoz, a törléshez, az engedélyek írásához, az exporthoz vagy a közzétételhez.

## Felépítés és adatmodell

A meglévő Next.js felület az azonos eredetű `/api/workflow` közvetítőn át éri el a FastAPI-t. A szerkesztési folyamatot továbbra is a `ContentWorkflowService` kezeli. A [Notebook](../backend/app/content/knowledge.py) ugyanannak az SQL-adattárnak a kapcsolatkezelését, írási tranzakcióit és mentéseit használja. Az [API](../backend/app/content/knowledge_api.py) a tulajdonosnak, az [MCP](../backend/app/mcp_server.py) az engedélyezett nézetnek ad hozzáférést. A rendszer nem hív modellt és nem nyitja meg a rögzített linkeket. Nincs új futtatási függőség, szolgáltatás vagy díj.

Az adatbázis-frissítés hozzáadja a három engedélymezőt a `content_items` táblához, létrehozza a `knowledge_records` táblát és az eseménydátum indexét. A korábbi tételek privát alapértékeket kapnak. A meglévő jóváhagyás változatlanul a korábbi szöveghez tartozik, külső felhasználásához külön engedély kell. Az első ilyen SQLite-frissítés előtt ellenőrzött másolat készül. Sikertelen előzetes mentés megszakítja a frissítést. Az átvitel táblalistájában a Tudástár is szerepel. Az egyszeri átviteli eszköz explicit `--source` fájlt kér.

| A jegyzet és a JSON mezői | Jelentés |
|---|---|
| `id`, `title`, `body` | Stabil azonosító, cím, szöveg. Csak az 1–20 000 karakteres szöveg kötelező. Hiányzó címnél az első sor legfeljebb 100 karaktere kerül a címbe. |
| `experienced_on`, `created_at`, `updated_at` | Eseménynap ISO-formában, létrehozás és módosítás UTC-időpontja. Az eseménynap alapból a mai nap. Az utolsó módosítás az ütközés ellenőrzésére is szolgál. |
| `kind` | `experience`, `observation`, `decision`, `lesson`, `opinion`, `reading`, `milestone` vagy `published_post`. |
| `project`, `tags` | Szabad projektnév és legfeljebb húsz címke. |
| `evidence` | Legfeljebb tíz hivatkozás. Egy elem mezői `id`, `url` és `note`. A változatlan URL ugyanabban a jegyzetben megőrzi az azonosítóját. Lecserélt URL új forrás. |
| `access` | `confidentiality`, `ai_allowed` és `publication_allowed`. A lehetséges bizalmassági állapotok `private` és `shareable`. A jegyzet minden tartalmi vagy metaadat-módosítás után újra privát. |
| Belső `fingerprint` | Az egyezéshez normalizált szöveg lenyomata, jegyzeteknél eseménynappal együtt. A megjelent posztoknál a dátum nem része a kulcsnak. Az exportból újraszámolható. |

**Hordozhatóság.** A `GET /knowledge/export` a tulajdonosi felületen UTF-8 JSON-t ad. A gyökérben `schema = contentops.knowledge.v1`, `classification = confidential`, `exported_at` és a teljes `records` tömb található. A címkék és a források közvetlenül olvasható tömbök. A privát tételek is szerepelnek. A Tudástár és a szerkesztő külön JSON-t ment. A bizalmas fájlnevek Git-kizárást kapnak, a fájlok titkosítatlanok. Átnevezés után a szabály elveszhet. A JSON-hoz nincs teljes visszaállító funkció, ehhez [ellenőrzött SQLite-mentést](RECOVERY.md) használj.

## Keresés, engedélyezés és törlés

1. **Mentés.** Az új jegyzet, importált poszt és szerkesztőségi ötlet privát. Az import ellenőrzi a köteget, a dátumot, a szöveget és a linkeket. Az előnézet olvasás, a megerősítés tranzakcióban újra ellenőriz és kihagyja az egyezőket. A régi írásmintatár külön marad. A már ténylegesen publikált szöveg sem válik automatikusan AI-mintává.
2. **Keresés.** Az MCP esetén a jogosultság szerinti SQL-szűrés megelőzi a szövegegyezést, lapozást, találatszámot és a kapcsolt adatok visszaadását. Az azonosító ismerete nem biztosít hozzáférést. Az engedélyezett szerkesztett posztnál az eredeti ötlet, a források, a legújabb szöveg és az aktuális visszajelzések érhetők el. A korábbi változatok szövege kereséssel sem deríthető ki az MCP-n. Az ismételt MCP-írásnál az engedélyt ismét ellenőrzi a szerver. A profilnál a mentett mezőengedélyek és a kért mezők metszete érvényes, a mintákhoz külön jelölés kell.
3. **Visszakeresés.** A `contentops_search_knowledge` címben, szövegben, projektben, címkében, forráslinkben és a link magyarázatában keres. A dátumhatárok zártak, a típus, projekt és címke kombinálható. A `contentops_get_knowledge` jogosultságvizsgálat után egy teljes jegyzetet ad vissza. A forrásazonosító segít visszakeresni, hogy mi alapján született egy ötlet. A szerkeszthető jegyzethez érdemes a módosítás időpontját is felírni. Automatikus állításonkénti bizonyítás és jegyzetverziózás még nincs.
4. **Engedélyek.** Privát állapotban mindkét engedély hamis. A megosztható állapot önmagában egyik engedélyt sem adja meg. Csak AI-engedéllyel belső feldolgozás lehetséges. Csak közzétételi engedéllyel te kézzel használhatod fel a tételt. Nyilvános célú MCP-kereséskor a `for_publication=true` mindkét engedélyt megköveteli. A már átadott szöveg további felhasználását külső szolgáltatásban nem lehet műszakilag visszavonni. A kézzel másolt részletek eredetét a rendszer nem követi automatikusan. Posztnál a közzétételi műveletek jogosultságát a szerver és a jóváhagyott másolás előtt a felület ellenőrzi. Az új változatot külön jóvá kell hagyni.
5. **Törlés.** A tulajdonosi művelet ellenőrzi az utolsó módosítás időpontját, a kódot és a `TÖRLÉS` megerősítést. Egy tranzakció törli a jegyzetet a beleágyazott forrásokkal, illetve posztnál a forrásokat, vázlatokat, visszajelzéseket, jóváhagyásokat, terveket, méréseket, eseményeket és a teljes tételt tároló ismétlési válaszokat. Az írásmintatár cseréjekor a korábbi válaszmásolatok is kikerülnek. Nincs külön szövegindex vagy tárolt AI-összefoglaló. A web az érintett helyi munkapéldányokat is törli és értesíti az azonos eredetű lapokat.
6. **Korlátok.** A helyi első sikeres napi íráskor mentés készül. Alapból 14 napi fájl marad, ez akár 14 napnál hosszabb időszak is lehet. A frissítés előtti és a kézi példányok megmaradnak a kézi kezelésükig. A törlés nem garantál fizikai felülírást az SQLite WAL-ban, adatbázisnaplókban vagy háttértáron. Más eszköz, letiltott böngészőtár, korábban kimásolt jegyzet, önálló profilpélda, vágólap, export, beszélgetés és tényleges LinkedIn-bejegyzés külön kezelendő. Visszaállítás után először a törléseket és az engedélyeket ellenőrizd.

**FTS5-döntés.** Az [SQLite FTS5 dokumentációja](https://www.sqlite.org/fts5.html) és a memóriában végzett próba alapján az alap trigram beállítás az `árvíztűrő példa` szövegre az `árv` keresést megtalálta, az `ár` és `arviz` kifejezéseket nem. A jelenlegi megoldás az SQL-ben leszűrt jegyzetek mezőiben kis- és nagybetűtől, illetve ékezetektől függetlenül keres összefüggő szövegrészletet. Nem támogat nyelvi rangsorolást vagy szemantikus találatot. Sok rekordnál a soronkénti vizsgálat lassulhat. Nagy adatmennyiségre nincs mérés.

## Ellenőrzött eredmények

| Vizsgálat | Eredmény |
|---|---|
| `npm.cmd run check` | ESLint, TypeScript, 10 tesztfájl, 62 sikeres teszt, sikeres Next.js build. A Vite jövőbeli konfigurációbetöltésre figyelmeztetett. |
| `backend` alatt `.\.venv\Scripts\ruff.exe check app tests dev_mcp.py local_mcp.py launcher.py` és `.\.venv\Scripts\python.exe -m pytest -vv -ra --tb=short` | Ruff sikeres. 98 teszt sikeres, 4 PostgreSQL-integrációs teszt kimaradt külön tesztadatbázis hiányában. |
| Migráció és visszaállíthatóság | Kitalált régi adatbázis, frissítés előtti másolat, leállás sikertelen mentésnél, újraindítás, privát alapértékek, mentésforgatás, SQLite-átvitel jegyzettel és forrással. |
| Engedélyek és törlés | MCP-lista, lapozás, tiltott azonosító, régi szöveg, visszavonás, ismételt írás, tulajdonosi kód, elavult módosítás, kapcsolt sorok és aktív export. Az MCP szerződést stdio és HTTP felületen is teszteltük. |
| Chrome és Playwright | Világos 320, 390, 1440 képpont. Sötét 390, 768, 1280 képpont. Keresés, forrás, gyors mentés, engedélyezés, kód elfelejtése, törlés, import, közvetlen gyorslink. A kereső 44 képpont magas lett. A végső futások nem jeleztek vízszintes túlcsordulást vagy oldalhibát. A vizsgált lista, új jegyzet és engedélyablak axe-vizsgálata a kiválasztott méreteken nem adott találatot. Ez részleges ellenőrzés, valódi telefonon a gépelést és az időigényt még mérni kell. |
| Helyi Codex-kliens és a próbaindító | Elkülönített kliensbeállítás, kilenc eszköz. A tulajdonosi export hat mintát adott, az MCP ötöt, megegyező azonosítókkal. A privát mintára célzott keresés üres volt. A próbaindító leállítása sikerült. Nem történt modellhívás, fiókhasználat vagy LinkedIn-hozzáférés a próbában. |

**A háromhetes kérésből ma kipróbálható** az időhatár, a kettős engedély, a forrásos visszaolvasás és az engedélyezett régi posztok külön keresése. A külön helyi bemutatóban öt szerkesztői ötlethez tartozik mesterséges jegyzet és forráshivatkozás. Az egyik tudatosan vélemény. A bemutató adatbázisa és a helyi indító nem része a tárolónak. A látható előzmény hiánya nem bizonyít újdonságot. A példalinkek nem igazolnak valós szakmai tényeket.

## A négyhetes próba határa

A [használati kísérlet](TUDASTAR_HU.md) alatt a személyes feljegyzések, exportok, adatbázisok, helyi MCP-beállítások és a heti értékelés a tárolón kívül maradnak. A [CI](../.github/workflows/check.yml) elkülönített PostgreSQL-szolgáltatást indít a helyben kihagyott esetekhez. A Docker-kép csak ellenőrzésre készül.

A fejlesztés a használati visszajelzésig lezárult. A későbbi döntések közé tartozik az automatikus állításellenőrzés és adateredet-követés, GitHub-beolvasás, szemantikus keresés, vektoros tárolás, RAG, tudásgráf, saját modell, automatikus stíluskinyerés, részletes analitika, LinkedIn-automatizálás, SaaS és nyilvános telepítés.
