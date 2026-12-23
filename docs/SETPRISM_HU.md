# SetPrism · 18 perces átvételi próba

> **Tudástár és hozzáférés.** Az [ötperces próba](TUDASTAR_HU.md) bemutatja az új jegyzeteket és az elkülönített indítást. Minden új és frissítéskor átvett tétel privátként indul. Az AI-lépések előtt a **Hozzáférés és törlés → Megosztható** alatt engedélyezd az **AI-hozzáférést**. A jóváhagyott szöveg külső felhasználásához és a megjelenés rögzítéséhez külön kell a **Külső poszthoz felhasználható** jelölés. A kódot az indítóban a **K** mutatja meg.

**Cél** · Egy új ötletből legyen egy kézzel jóváhagyott angol poszt, melynek forrása megvan, változatai összehasonlíthatók és egy félbehagyott mondat újratöltés után is elérhető. A próba közben végig maradj a külön tesztadatbázisban. Semmit ne tegyél közzé.

A példa kitalált. Az edzés megterhelésének szubjektív értékelését RPE-nek nevezzük. A próba **nem igazol** SetPrism-funkciót, éles felhasználót vagy eredményt. A példalink helykitöltő. Valódi posztnál előbb ellenőrizd a nevet, kódot, forrást és a saját tapasztalatot.

A `SetPrism.cmd` és a hozzá tartozó adatbázis a korábbi helyi bemutató része volt. A GitHubról letöltött projektben az [üres próbamunkateret](PROBA_HU.md) indítsd, hagyd ki a két előkészítő lépést, majd az alábbi **2–5 perc** résztől kövesd a folyamatot a saját próbád címén. Az eredeti előnézetre mutató link helyett válaszd az **Új ötlet** gombot.

## 0–2 perc · Indítás

1. Nyisd meg az átadás mappájában a **SetPrism.cmd** fájlt vagy a [már futó előnézetet](http://127.0.0.1:19627/). A cím végén **19627** legyen. A 3000-es port a saját alkalmazásodé lehet. A parancsablak maradjon nyitva. A **B** megnyitja a webet, a **K** röviden megmutatja a kódot, a **Q** leállítja a próbát.
2. Ellenőrizd a **SetPrism · Mit jelent az üres mező?** mintát a listában. Ebben már van v1 és v2, az utóbbi egy angol poszt. Ha nincs még összekötve a kliens, az alábbi kézi út rögtön használható. A fiók egyszeri [bekötését](MCP_HU.md) külön végezd.

## 2–5 perc · Rögzítés és keresés

1. Nyisd meg az [ötletablakot](http://127.0.0.1:19627/?capture=1), a **Kutatás** fület válaszd. A témához írd be, hogy **SetPrism próba 01**. Ismétléskor használj új sorszámot.
2. A jegyzetbe másold be az alábbi szöveget. Forráslinknek add meg a `https://example.org/setprism/coverage-01` címet, majd válaszd a **Mentés későbbre** gombot.

> Kitalált példa. Két szett került az edzésnaplóba. Az első RPE értéke 8, a második üres. Azt szeretném, hogy az átlag mellett a kitöltöttség is látszódjon. Az üres mező nem nulla. A link helykitöltő. Ne állíts semmit éles működésről vagy eredményről.

3. **Ctrl K**, majd `kitoltottseg`. Nyisd meg a találatot. A Forrásoknál ellenőrizd a pontos URL-t. Még nincs verzió.

## 5–9 perc · Három irány és egy vázlat

Nyisd meg az **AI-kérés** ablakot. A **Mit adok át?** alatt jelöld be a szakterületeket. A személyes háttér, tények és írásminta maradjon ki. A nyelv angol legyen. Kapcsold be az **Előbb nézőpontokat kérek** lehetőséget, válaszd a hármat. Ellenőrizd a kérés szövegét, majd csak az egyik utat használd.

- **MCP** · Másold a kérést a `contentops-trial` eszközökkel rendelkező kliensbe. Nézd meg az eszközparamétereket. A három irány után még ne legyen v1. A választás után kapcsold ki a nézőpontokat, a megjelenő új kérés elejére írd a döntésedet, például „A második irányt választom. A példában a kitöltöttségen legyen a hangsúly.” Küldd el ugyanoda. Ellenőrizd az azonosítót, az első alapérték `source`, a cél egy új verzió. A weben frissíts. Ha a kliens csak szöveget adott, ellenőrizd, történt-e mentés, mielőtt kézzel mentenél.
- **ChatGPT / Claude** · Olvasd át a másolandó szöveget. Másold be a beszélgetésbe, válaszd ki az egyik felvetést, majd kérj 80–120 szavas angol posztot. Csak a posztot illeszd a szerkesztőbe. **Ctrl S** menti a v1-et.
- **Keret nélkül** · Válassz az üres mező jelentése, a diagram félreérthetősége és a kitöltöttség megjelenítése közül. Az utóbbihoz az alábbi előre megírt tesztszöveget is beillesztheted. Ez a szerkesztőt ellenőrzi, a modellkapcsolatot külön kell kipróbálnod.

> In today’s data-driven world, a single number can hide missing information.
>
> Imagine logging two sets in SetPrism. You rate the first one an 8 for effort and leave the second blank. An average of 8 looks precise, but it describes only one set.
>
> I’d put “1 of 2 sets rated” next to the average and keep the missing value empty. It takes a few more characters to show how much of the session the number actually describes.
>
> What do you think?

**Elvárt eredmény** · egyetlen v1, változatlan eredeti jegyzet és forrás, jóváhagyás nélkül. Talált-e ki az asszisztens számot, éles funkciót vagy személyes eredményt? Ha igen, ezt jegyezd fel, és javítsd.

## 9–13 perc · Helyreállítás és előnézet

1. Az első bekezdést cseréld erre a mondatra. „An average of 8 can describe just one of two sets.” Töröld a sablonos zárókérdést. **Még ne ments.** Frissíts ugyanazon a lapon. A módosítás maradjon látható, az állapot továbbra is helyi, a verzió v1. Ha másik ablakból térsz vissza, bontsd ki a **Másik helyi példány** részt, olvasd el, majd válaszd az átvételt.
2. Nyisd meg a szem ikont. Ellenőrizd az **Asztali**, **Mobil**, **Tovább** és **Kevesebb** nézeteket. Próbálj ki egy emojit és hosszú linket. A link inaktív, a tördelés és a számláló közelítő. Az **Esc** után a szöveg változatlan.
3. **Összehasonlítás**, majd **Vissza**. A változás leírásába írd be, hogy „Közvetlen nyitás, konkrét példa”. Ments v2-t. A verziólistában v1 csak olvasható, a v2 aktív.

## 13–16 perc · Jóváhagyás

Válaszd az **Átnézés** gombot. A próbaindító ablakban nyomj **K**-t, a kódot kizárólag a webes jóváhagyási mezőben add meg. Hagyd jóvá a v2-t. A jóváhagyott szöveg másolásával ellenőrizheted a vágólapot egy helyi jegyzetben. A LinkedInt ne nyisd meg, közzétételt ne jelölj.

A **⋯ → Szerkesztési döntések** alatt válaszd ki a v1-et. Ellenőrizd a két szöveget. Ha szeretnél, kérj egy javaslatot a kitakart párral. A **Beállítások → Írási stílus → Új stílusjavaslat átnézése** mezőben egy kipróbálható javaslat „Start with the exact decision the reader needs to understand.” A mező kitöltése nem írja át a stílust. A hozzáadáshoz fogadd el, majd mentsd külön a profilt. Valódi profilon csak több posztnál visszatérő mintát érdemes átvenni.

## 16–18 perc · Védelmek és lezárás

- A Beállításokban ellenőrizd a napi mentés dátumát. Az első sikeres napi írás pillanatképe a napi másolat. A legutóbbi v2 biztos megőrzéséhez készíts [külön kézi mentést](RECOVERY.md) a kiválasztott próbaadatbázisról.
- Ha tesztelni szeretnéd a jóváhagyás érvénytelenítését, módosíts egy szót, majd ments v3-at. A v2 az előzményben marad, az új változatot ismét jóvá kell hagyni. A próbaállapot a következő indításra megmarad.
- Jegyezd fel a használt klienst, a ténylegesen meghívott eszközöket, a mentett verziót, az első saját mondatodat és azt az egy dolgot, amit legközelebb másként kérnél. Távolítsd el az ideiglenes MCP-regisztrációt, majd állítsd le a próbát **Q**-val.
