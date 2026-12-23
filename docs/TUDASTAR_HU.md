# ContentOps · Az első jegyzettől a posztig

A **Tudástár** őrzi meg, mi történt és miből tudod. Az **Új ötlet** a szerkesztett poszt kiindulópontja. Egy jegyzet mentésekor még nem kell eldöntened, lesz-e belőle poszt.

## Melyik ablakot nyisd meg?

PowerShellben a projekt mappájából indítsd. Az [első telepítés](INDITAS.md) után egyszerre egy munkateret használj. Az indítóablakban ellenőrizd a kiírt módot, és várd meg, amíg az oldal betöltődik.

| Mire kell? | Indítás | Web és API |
|---|---|---|
| Kipróbálás saját adatok nélkül | Az alábbi üres próba, vagy a külön helyi bemutató **Tudastar.cmd** fájlja, ha megvan | Üres próba 18627 / 18626, helyi bemutató 19847 / 19846 |
| Fejlesztés | `.\ContentOps.cmd --development` | [3100](http://127.0.0.1:3100) / 8000 |
| Saját használat | Dupla kattintás a `ContentOps.cmd` fájlra vagy `.\ContentOps.cmd --personal` | [3000](http://127.0.0.1:3000) / 18000 |

Üres próba külön fájlban, azonos névnél a korábbi próbát folytatja.

```powershell
$proba = Join-Path $env:LOCALAPPDATA 'ContentOps\Proba\tudastar.db'
.\ContentOps.cmd --preview-db "$proba"
```

Személyes indítás előtt állítsd le a régi API-t és az MCP-írókat, ellenőrizd a korábban használt fájl helyét, és készíts [külön mentést](RECOVERY.md). Az alaphely `backend/.data/contentops.db`. Egyedi fájlnál a `CONTENTOPS_DB_PATH` környezeti változó, utána a `backend/.env` értéke érvényes. A relatív út a `backend` könyvtárból értendő. Üres lista esetén előbb a módot és az útvonalat ellenőrizd. Ne másolj próbaadatot a saját fájlodra.

Az indítóban **B** újra megnyitja az oldalt, **K** 15 másodpercre megmutatja a tulajdonosi kódot, **Q** leállítja a kiszolgálókat. A kódot tartsd távol a beszélgetéstől. A böngészőlap az első sikeres használat után a memóriájában tartja. Az **Elfelejtés** gombbal, újratöltéssel vagy a lap bezárásával törölheted. Az indító újraindításakor a korábbi kód érvényét veszti. Az alkalmazás helyi elérését és az eszközöd fiókját tartsd privátan.

## Ötperces próba

1. **0–1. perc.** A próbamunkatérben nyisd meg a **Tudástár → Új jegyzet** ablakot. Az [üres próba gyorslinkje](http://127.0.0.1:18627/?note=1) rögtön ide visz. A külön helyi minta hat kitalált jegyzettel a [19847-es címet](http://127.0.0.1:19847/?note=1) használja. Írd be, hogy *A második importnál derült ki, hogy az üres dátumot nullának olvastam.* Válaszd a **Jegyzet mentése** gombot. A cím az első sorból készül, a dátum ma, a típus Tapasztalat. Nincs szükség kódra. A mentés visszajelzése után bezárhatod az ablakot.
2. **1–2. perc.** Nyisd meg újra. A **Részletek** alatt írd be az *Importpróba* projektet, a *dátum, ellenőrzés* címkéket és a tényleges eseménynapot. A **Forrás** gombbal add hozzá a `https://example.org/proba` mintacímet. A megjegyzésbe írd bele, mit kellene ellenőrizni. Mentsd el.
3. **2–3. perc.** A listában keress rá arra, hogy `ures datum`. Próbáld ki egyszerre a projektet, a `datum` címkét és a dátumhatárokat. A rövid keresés ékezet nélkül is működik. A projekt és a címke teljes értékre szűr. Nyisd meg a jegyzetet, és ellenőrizd a forrását.
4. **3–4. perc.** A **Hozzáférés és törlés → Megosztható** alatt engedélyezd csak az **AI-hozzáférést**. Nyomj **K**-t az indítóban, és írd be a kódot a weben. A külső poszthoz adott engedély maradjon kikapcsolva. A mentett jegyzetet szerkeszd, majd mentsd újra. Ellenőrizd, hogy ismét privát.
5. **4–5. perc.** A **Tudástár → Importálás** alatt próbáld ki az alábbi két tételt. Ismételd meg ugyanazt a beillesztést. Másodszor mindkettő kimarad. A lista végén a **Teljes tudástár mentése · bizalmas JSON** az összes jegyzetet tartalmazza. Próbaképp csak a most létrehozott kitalált tételt töröld, a tulajdonosi kód és a `TÖRLÉS` szó kell hozzá. Ellenőrizd a keresést.

## Telefon és korábbi LinkedIn-posztok

Amikor történik valami, egy rövid mondat elég. Saját gépeden tedd könyvjelzőbe a [személyes gyorsjegyzetet](http://127.0.0.1:3000/?note=1). A számítógép legyen ébren. Telefonon a `127.0.0.1` a telefonra mutat. Ha már működik a [saját privát elérésed](TELEFON_TAILSCALE_HU.md), annak címéhez fűzd a `/?note=1` végződést. A webes jegyzethez élő kapcsolat kell. Máskor írd a telefon saját jegyzetalkalmazásába, és hetente egyszer másold át a kiválasztott részeket a gépen.

A **Mobiljegyzetek** vagy a **Korábbi posztok** fülön egy beillesztés 1–50 tételt tartalmazhat. Külön sorban három kötőjel választja el őket. Az első sor lehet dátum `ÉÉÉÉ-HH-NN` formában, utána önálló sorban egy teljes HTTP- vagy HTTPS-link jöhet. A többi sor a szöveg, az üres bekezdések megmaradnak. Ha a szövegben saját sorban három kötőjel van, ezt beillesztés előtt cseréld más jelre.

```text
2026-03-10
https://example.org/meres
Újrafuttatáskor az azonos sorokat kihagytam.
A hibás sorokat még ellenőrizni kell.
---
2026-03-12
A hiányzó érték és a mért nulla eltérő jelentésű.
```

- A közös dátum a dátumsor nélküli tételekre érvényes. Mobiljegyzetnél induláskor a mai napot kapod. Korábbi posztnál mindig meg kell adnod a közzététel napját. Az **Előnézet és ellenőrzés** után nézd át a dátumokat, címeket, linkeket és a kihagyott sorokat. Csak az **Új tételek mentése** ír adatot.
- A [LinkedIn hivatalos adatletöltési leírása](https://www.linkedin.com/help/linkedin/answer/a1339364/downloading-your-account-data?lang=en) a megosztások adatkörét ismerteti. A fájl konkrét oszlopait és kódolását valódi minta nélkül nem feltételezzük. A saját letöltésedet helyben nyisd meg. Csak a saját posztjaid szövegét, dátumát és szükség esetén hivatkozását másold a **Korábbi posztok** fülre. Hagyd ki az idegen újraosztásokat, üzeneteket és kapcsolati adatokat. A teljes archívumot ne másold a projektbe.
- A korábbi posztok egyezését a szöveg alapján, más jegyzetekét a dátum és a szöveg alapján vizsgálja a rendszer. Az eltérő szóközök és sortörések önmagukban nem jelentenek új tételt. Azonos szövegű újraközlés is kimarad. Az ismétlés nem egészíti ki az eredetit új linkkel. A linket az eredeti jegyzethez add hozzá. A korábbi **Profil és korábbi posztok** mintatár külön marad.
- A jegyzetek szövegét, linkjeit és engedélyeit a [JSON-leírás](PHASE_0_1_HU.md) alapján más programmal is olvashatod. A fájl titkosítatlan. Mentsd védett helyre a Git-mappán kívül. A **Beállítások → Posztok és profil mentése** külön szerkesztőségi export. Teljes helyreállításhoz SQLite-másolat kell.

## Hogyan lesz belőle poszt?

A jegyzet kiválasztásakor gondold át, melyik részt oszthatod meg. A **Megosztható** állapot után külön engedélyezheted az AI-olvasást és a külső felhasználást. Az AI az engedélyezett tétel forrásait is megkapja. A visszavonás a következő lekérésekre hat. Bizalmas részletek nélküli kivonatot külön is rögzíthetsz.

Válassz egy közzétételre engedélyezett tapasztalatot. Az **Új ötlet** alatt fogalmazd meg a saját álláspontodat. Mellé írd fel a jegyzet címét és dátumát, ha elérhető, az azonosítóját, a **Források** alatt pedig az eredeti linket. A bejegyzés engedélyeit külön állítsd be. ChatGPT vagy Claude használatához az **AI-kérés** szövegét te nézed át és adod át. A [külön Codex-munkamenet és az első írás](CODEX_HU.md) lépései végigvezetnek a választható helyi MCP-kapcsolaton. Mentés után olvasd el a teljes változatot, ellenőrizd a tényeket és a linkeket. Külön hagyd jóvá az utolsó szöveget. A közzététel kézzel történik.

## Négy hét saját adatokkal

A négyhetes próba a személyes munkatérben indul. A minták és a betöltött régi posztok nem számítanak bele a tizenkét valódi feljegyzésbe.

| Hét | Teendő | Amit pénteken ellenőrizz |
|---|---|---|
| 1. | Legalább három friss tapasztalat, egyenként egy-két mondat. Háromszor mérd meg a megnyitástól a mentés visszajelzéséig eltelt időt. | Belefért általában 30 másodpercbe? Melyik lépés zavart meg? |
| 2. | Három új jegyzet, egy forrás és egy korábbi tapasztalat visszakeresése. Készítsd el az első saját LinkedIn-posztot. | Megtalálod a használt jegyzetet és az eredeti bizonyítékot? |
| 3. | Három új jegyzet. Ugyanarra a kérdésre próbálj választ találni a Tudástárban, a telefonos jegyzeteidben és egy szokásos AI-beszélgetésben. | Melyik adta vissza pontosabban a döntést, az időpontot és a forrást? Bizalmas anyagot ne tölts fel az összehasonlításhoz. |
| 4. | Három új jegyzet és a második LinkedIn-poszt. Keress vissza két első heti esetet emlékezetből, a cím ismerete nélkül. | Miben segített a Tudástár, és hol volt gyorsabb a régi módszer? |

Egyetlen privát sor elég hetente. Például `2. hét · 3 új · 22/27/34 mp · visszakeresés sikerült · 1 poszt · a forrás dátuma segített`. Ez csak példa. A végén ellenőrizd a heti legalább hármat, összesen legalább tizenkettőt, a két jegyzetből készült posztot és a visszakeresés használhatóságát. A posztok megjelenését külön jelöld, ha valóban közzétetted őket. A folytatásról a tapasztalataid alapján dönts.

### Záró ellenőrzőlista

A választ saját privát jegyzetbe írd, a tároló dokumentációját hagyd változatlanul.

- [ ] Mind a négy héten legalább három valódi jegyzet készült, összesen legalább tizenkettő.
- [ ] Két LinkedIn-poszt elkészült, mindkettőhöz megvan a kiinduló jegyzet és a forrás, ha volt. A megjelenés külön döntés.
- [ ] Felírtam, milyen gyakran sikerült 30 másodpercen belül mentenem és mi lassított.
- [ ] Két régi esetet cím nélkül visszakerestem, és ellenőriztem, melyik rész állítás, forrás vagy értelmezés.
- [ ] Összevetettem ugyanazt a feladatot a telefonos jegyzeteléssel és egy szokásos AI-beszélgetéssel.
- [ ] Felírtam egy konkrét előnyt, egy akadályt és azt, hogy folytatnám-e a használatot.
