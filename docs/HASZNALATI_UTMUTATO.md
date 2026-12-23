# ContentOps – mire való, és hogyan használd?

> **Tudástár és hozzáférés.** Az [ötperces próba](TUDASTAR_HU.md) bemutatja az új jegyzeteket és az elkülönített indítást. Minden új és frissítéskor átvett tétel privátként indul. Az AI-lépések előtt a **Hozzáférés és törlés → Megosztható** alatt engedélyezd az **AI-hozzáférést**. A jóváhagyott szöveg külső felhasználásához és a megjelenés rögzítéséhez külön kell a **Külső poszthoz felhasználható** jelölés. A kódot az indítóban a **K** mutatja meg.

A ContentOps a saját szakmai tudástárad és szerkesztőséged. Feljegyezheted, mi történt, mit döntöttél és milyen forrásra támaszkodtál. A kiválasztott tapasztalatból kézzel vagy egy asszisztens segítségével készíthetsz posztot. A végső ellenőrzés és a publikálás nálad marad.

A [41 pontos próba](PROBA_HU.md) külön tesztadatbázissal indul, így a saját bejegyzéseid érintetlenek maradnak. A [helyi indítást](INDITAS.md) követően az [első próba](FIRST_TRIAL_HU.md) végigvezet egy jegyzeten. A saját beszélgetésedhez a szerkeszthető kérés is elegendő.

## Melyik részt mire használod?

| Rész | Feladata | Mikor használod? |
| --- | --- | --- |
| Webalkalmazás | Tudástár, ötletek, profil, posztok, szerkesztés és ellenőrzés | Telefonon rögzítesz, böngészőben átnézel és javítasz |
| AI-asszisztens (Claude Code, Claude, Codex, ChatGPT) | Kutatás, szövegalkotás, átdolgozás | Egy ötletből teljes draftot vagy forrásokra épülő témát kérsz |
| MCP | Összeköti az asszisztenst az alkalmazás adataival | Az asszisztens a megosztott mezőket és tételeket olvashatja, az engedélyezett ötlethez vázlatot menthet |
| Python backend | Mentés, verziók, jóváhagyási szabályok | Automatikusan dolgozik a web és az MCP mögött |
| Supabase | Felhős PostgreSQL-adatbázis, bejelentkezés és OAuth | Több eszközről, saját fiókkal akarod elérni ugyanazt a műhelyt |
| Vercel | A Next.js webes felület tárhelye | Az alkalmazást stabil webcímen nyitod meg |
| Dockeres Python-tárhely | Futtatja a backendet és az MCP-t | Az asszisztens és a web akkor is eléri az adatokat, ha a géped ki van kapcsolva |
| LinkedIn | A tényleges közzététel és időzítés | A kész szöveget bemásolod és kézzel publikálod vagy időzíted |

A Supabase és a Vercel nem írja meg a posztot. A projekt nem hív modell-API-t, és nem kér OpenAI API-kulcsot. A tárhely és az adatbázis külön szolgáltatás az AI-előfizetésedtől.

## 1. Első beállítás: ki vagy, és hogyan írsz?

A **Beállítások → Profil és korábbi posztok** ablakban add meg:

- mivel foglalkozol, milyen tapasztalatokra támaszkodhatsz;
- miről szeretsz írni és mi a célod a posztolással;
- néhány saját, már megírt posztod teljes szövegét és témáját.

Kiindulásként leírhatod, hogy adatmérnökként milyen problémákat szeretsz megoldani. A saját tapasztalatodat különítsd el a szakmai véleményedtől. Ügyféladatot, belső mérőszámot vagy azonosítható edzői történetet ne adj meg.

A **Beállítások → Írási stílus** részen külön állítod be a stílusutasítást, a célközönséget és a nyelvet. Például: „Rövid bekezdések, konkrét megfigyelések, közvetlen hang. Ne legyen motivációs közhely vagy kötelező zárókérdés.”

**A profil és a posztgyűjtemény mentése külön művelet a hangprofil mentésétől.** Mindkét felületen nyomd meg a saját mentésgombot.

### Hogyan használja a régi posztjaidat?

A profilban legfeljebb ötven régi poszt tárolható. A Tudástárban a korábbi posztok külön gyűjteményt alkotnak, egyszerre legfeljebb ötvenet importálhatsz. A **Használja írásmintaként** az új bejegyzéseknél alapból ki van kapcsolva. A tények, a szakértelem, a projektek és a kerülendő fordulatok külön mezőket kaptak. A friss telepítés alapnyelve angol. Meglévő profilnál nézd meg a beállított nyelvet.

A **Mit olvashat az MCP a profilból?** alatt tartósan szűkítheted a hozzáférést. A nyelv mindig olvasható, a stílus és a célközönség alapból engedélyezett. A szakmai hátteret, az írásmintákat és a többi új mezőt külön kell engedélyezned. A korábbi jóváhagyott szövegek és a teljes témalista kimaradnak az automatikus kontextusból. A kliens a bejegyzések és jegyzetek közül kizárólag az AI számára engedélyezetteket keresheti és olvashatja.

Minden kérésnél nézd át a **Mit adok át?** mezőit. Kiválaszthatsz egy engedélyezett írásmintát, kérhetsz vagy elhagyhatsz visszajelzést és forrásokat. Az eredeti ötletben eleve szereplő részletek megmaradnak. A kézi úton ezeket még kitakarhatod. Az MCP-kérés beállításai a kliensnek szóló utasítások, az érvényesített profilhatárt a szerver olvassa. A [kapcsolati útmutató](MCP_HU.md) bemutatja az eltérést.

## 2. Séta közben eszedbe jut valami

Nyisd meg az **Új ötlet** ablakot. Írd le néhány mondatban a felismerést; a telefon billentyűzetével diktálhatsz is. A cím opcionális.

**Mentés későbbre:** a gondolat bekerül a gyűjteménybe. Nem indul generálás, nem kell rögtön posztot készítened belőle.

**Mentés és AI-kérés** után két út közül választhatsz. A **ChatGPT / Claude** nézet a másolható szöveget mutatja. Ellenőrizd a személyes részleteket, szükség esetén írd át a kérést, majd küldd el a saját beszélgetésedben. Az elkészült szöveget illeszd be a szerkesztőbe. Az **MCP-kapcsolat** nézetben egy [csatlakoztatott asszisztens](MCP_HU.md) lekérheti a tételt és visszamentheti az új változatot. Az **Előbb nézőpontokat kérek** beállítás két vagy három irány közül enged választani mentés előtt.

A gombnyomás és a másolás nem indít önálló AI-háttérfeladatot. A munka az asszisztensnél, az elküldött kérés után indul. A webre visszatérve, illetve látható lapon 15 másodpercenként az alkalmazás ellenőrzi az új változatokat.

## 3. Nincs konkrét ötleted, témát és forrást keresel

A kutatást az asszisztenstől kérd. Például:

> Nézd meg a ContentOpsban az engedélyezett célközönséget és az általam kiválasztott mintát. Keress három hozzám illő témát. Mindegyikhez adj elsődleges forrást, dátumot és egy indoklást, hogy miért lenne releváns nekem. Először csak javasolj, ne készíts posztot.

A kiválasztott témához kérj mentett kutatási jegyzetet és forráslinkeket a ContentOpsba, majd draftot. Saját kutatást a weben az **Új ötlet → Kutatás** módban is rögzíthetsz: téma, jegyzet és soronként egy forráslink szükséges.

Az app tárolja a forrásokat, de nem végez önálló webkeresést vagy automatikus forrásminősítést. A link megléte nem bizonyítja a szöveg igazságát. Átnézéskor ellenőrizd a konkrét állítást és a forrás dátumát.

A **Források** alatt válaszd a **Forrás hozzáadása** lehetőséget. Írd be a linket, az ellenőrizendő állítást és szükség esetén a dátumot. A forrást neked kell ellenőrizned. Jóváhagyott vagy archivált tételhez nem csatolható új forrás.

## 4. Szerkesztés és visszajelzés

Újranyitáskor a böngésző az utolsó megnyitott, még aktív bejegyzést keresi a legutóbbi száz között. A **Ctrl K** a teljes mentett gyűjteményben keres, egyszerre száz találattal. A cím, eredeti ötlet, korábbi vázlatok, visszajelzések, forráscímek, linkek és jegyzetek szövegrészletei ékezet nélkül is kereshetők. Régi szöveg találatánál a verziólistát is nézd meg. Archivált bejegyzéshez válaszd az **Archívum** szűrőt. A mentetlen szöveg nem kereshető. A nyílbillentyűkkel válassz, majd nyomj Entert. A lista szűrése közben a kézirat nyitva marad. Telefonon a bal nyíl mutatja a listát, a **+** új ötletet nyit. A lista alján válthatsz világos és sötét téma között.

Az **Alt N** új ötletet nyit. A fókusznézetet a felső sarkok ikonjával vagy az **Alt F** billentyűkkel kapcsolhatod be. Az **Esc** bezárja az aktuális panelt vagy kilép a fókusznézetből. A **Források** nyitott könyvet ábrázoló gombja az eredeti ötletet és a hozzá tartozó jegyzeteket mutatja. Az **AI-kérés** üzenetikonjával készítheted elő a ChatGPT-nek vagy Claude-nak szánt kérést. Mentett ötletnél telefonon a **Kérés előkészítése** gombot keresd.

Az alsó szem ikon a **LinkedIn-előnézetet** mutatja. A mentetlen szöveget is ellenőrizheted asztali és mobil szélességben. Az előnézeti név és bemutatkozás csak a böngészőben marad, a linkek inaktívak. A háromsoros rövidítés és a karakterszám közelítés.

Írás közben az alkalmazás böngészőlaponként külön őrzi a munkapéldányt. Frissítéskor a saját lapod szövegét keresi. Új lapon, összeomlás vagy lapbezárás után a **Másik helyi példány** alatt nézd át a félbehagyott szöveget. Az átvétel a saját lapodra másol, az eredeti másolatot külön törölheted. Tárhelyhibánál ments vagy másold ki a szöveget a bezárás előtt. Privát ablak bezárása, böngészőadatok törlése és sérült tárhely esetén elveszhet a helyi példány. A **Mentés** vagy a **Ctrl S** ment új, számozott változatot az adatbázisba. A másik eszközön a mentett verzió látszik. Az MCP csak külön AI-engedéllyel látja a legújabb változatot. A verziószámra kattintva eléred a korábbi szövegeket. Az **Összehasonlítás** az áthúzott törléseket és az aláhúzott betoldásokat is mutatja. Ha időközben új változat érkezik, nézd át az eltéréseket, mielőtt kiválasztod, melyikből dolgozol tovább.

A **⋯** menüben elérhető a szerkesztési másolat, az eredeti ötlet újrafelhasználása, az eseménynapló és az archiválás. Közzétételhez mindig a jóváhagyott példányt másold. A **Megjelent posztok** szűrőből kiválasztott bejegyzés **Eredmények** gombja megnyitja a kézzel felvett méréseket.

Az **Átnézés → Mit változtatnál?** mezőben konkrét visszajelzést adj, majd válaszd a **Mentés és AI-kérés** műveletet. A visszajelzés elmentődik, a javítási kérést ismét az asszisztensnek kell elküldeni.

Példa: „A bevezetés túl általános. Induljon a konkrét hibámból; az utolsó bekezdés pedig ne adjon tanácsot másoknak.” Ha ez minden jövőbeli szövegre vonatkozó szabály, a hangprofilban is rögzítsd. Egyetlen draft visszajelzése nem válik automatikusan tartós személyes preferenciává.

## 5. Jóváhagyás és közzététel

A **ContentOps.cmd** indítóablakában nyomj K-t, majd a 15 másodpercig látható kódot az **Átnézés** részen add meg. Kézi indításnál a kód az API termináljában látható. Újraindításkor új kódot kapsz. A kódot ne küldd el az asszisztensnek. A **Jóváhagyott szöveg másolása** már terv nélkül is használható.

A **vN jóváhagyása** mindig egy konkrét mentett szövegverzióra vonatkozik. Mentetlen módosítást, korábbi verziót vagy feloldatlan szerkesztési ütközést nem lehet jóváhagyni. Egy új változat mentése a korábbi jóváhagyást érvényteleníti.

A **Megjelenés** panelen megadhatod a tervezett időpontot. Ez egy belső terv; az alkalmazás nem fog magától posztolni. Másold ki a jóváhagyott változatot, nyisd meg a LinkedInt, és ott végezd el a közzétételt vagy időzítést.

Ha terv nélkül, rögtön kiposztoltad a jóváhagyott szöveget, a **Most tettem közzé** gombbal rögzítheted. Mindkét úton megadhatod a poszt LinkedIn-linkjét is; az alkalmazás ezt csak eltárolja és megjeleníti, sosem nyitja meg vagy olvassa a LinkedInt.

Ha egy már időzített szöveget módosítasz, a korábbi időzítés a LinkedInen aktív maradhat. Ellenőrizd ott, majd igazold vissza a műhelyben. Az alkalmazás csak a saját tervét érvényteleníti.

A következő állapotokat a műhelyben látod.

| Állapot | Jelentés |
| --- | --- |
| Jóváhagyott | A kiválasztott szöveg kész |
| Tervezett | Az alkalmazásban feljegyeztél egy kívánt időpontot |
| Külsőleg időzített | A LinkedInen ténylegesen beállítottad az időzítést és ezt visszaigazoltad |
| Publikált | A poszt ténylegesen megjelent és ezt visszaigazoltad |

A megjelenés után kézzel rögzítheted a megtekintéseket, reakciókat, hozzászólásokat és újramegosztásokat. Nincs automatikus LinkedIn-statisztikaletöltés.

## 6. Mi marad meg, és hol?

| Adat | Helyi használat | Felhős használat |
| --- | --- | --- |
| Mentett profil, régi poszt, ötlet, forrás, verzió, review | A backend SQLite-adatbázisában | A backend által használt Supabase PostgreSQL-adatbázisban |
| Ötletfelvétel és szerkesztő helyi munkapéldánya | Az adott böngészőben, fiókhoz kötve | Ugyanúgy az adott böngészőben; szerveroldali mentés előtt nem szinkronizálódik |
| Profilablak még nem mentett módosítása | Csak a nyitott űrlap állapotában | Ugyanúgy menteni kell; bezárás előtt figyelmeztet |

Ha az asszisztens közben új verziót ment, miközben te szerkesztesz, az app jelzi az ütközést. Hasonlítsd össze a szövegeket, és dönts arról, melyikből dolgozol tovább. A profilgyűjtemény párhuzamos módosítása is ütközési hibát ad; mentés nélkül ne zárd be a saját változatodat, előbb másold ki, ha szükséges.

Legalább két verzió és érvényes jóváhagyás után a **⋯ → Szerkesztési döntések** nézetben válaszd ki a korábbi AI-vázlatot. Ellenőrizd a szövegpárt másolás előtt. A külső asszisztens javaslatát a Beállításokban az **Új stílusjavaslat átnézése** mezőbe írhatod. A **Jóváhagyom és hozzáadom** után a **Profil mentése** rögzíti a változást.

Helyi SQLite esetén a napi első sikeres íráskor ellenőrzött másolat készül. A dátum és az állapot a Beállításoknál látható. A későbbi változtatásokhoz készíts [SQLite-másolatot](RECOVERY.md). A **Beállítások → Posztok és profil mentése** a szerkesztett bejegyzéseket, a profilt és a korábbi mintákat menti. A jegyzetek külön a **Tudástár → Teljes tudástár mentése · bizalmas JSON** gombbal tölthetők le. Mindkét export titkosítatlan és privát adatokat is tartalmaz. A JSON visszaimportálására jelenleg nincs felület, és a helyi adatok nem költöznek át automatikusan a felhőbe.

Az **Archiválás** kiveszi a tételt az aktív munkából, az Archívum szűrő alatt megmarad. Az **Eseménynapló** az adott tétel mentett műveleteit mutatja.

## 7. Helyi vagy telefonos használat?

Helyben a web és a Python backend is fusson. A `127.0.0.1` cím mindig azt az eszközt jelenti, amelyiken megnyitod: a telefonról ez nem a számítógépedre mutat. A telefonról felhő nélkül a Tailscale-lel érheted el a gépeden futó appot: lásd a [telefonos útmutatót](TELEFON_TAILSCALE_HU.md).

Kezdéshez használd a [SetPrism-próbát](SETPRISM_HU.md) és a [helyi kapcsolatot](MCP_HU.md). A számítógép kikapcsolt állapotában a helyi munkatér nem érhető el. A telefonos böngésző elérése és a felhőből érkező MCP-hívás eltérő kapcsolatot igényel.
