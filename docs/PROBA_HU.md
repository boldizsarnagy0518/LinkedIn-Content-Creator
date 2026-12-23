# ContentOps – mit tud, és hogyan próbáld ki?

> **Tudástár és hozzáférés.** Az [ötperces próba](TUDASTAR_HU.md) bemutatja az új jegyzeteket és az elkülönített indítást. Minden új és frissítéskor átvett tétel privátként indul. Az AI-lépések előtt a **Hozzáférés és törlés → Megosztható** alatt engedélyezd az **AI-hozzáférést**. A jóváhagyott szöveg külső felhasználásához és a megjelenés rögzítéséhez külön kell a **Külső poszthoz felhasználható** jelölés. A kódot az indítóban a **K** mutatja meg.

A ContentOps egy szerző saját LinkedIn-műhelye. Ötletet, kutatást, változatokat és döntéseket tárol. A ChatGPT-t vagy a Claude-ot te vonod be. A végleges szöveget te ellenőrzöd és teszed közzé. Az első nyolc próba külső szolgáltatás és API-kulcs nélkül elvégezhető.

## Külön próba Windows alatt

A [telepítés](INDITAS.md) után nyiss PowerShellt a projekt gyökerében. Az alábbi parancs külön helyi adatbázist használ. Elsőre üres, újraindításkor megőrzi a teszteket. Csak kitalált adatokat használj. A feladatok közben a **PRÓBA** című bejegyzést tartsd meg a jóváhagyási és megjelenési tesztekhez.

```powershell
$proba = Join-Path $env:LOCALAPPDATA 'ContentOps\Proba'
New-Item -ItemType Directory -Force -Path $proba | Out-Null
$adatbazis = Join-Path $proba 'teszt.db'
.\ContentOps.cmd --preview-db "$adatbazis" --api-port 18536 --web-port 18537
```

A [próbaoldal](http://127.0.0.1:18537/) a saját indítóablakához tartozik. Hagyd nyitva. **B** újra megnyitja a webet, **K** röviden megmutatja a jóváhagyási kódot, **Q** leállítja a saját szolgáltatásokat. A kódot tartsd magadnál. Ha a megadott port foglalt, ellenőrizd, melyik példány fut. A normál [ContentOps.cmd](../ContentOps.cmd) a [saját munkateret](http://127.0.0.1:3000/) indítja. A próba beállításai és tartalma oda nem kerülnek át.

**Kitalált mintajegyzet az első feladathoz**

> Pénteken 40 percig tartott kézzel összevetni két fájlt. Egy szkripttel 5 perc lett. A hibás sorokat továbbra is én ellenőrzöm.

## 1. Az első poszt 10–15 percben

- [ ] **1. Ments egy ötletet**

  Az **Új ötlet** ablakban írd be a mintajegyzetet. A **Cím hozzáadása** alatt írd be, hogy „PRÓBA – A pénteki riport”, majd válaszd a **Mentés későbbre** gombot.

  *Elvárt eredmény* — Az ötlet újratöltés után is megvan. A szövegváltozatok száma még nulla.

- [ ] **2. Kapcsolj hozzá forrást**

  Ha a **Források** panel zárva van, nyisd meg a könyv ikonnal. A **+** gombbal add hozzá a **https://example.org/riport** címet. A „Mit támaszt alá?” mezőbe írd be, hogy „Próbalink, a számok kitaláltak.” Nyomd meg a **Forrás mentése** gombot.

  *Elvárt eredmény* — Az eredeti ötlet mellett megjelenik a hivatkozás és a magyarázat. A próbalinket nem kell megnyitni.

- [ ] **3. Próbáld ki az AI-kérést küldés nélkül**

  Nyisd meg az **AI-kérés → ChatGPT / Claude** nézetet. Kattints a **Kérés másolása** gombra és illeszd be a szöveget a Jegyzettömbbe.

  *Elvárt eredmény* — A feladat, az ötlet, a forrás és a jegyzet együtt olvasható. Még nincs AI-válasz, és semmi sem ment ki külső szolgáltatáshoz.

- [ ] **4. Írd meg az első változatot**

  Zárd be a kérést. Írd a szerkesztőbe, hogy „Pénteken 40 percet töltöttem két fájl összevetésével. A következő héten már öt perc alatt végeztem.” Ments a **Ctrl+S** billentyűkkel.

  *Elvárt eredmény* — Megjelenik a **v1**. A Források között az eredeti jegyzet megmarad.

- [ ] **5. Ments második változatot**

  Írj hozzá egy bekezdést. „A szkript megkeresi az eltéréseket. A hibás sorokról továbbra is én döntök.” A **Mi változott?** mezőbe írd be, hogy „Ki dönt a hibákról?”, majd ments.

  *Elvárt eredmény* — A legújabb változat a **v2**. A verziószámra kattintva az első szöveget is megtalálod.

- [ ] **6. Hasonlítsd össze a két szöveget**

  Válaszd a **v1** változatot, majd az **Összehasonlítás** gombot. Lépj vissza a szöveghez és válaszd a legújabb verziót.

  *Elvárt eredmény* — A különbségben megjelenik az új bekezdés. A v1 csak olvasható, a v2 tovább szerkeszthető.

- [ ] **7. Hagyd jóvá a v2-t**

  Olvasd végig a mentett v2-t. Az ehhez a próbához tartozó indítóablakban nyomj **K**-t. A 10 karakteres kódot csak az **Átnézés** mezőjébe írd. Kattints a **v2 jóváhagyása** gombra.

  *Elvárt eredmény* — A jóváhagyás a v2 pontos szövegére érvényes. A kód 15 másodpercig látható, K-val újra előhívható. Újraindításkor megváltozik.

- [ ] **8. Ellenőrizd a vágólapot**

  Válaszd a **Jóváhagyott szöveg másolása** gombot, majd illeszd a szöveget egy üres Jegyzettömbbe. Hasonlítsd össze a v2-vel. A próbához itt megállhatsz.

  *Elvárt eredmény* — A bekezdések és szavak egyeznek, a kérés és a változásjegyzet kimarad. Ehhez nem kell terv vagy LinkedIn-fiók.

## 2. Navigáció és ötletgyűjtés

- [ ] **9. Keress ékezet nélkül**

  Nyomj **Ctrl+K**-t és írd be, hogy „penteki”. A nyilakkal és az Enterrel válaszd ki a címet. Próbálj ki egy biztosan nem létező címet, majd töröld a keresést.

  *Elvárt eredmény* — A kereső ékezet nélkül megtalálja a próbát. A szűrés nem zárja be a megnyitott kéziratot. A keresés a teljes mentett gyűjteményre kiterjed, száz találatonként lapozhatsz. A régi verzióban szereplő kifejezést is próbáld ki.

- [ ] **10. Válts munkalistát**

  Válts az **Összes bejegyzés**, **Ötletek**, **Vázlatok**, **Javítandók**, **Jóváhagyottak**, **Megjelent posztok** és **Archívum** között.

  *Elvárt eredmény* — A listát a mentett állapot határozza meg. A jóváhagyott próbát a Jóváhagyottak között találod, amíg újra nem módosítod.

- [ ] **11. Vedd fel a következő ötletet cím nélkül**

  Nyomj **Alt+N**-t. Írj legalább három karaktert, zárd be Esc-pel és nyisd újra az ablakot. Hagyd üresen a címet. Válaszd a **Mentés és AI-kérés** gombot.

  *Elvárt eredmény* — Ha elérhető a böngésző tárhelye, visszakapod a félbehagyott szöveget. A mentett ötlet első sorából rövid cím készül, a kérés megnyílik.

- [ ] **12. Ments kutatási jegyzetet**

  Az **Új ötlet → Kutatás** nézetben adj meg egy témát, saját jegyzetet és két linket külön sorokban, például https://example.org/a és https://example.org/b. Mentsd későbbre.

  *Elvárt eredmény* — Egyetlen tétel készül két forrással. A kutatáshoz 1–20 HTTP- vagy HTTPS-link szükséges. A rendszer a szöveget és a hivatkozásokat tárolja, az állításokat te ellenőrzöd.

- [ ] **13. Ellenőrizd a forráskorlátokat**

  Ugyanahhoz a kutatáshoz próbáld újból hozzáadni az első linket. Utána nézd meg a jóváhagyott PRÓBA tételt.

  *Elvárt eredmény* — A duplikált forrás elutasítást kap. A tételhez legfeljebb 20 forrás adható. Jóváhagyott szövegnél előbb vissza kell vonni a döntést, archívumban és régi verziónál nincs hozzáadás.

- [ ] **14. Dolgozz billentyűzetről és sötét módban**

  A lista alján válts témát. Töltsd újra az oldalt. A Tab billentyűvel keresd a szerkesztőre ugrást, próbáld ki az **Alt+F** fókusznézetet és az **Esc** billentyűt.

  *Elvárt eredmény* — A témaválasztás megmarad. A fókusznézetben több hely jut az íráshoz. Az Esc az aktív ablakot vagy panelt zárja be, illetve kilép a fókusznézetből.

## 3. Saját hang, ChatGPT és Claude

- [ ] **15. Állítsd be, kinek írsz**

  A **Beállítások → Írási stílus** résznél válassz magyar vagy angol nyelvet és célközönséget. Írj konkrét kérést, például „Egy mérnöki döntéssel kezdj. Kerüld a közhelyeket és a kötelező zárókérdést.” Válaszd a **Profil mentése** gombot.

  *Elvárt eredmény* — Az újonnan előkészített kérésben megjelennek a választott írási szempontok. A nyelv a kért posztra vonatkozik.

- [ ] **16. Adj hozzá írásmintát**

  A **Profil és korábbi posztok** nézetben írj kitalált hátteret, majd adj hozzá egy címet, témákat és mintaszöveget. Hagyd kikapcsolva a **Használja írásmintaként** jelölőt. Kattints a **Profil és posztok mentése** gombra.

  *Elvárt eredmény* — A minta megmarad, de nem szerepel az MCP alapértelmezett írásmintái között. A legfeljebb 50 elemű gyűjteményt és a stílust külön kell menteni. A minták eltávolíthatók.

- [ ] **17. Nézd meg, mit adsz át**

  Egy szerkeszthető ötletnél nyiss új **ChatGPT / Claude** kérést. Olvasd végig, szükség esetén törölj minden belső adatot és azonosítható részletet.

  *Elvárt eredmény* — A sima kérésben szerepelhet az ötlet, a stílus, a közönség, a forrás, a legújabb mentett szöveg és a hozzá tartozó visszajelzés. A teljes szakmai háttér, mintatár és verziótörténet automatikusan nem kerül bele.

- [ ] **18. Kérj két megközelítést**

  Kapcsold be az **Előbb nézőpontokat kérek** lehetőséget és válaszd a kettőt. Írj hozzá egy mondatot. Kapcsold ki, majd vissza. Válts az MCP-kapcsolat nézetre is, küldés nélkül.

  *Elvárt eredmény* — A rövid kérés két irányt és nyitómondatokat kér. A két módon belül a teljes és a két nézőpontos kérés külön szerkeszthető, amíg az ablak nyitva van. Bezáráskor a módosítások elvesznek.

- [ ] **19. Hasonlítsd össze a saját két asszisztensedet**

  Választható külső próba. Ugyanazt az átnézett, kizárólag kitalált példát másold két új beszélgetésbe, egyszer a ChatGPT-be és egyszer a Claude-ba. A választott választ illeszd vissza a poszt szövegébe, majd mentsd.

  *Elvárt eredmény* — Te döntöd el, mikor küldöd el a kérést. Jegyezd fel, melyik válaszban volt kevesebb kitalált részlet, melyik hangzott természetesebben, és hány percig javítottad.

- [ ] **20. Kérj konkrét javítást**

  Ha még nincs másik vázlatod, nyisd meg a cím nélkül mentett ötletet, írj bele egy rövid szöveget és mentsd. Egy mentett, még jóvá nem hagyott vázlatnál írd az **Átnézés → Mit változtatnál?** mezőbe, hogy „Kezdd az első hibás sorral, és hagyd el az utolsó kérdést.” Válaszd a **Mentés és AI-kérés** gombot.

  *Elvárt eredmény* — A tétel a Javítandók közé kerül, a javítási kérés tartalmazza a visszajelzést. Új változat mentéséig nincs jóváhagyás. Ez a kérés csak erre a verzióra vonatkozik.

## 4. Mentés, verziók és ütközések

- [ ] **21. Folytasd a félbehagyott szöveget**

  Egy másik, szerkeszthető vázlatot módosíts mentés nélkül. Várd meg a helyi tárolás jelzését, majd töltsd újra a lapot ugyanabban a böngészőben.

  *Elvárt eredmény* — A böngésző újranyitja a legutóbbi aktív tételt, ha még a legutóbbi száz között van. A **Helyi módosítás** ezen az eszközön él. A **Mentve** állapot jelenti az adatbázisba írt verziót.

- [ ] **22. Ellenőrizd a helyi változtatásokat**

  Helyi módosításnál nyisd meg az **Összehasonlítás** nézetet. Térj vissza, majd a változásjegyzet melletti elvetés gombbal csak a próbaszöveget dobd el.

  *Elvárt eredmény* — Az összevetés a mentett és a helyi szöveget mutatja. Az áthúzás törlést, az aláhúzás betoldást jelez. Az elvetés megerősítést kér és visszahozza a mentett példányt.

- [ ] **23. Hozz vissza egy régi bekezdést**

  Egy másik próbatételnél ments két különböző változatot. Válassz korábbi verziót. A **⋯ → Másolás szerkesztéshez** funkcióval vidd át a szöveget ideiglenesen a Jegyzettömbbe. A legújabb verzióba illeszd be a szükséges részt, majd mentsd.

  *Elvárt eredmény* — A régi szöveg változatlanul elérhető. Új számozott változat készül. A szerkesztési másolat önmagában nem jelent jóváhagyást.

- [ ] **24. Próbálj hosszú szöveget**

  Egy másik próbatételben ismételj meg egy rövid bekezdést, amíg átléped a 3000 karaktert. Figyeld a szó- és karakterszámot.

  *Elvárt eredmény* — A hosszjelzés figyelmeztet, a munka folytatható. Egy szövegváltozat legfeljebb 50 000 karakter lehet.

- [ ] **25. Szimulálj két szerzőablakot**

  Nyisd meg ugyanazt a próbavázlatot normál és privát ablakban. Az elsőben írj mentés nélkül, a másodikban módosíts és ments. Térj vissza az elsőbe, szükség esetén várj 15 másodpercet vagy válaszd a **⋯ → Frissítés** műveletet.

  *Elvárt eredmény* — Az első ablak jelzi az új verziót, a helyi példány megmarad. Nincs automatikus felülírás vagy jóváhagyás.

- [ ] **26. Oldd fel az ütközést**

  Hasonlítsd össze a két szöveget. Ha kell, készíts saját másolatot. Válaszd a **Helyi szöveg megtartása** lehetőséget, dolgozd össze a változásokat, majd ments.

  *Elvárt eredmény* — Az új mentés mellett a másik ablak változata is megmarad. A **Mentett verzió megnyitása** választás megerősítés után eldobja a helyi módosítást.

- [ ] **27. Nézd meg a mentési hibát**

  Választható próba. A Chrome fejlesztői eszközeiben csak a próbalapon válts Offline módra. Írj a tesztvázlatba és ments. A lap újratöltése nélkül kapcsold vissza a hálózatot és ismételd meg a mentést.

  *Elvárt eredmény* — A sikertelen mentésről jelzést kapsz. Újracsatlakozás után ellenőrizd a szöveget és a verziószámot. Egyetlen új mentésnek kell megjelennie. A teljes alkalmazás offline használatra nem alkalmas.

## 5. Jóváhagyás, megjelenés és mérés

- [ ] **28. Vond vissza a döntésedet**

  A jóváhagyott PRÓBA tételben válaszd a **⋯ → Jóváhagyás** nézetet, majd a visszaforduló nyilat. Erősítsd meg a visszavonást. Ezután hagyd jóvá újra a változatot.

  *Elvárt eredmény* — A visszavonás megszünteti az aktív jóváhagyást és érvényteleníti az esetleges helyi tervet. A korábbi döntés az eseménynaplóban látható.

- [ ] **29. Tervezz időpontot**

  Válaszd a **Megjelenés → Tervezett időpont** mezőt. Adj meg egy jövőbeli időpontot, majd **Terv mentése**.

  *Elvárt eredmény* — A helyi terv mutatja az időpontot, az időzónát és a pontos verziót. A LinkedInen semmi sem változik.

- [ ] **30. Próbáld ki az időzítés jelzését**

  Csak a külön próbaadatbázisban írj az időzítés mezőjébe „Szimulált időzítés” megjegyzést, majd kattints az **Időzítettem a LinkedInen** gombra.

  *Elvárt eredmény* — A műhely nyilvántartja a visszaigazolást. Saját munkában ezt csak tényleges LinkedIn-időzítés után tedd meg.

- [ ] **31. Módosíts időzítés után**

  Írj még egy mondatot a PRÓBA tételbe és mentsd a **v3**-at. Töltsd újra a lapot. A szimulációnál válaszd az **Ellenőriztem a LinkedInen** lehetőséget.

  *Elvárt eredmény* — A régi jóváhagyás és a helyi terv érvénytelen. A jelzés visszaigazolásig megmarad. Valódi időzítésnél külön ellenőrizd, módosítsd vagy töröld a LinkedInen lévő példányt.

- [ ] **32. Rögzíts megjelenést terv nélkül**

  Kizárólag a próbában hagyd jóvá a v3-at. A **Megjelenés** nézetben hagyd üresen a hivatkozást és válaszd a **Most tettem közzé** gombot.

  *Elvárt eredmény* — A tétel megjelenik a **Megjelent posztok** között. A saját munkatérben ezt csak valódi posztolás után használd. A poszt LinkedIn-címe opcionális.

- [ ] **33. Rögzíts megjelenést tervvel**

  Egy második próbatétel jóváhagyása után ments tervet. A próbaadatbázisban adj publikálási megjegyzést és válaszd a **Már közzétettem** gombot.

  *Elvárt eredmény* — Az adott tervhez és verzióhoz kerül a megjelenés. A LinkedIn megnyitása külön hivatkozás. A posztolást és időzítést mindig te végzed.

- [ ] **34. Mérj kétszer**

  Egy megjelent próbatétel **Eredmények** nézetében rögzíts 120 megjelenést, 5 reakciót, 2 hozzászólást, 1 megosztást és egy megfigyelést. Válaszd az **Eredmények mentése** gombot. Ismételd meg 180 megjelenéssel.

  *Elvárt eredmény* — Két dátumozott mérés látszik, a frissebb van felül. A számokat és a szöveges megfigyelést kézzel viszed be.

- [ ] **35. Nézd meg a műveleteket és használd újra az ötletet**

  A **⋯ → Eseménynapló** alatt ellenőrizd a mentések és döntések sorrendjét. Utána válaszd a **⋯ → Új ötlet ebből** menüpontot.

  *Elvárt eredmény* — Új felvétel nyílik az eredeti gondolattal. Ha már van félbehagyott ötleted, előbb azzal foglalkozz. A régi verziók, engedélyek és mérések a régi tételnél maradnak.

- [ ] **36. Archiválj egy felesleges próbát**

  Válassz egy tesztötletet, amelyről lemondanál. Kattints a **⋯ → Archiválás** lehetőségre, erősítsd meg, majd keresd meg az **Archívum** szűrővel.

  *Elvárt eredmény* — Kikerül az aktív listából, az előzményeket továbbra is elolvashatod. A webes felületen nincs végleges törlés vagy közvetlen visszaállítás.

## 6. Adatok, telefon és opcionális kapcsolatok

- [ ] **37. Exportáld a mentett munkát**

  Nyisd meg a **Beállítások → Posztok és profil mentése** részt. A letöltött JSON-ban keress rá a próbacímre. Az exportot csak biztonságos helyen nyisd meg.

  *Elvárt eredmény* — Megtalálod az adatbázisba mentett munkát, a profilt és a régi posztokat is. A böngésző helyi módosításai kimaradnak. Jelenleg nincs webes JSON-import.

- [ ] **38. Ellenőrizd a valódi biztonsági mentést**

  A helyreállítási útmutató alapján a próbaadatbázis útvonalát használd forrásnak. Állítsd le az írást. Készíts SQLite-mentést, majd másold vissza egy teljesen új fájlba. Ezt külön próbában nyisd meg.

  *Elvárt eredmény* — Az új példányban a legutóbbi változat, források, jóváhagyások, események és mérések megegyeznek. A régi fájl érintetlen marad. A GitHubon a kódot tárolod, a posztjaidat külön kell mentened.

- [ ] **39. Próbáld ki a mobilnézetet gépen**

  Szűkítsd le a böngészőt kb. 390 képpont szélességre. A bal nyíllal nyisd meg a listát, a **+** gombbal rögzíts egy ötletet és mentsd későbbre.

  *Elvárt eredmény* — A bejegyzést egy oszlopban tudod olvasni. A könyv a forrásokat, az üzenetikon az AI-kérést nyitja. Mentett ötletnél keresd a **Kérés előkészítése** gombot.

- [ ] **40. Próbáld ki valódi telefonon**

  Külön beállítás után, ébren lévő PC mellett nyisd meg a Tailscale privát HTTPS-címét mobilnetről. Először az elkülönített munkatérben egy kitalált ötletet ments. Gépen frissítsd a listát.

  *Elvárt eredmény* — A gépen ugyanaz a mentett ötlet látszik. A telefonon a 127.0.0.1 magát a telefont jelenti. A telefonos útmutató először ezzel az elkülönített próbamunkatérrel indul. Csak saját, megbízható eszközökről engedj hozzáférést.

- [ ] **41. Ellenőrizd a csatlakoztatott asszisztenst**

  Külön beállítás után csak az ellenőrzötten azonos, elkülönített próbaadatbázisra mutató MCP-klienssel tesztelj. Kérd az eszközlistát. Ellenőrizd, hogy egy egyedi privát próbacím rejtve marad. Engedélyezd hozzá a weben az AI-hozzáférést, majd kérd a keresés ismétlését és egy v1 mentését ugyanoda. A weben frissíts.

  *Elvárt eredmény* — Kilenc eszköz érhető el. Az új vázlat átnézésre vár. A csatlakoztatott asszisztens a megengedett írásmintákat és a szakmai hátteret is olvashatja. Jóváhagyást, publikálást, exportot és profilkezelést nem végezhet az MCP-eszközökkel.

## Amit még érdemes tudni

- Az ötlet 3–6000, a külön megadott cím legfeljebb 160 karakter. Kutatásnál a téma 3–160, a jegyzet 3–50 000 karakter. Egy forrás megjegyzése legfeljebb 2000 karakter.
- A szerver a mentett verziót és annak tartalmi lenyomatát is ellenőrzi. Próbálj hibás kódot, korábbi változatot vagy mentetlen szöveget jóváhagyni. Mindhárom esetben a végső jóváhagyásnak el kell maradnia. A végleges másolás az aktuális jóváhagyást újból ellenőrzi.
- Az azonos mentési kérés hálózati újraküldése ellen van védelem. Külön elküldött, azonos szövegű ötletek ettől még önálló tételek lehetnek.
- A helyi példány az adott böngészőhöz, webcímhez és fiókhoz tartozik. Tárhelyhiba esetén bezárás előtt másold ki a szöveget. A profilablakban végzett módosításokat külön mentsd. Másik eszközön csak a mentett adatok érhetők el.
- A normál SQLite-adatbázis alaphelye `backend/.data/contentops.db`. A saját adatbázis, a letöltött export és a mentések maradjanak a Git-tárolón kívül. A [helyreállítási próba](RECOVERY.md) során a fenti tesztadatbázisnál a forrás `$source = $adatbazis` legyen, ugyanabban a PowerShell-ablakban.
- A [telefonos útmutató](TELEFON_TAILSCALE_HU.md) az ébren lévő géphez ad privát elérést. Az opcionális [felhős üzem](DEPLOYMENT_HU.md) külön PostgreSQL-t, azonosítást és telepítést igényel. A helyi fájl automatikusan nem költözik át.

### A kilenc MCP-eszköz

Az **MCP-kapcsolat** gomb szöveget készít egy előre beállított kliensnek. A webes indító a külön kliens adatbázis-útvonalát nem állítja át. Az első írás előtt ellenőrizd az adatbázisokat az [MCP-útmutató](MCP_HU.md) és a [próbák](MCP_EVALUATION.md) alapján. A helyi kapcsolathoz használható külön folyamat vagy helyi HTTP-szerver. A távoli kapcsolat külön beállítást igényel.

| Eszköz | Feladat |
| --- | --- |
| `contentops_capture_idea` | Ötlet mentése |
| `contentops_capture_research` | Kutatás mentése vagy forrás csatolása |
| `contentops_list_content_items` | Bejegyzések listázása |
| `contentops_get_content_item` | Eredeti ötlet, legújabb szöveg és választható források, visszajelzések olvasása |
| `contentops_get_writing_context` | Írási profil, háttér és engedélyezett minták lekérése |
| `contentops_save_draft_version` | Új változat mentése a beolvasott verzió alapján |
| `contentops_request_changes` | Javítás kérése |
| `contentops_search_knowledge` | Engedélyezett jegyzetek szűrése |
| `contentops_get_knowledge` | Egy engedélyezett jegyzet és a források azonosítói |

## Hogyan tovább?

1. **Az első saját poszt** — Készíts mentést a már használt munkatérről. Adj meg egy célközönséget és 3–5 saját, megosztható írásmintát. Válassz egy valós mérnöki döntést. Mi volt a gond, mit próbáltál, mit mértél, mit csinálnál most másként?
2. **Az első hét** — Próbáld ki ugyanazt a rövid, megosztható kérést a ChatGPT-vel és a Claude-dal. Hasonlítsd össze a szükséges javításokat, a ráfordított időt és a hangnemet. Ellenőrizd az adatokat, a végleges változatot te hagyd jóvá.
3. **Négy hét használat** — Hetente legalább három valódi jegyzetet készíts, összesen legalább tizenkettőt. Két posztot alapozz rájuk. A [próba ellenőrzőlistája](TUDASTAR_HU.md) segít összevetni a visszakeresést és a rögzítés idejét a megszokott módszereddel.
4. **A következő fejlesztés** — Azt fejleszd, ami többször akadályozott. Gyakori másolásnál próbálj ki egy MCP-klienst. Ha útközben maradnak ki ötletek, teszteld a privát telefonos elérést. Száz tétel felett próbáld ki a lapozást és a teljes szövegű keresést. A folyamatosan elérhető tárhely akkor indokolt, ha az alvó gép miatt rendszeresen kiesik a munka.

[Használati útmutató](HASZNALATI_UTMUTATO.md) · [Indítás és hibaelhárítás](INDITAS.md) · [Mentés és visszaállítás](RECOVERY.md)
