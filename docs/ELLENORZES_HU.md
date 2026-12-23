# ContentOps · Helyi fejlesztési jelentés

Korábbi ellenőrzés. A jelenlegi engedélyek, kilenc MCP-eszköz és vizsgálatok a [0–1. fázis jelentésében](PHASE_0_1_HU.md) szerepelnek.

A kiindulópont a meglévő magyar szerkesztő, a hét MCP-eszköz, az SQLite-másoló, az akkori projektértékelés, az [előző próba](PILOT.md) és az akkori tesztkészlet volt. A verziók, források, visszajelzések, jóváhagyás, tervezés, ütemezés visszaigazolása és a kézi publikálási folyamat továbbra is ugyanabban a munkatérben érhető el. Az új változat helyi ellenőrzésre készült, a saját adatbázist a próba nem használta.

## Mi változott?

| Művelet | Korábban | Most |
|---|---|---|
| Ötletből angol poszt | Szerkeszthető kézi kérés vagy előre beállított MCP | Két vagy három nézőpont, mezőnkénti kiválasztás és ellenőrizhető szöveg. Az új munkatér alapnyelve angol. |
| Profil átadása | Háttér, engedélyezett témák és jóváhagyott minták szélesebb köre | Alapból nyelv, stílus, közönség. A tulajdonos szabja meg a szerverről kérhető mezőket. A régi vázlatok szövege és a publikálási jegyzetek kimaradnak a tétel olvasásából. |
| Folytatás másik ablakban | Egy helyi munkapéldány ütközhetett a másik lappal | Laponkénti másolat, külön megtekintés és átvétel, ütközésnél tiltott mentés. A szerverre csak kifejezett mentés kerül. |
| Keresés | A betöltött száz cím | A mentett tételek szövegei és kapcsolódó forrásai, visszajelzései is. Ékezetfüggetlen magyar és angol részletkeresés, külön archívum, száz találatonként lapozás. |
| Olvasói ellenőrzés | Szerkesztő és számláló | A mentetlen szöveg is előnézhető. Két szélesség, rövid és teljes változat, inaktív linkek, helyi név és bemutatkozás. |
| Stílus javítása | Kézi profilbeírás | Kiválasztott korábbi vázlat és jóváhagyott végszöveg összevetése, szerkeszthető külső kérés, külön elfogadás és profilmentés. |
| Telefon | A munkatér megnyitása, majd új ötlet | Közvetlen `/?capture=1` könyvjelző és alkalmazásparancsikon. A PC-nek ébren kell maradnia. |
| SQLite helyreállítás | Kézi másolat | A napi első írás és az aktuális sémamódosítások előtti állapot külön másolata, ellenőrzés és beállítható megőrzés. |
| Nyilvános GitHub-munka | Általános forrásrögzítés | [Kétlépéses munkafolyamat](../plugins/contentops-mcp/skills/manage-content-workflow/references/github.md) a meglévő GitHub-kapcsolattal. Előbb javaslat és bizonyíték, mentés csak kiválasztás után. |

## Ellenőrzési eredmények

| Vizsgálat | Eredmény |
|---|---|
| `npm.cmd run check` | ESLint és TypeScript sikeres, 9 tesztfájlban 55 teszt sikeres, a Next.js produkciós csomag elkészült. A Vite a konfiguráció jövőbeli betöltési módjára figyelmeztetett. |
| `backend` mappában `.\.venv\Scripts\ruff.exe check app tests local_mcp.py launcher.py` | Sikeres. |
| `.\.venv\Scripts\python.exe -m pytest -ra --tb=short` ugyanott | 82 sikeres. A négy PostgreSQL-teszt kimaradt elkülönített `CONTENTOPS_TEST_DATABASE_URL` hiányában. A PostgreSQL kereséshez UTF-8 és az SQL normalize függvény szükséges. |
| SQLite, migráció, visszaállítás | Régi séma előtti másolat, hibás mentésnél megálló frissítés, napi megőrzés, sérült napi példány felismerése, helyreállítás új fájlba. A célfájlok Git-kizárása ellenőrizve. |
| Keresés és lapozás | 121 aktív szintetikus rekord másolatból visszaolvasva. Böngészőben a 101–121. tétel, egy korábbi szövegváltozat szerinti találat és az archívum ellenőrizve. A lekérdezés szó szerinti részletet keres. Nincs rangsorolás vagy szemantikus keresés. |
| MCP-protokoll | Python-klienssel stdio és Streamable HTTP. A tulajdonosi műveletek, elavult verzióalap és jogosulatlan mezők ellenőrzése. A projektből függetlenül indított, explicit adatbázisú folyamat másik beállított fájlt is figyelmen kívül hagyott. |
| Telepített Codex kliens | Elkülönített beállítással hét eszköz. Ötletlista, profilrészlet, kutatási jegyzet forrással, visszaolvasás és előre megírt jóváhagyatlan v1. A futó SetPrism-előnézet és az MCP külön ellenőrzéskor ugyanazt a v2-t olvasta. A weben v1 is megmaradt. |
| Böngésző | Chrome, helyi produkciós build. 320, 390, 768, 1280, 1440 és 1920 képpontos szélesség mindkét témában. Magyar és angol tartalom, hosszú poszt, több forrás, billentyűzet, két lap, újratöltés, sikertelen hálózati mentés és helyreállítás, összevetés, jóváhagyás, stíluspár. |
| Akadálymentességi mintavétel | Az axe WCAG A/AA vizsgálata a kiválasztott AI-kérés, előnézet és MCP-engedélyek állapotaiban nem jelzett hibát. Teljes képernyőolvasós audit nem történt. |
| Rövid rögzítés | A 390 pixeles emulációban a közvetlen cím megnyitásától a mentett ötletig 647 és 619 ms telt el két futásban. A gép a mondatot egyszerre illesztette be, helyi hálózaton. Ez csak a felület válaszidejét jelzi. A valódi mobilnetes 15 másodperces cél még mérendő. |

A tesztekhez csak mesterséges tartalom készült. A [SetPrism-próba](SETPRISM_HU.md) reprodukálja a fő lépéseket. A képek a külön átadási mappa `before` és `after` könyvtárában vannak.

## Határok és következő ellenőrzések

1. **Modell és előfizetés** · A klienspróba modell nélkül futott. A természetes nyelvű eszközválasztás, az előfizetési keret és a személyes hang még saját fiókból ellenőrizendő. Claude, távoli OAuth és a két külső csatlakozó közös fiókmunkamenete nem volt tesztelve. [Magyar bekötési útmutató](MCP_HU.md).
2. **Telefon** · Hálózati telepítés, nyilvános cím, tűzfalmódosítás és külső tárhely nélkül készült. A [telefonos próba](TELEFON_TAILSCALE_HU.md) a privát hálózaton kívüli elutasítást is ellenőrzi.
3. **Munkapéldány** · Nincs szerveroldali automatikus mentés. Egy másik eszközön csak a mentett verzió érhető el. A háttérben szinkronizált szöveghez külön élettartam, párhuzamos írók kezelése és ütközésfeloldás szükséges. Ez most több kockázattal járna, mint amennyit a helyi használat indokol. Böngészőhiba vagy helyi adattörlés esetén a friss kézirat elveszhet. Tárhelyhibánál ments vagy másolj azonnal.
4. **Biztonsági másolat** · A napi példányban a nap későbbi módosításai még nincsenek benne. A meghajtó elvesztésétől a [külön másolat](RECOVERY.md) véd. A saját mentési helyet és a visszaállítás célfájlját ellenőrizd.
5. **Kiadás** · A korábbi próba helyben futott. Az aktuális [ellenőrzések](PHASE_0_1_HU.md) és [használati kísérlet](TUDASTAR_HU.md) külön követhetők.
