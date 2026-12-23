# Privát ötletmentés telefonról

**Napi használat** · A Windows-gép legyen ébren, legyen hálózata, fusson a ContentOps és mindkét eszközön a Tailscale. Nyisd meg a telefonon a mentett `/?capture=1` könyvjelzőt, diktálj egy mondatot, majd válaszd a **Mentés későbbre** gombot. A gépen fókuszváltáskor vagy a következő frissítéskor megjelenik az ötlet. A mentésig a szöveg csak a telefon böngészőjében van. A telefon diktálásának adatkezelése a billentyűzet beállításaitól függ.

## Mielőtt bekapcsolnád

A [Personal csomag](https://tailscale.com/pricing) a szolgáltató szerint magáncélú, nem kereskedelmi használat mellett ingyenes. Csak akkor folytasd, ha ez rád érvényes vagy van jogosult, további díj nélküli hozzáférésed. Ügyfélmunka esetén ne számolj automatikusan ingyenességgel. Fizetés, próba és kártyaadat nélkül is felírhatod az ötletet a telefon helyi jegyzeteibe, majd a géphez érve bemásolhatod.

**A helyi alkalmazás az elérhető hálózatban bízik.** A szerkesztéshez és az exporthoz nincs külön bejelentkezés. A jóváhagyási kód kizárólag a jóváhagyási műveletet védi. A telefon zárolása, az erős fiókhitelesítés és a hálózati jogosultság korlátozása alapvető. Az előkészítés során nem telepítettünk hálózati programot és nem módosítottunk tűzfalat.

1. Ha vállalod a telepítést, a [hivatalos klienssel](https://tailscale.com/download) jelentkezz be Windows és iOS vagy Android alatt ugyanabba a saját, kizárólag a két megbízható eszközt tartalmazó személyes hálózatba. Használj többtényezős bejelentkezést. A Machines listában ellenőrizd a gépek nevét, megosztásait és címét. Idegen vagy céges hálózaton ne kísérletezz.
2. A [hozzáférési szabályok](https://tailscale.com/docs/features/access-control/acls) alapértelmezésben minden eszközt átengedhetnek. A [Grants](https://tailscale.com/docs/features/access-control/grants) beállításban a telefon saját Tailscale-címéről kizárólag a PC saját Tailscale-címének TCP 443 portját engedd. A régi, széles hozzáférést egy új szabály hozzáadása önmagában nem szünteti meg. Csak saját, külön hálózaton változtass, az eredeti szabályzatot előbb mentsd el. Az alábbi részletben mindkét címet cseréld a Machines listában látott címre, és a konzolban ellenőrizd a szabály érvényességét. Ha nem tudod kizárni a többi eszközt, állj meg.

   ```json
   {
     "acls": [],
     "grants": [
       { "src": ["100.64.0.10"], "dst": ["100.64.0.11"], "ip": ["tcp:443"] }
     ]
   }
   ```

3. A [Serve](https://tailscale.com/docs/features/tailscale-serve) privát HTTPS-címet ad a hálózaton belül. A tanúsítványhoz szükség lehet MagicDNS és HTTPS engedélyezésére. A teljes gépnév megjelenhet a [nyilvános tanúsítványnaplóban](https://tailscale.com/docs/how-to/set-up-https-certificates), ezért előbb válassz semleges gépnevet. A tartalom ettől még privát marad. Ne engedélyezd a Funnelt. Ne nyiss router- vagy tűzfalportot. Az API és az MCP maradjon kizárólag a helyi gépen.

## Első alkalommal csak mintaadatokkal

Indítsd el a [külön próbát](PROBA_HU.md) az ott megadott paranccsal. Ellenőrizd a [próbawebet](http://127.0.0.1:18537/). PowerShellben futtasd az alábbi két állapotlekérdezést.

```powershell
tailscale status
tailscale serve status
```

Ha a 443-as cím már használatban van, hagyd érintetlenül. Üres beállításnál indítsd az előtérben a [privát továbbítást](https://tailscale.com/docs/reference/tailscale-cli/serve).

```powershell
tailscale serve --https=443 http://127.0.0.1:18537
```

- A parancs által kiírt pontos `https://…ts.net` címet használd. Kapcsold ki a telefon Wi-Fijét. Tailscale nélkül új privát lapon a címnek elérhetetlennek kell lennie. Ha elérhető, azonnal állítsd le az előtérben futó megosztást a Ctrl+C billentyűkkel.
- Kapcsold be a telefon Tailscale-kapcsolatát. A privát cím végére írd a `/?capture=1` részt. A cél a megnyitástól az igazolt mentésig 15 másodpercen belüli rövid rögzítés. Mérd háromszor külön rövid mondattal. A gépen keress rá mindháromra, és a telefonon újratöltés után is ellenőrizd a mentést. Az operációs rendszer egyes kezdőképernyős ikonjai a főoldalt nyitják, ilyenkor ments pontos böngészőkönyvjelzőt.
- Ha csak olvasni tudsz vagy 403-at kapsz, ellenőrizd a megosztott webportot, a pontos HTTPS-címet és a gépnév továbbítását. Az eredetellenőrzést ne kapcsold ki. Ha nincs kapcsolat, ellenőrizd az alvó állapotot, a privát hálózatot és a lejárt eszközhitelesítést. Az átviteli hibánál tartsd nyitva a lapot, másold ki az ötletet, majd ellenőrizd a gépen a mentést, mielőtt újra próbálkozol.
- Zárd le a próbát Ctrl+C-vel és ellenőrizd a `tailscale serve status` kimenetét. A telefonnál a próba és a saját munkatér ugyanarra a címre kerülhet. A próbát privát böngészőablakban végezd, majd zárd be, hogy ne keveredjenek a helyi munkapéldányok.

## Rendszeres használat a saját munkatérrel

Indítsd a projekt gyökeréből a **ContentOps.cmd** fájlt, ellenőrizd a [helyi webet](http://127.0.0.1:3000), majd csak a sikeres próba után futtasd a következő parancsot.

```powershell
tailscale serve --https=443 http://127.0.0.1:3000
```

Hagyd nyitva az ablakot. Ctrl+C után a továbbítás megszűnik. Ha a 3000-es port kizárólag a ContentOpsé, a parancsban a `serve` után hozzáadható a `--bg` kapcsoló. Ez újraindítás után is aktív marad, és minden más alkalmazást is továbbítana, amely később ezt a portot foglalja el. Ilyenkor leállításkor csak a saját beállításodat kapcsold ki.

```powershell
tailscale serve --https=443 off
tailscale serve status
```

Elveszett telefon esetén vond vissza az eszköz hozzáférését, és állítsd le a továbbítást. Ne használd a `serve reset` parancsot más megosztások mellett. A privát webcím önmagában nem ad ChatGPT- vagy Claude-felhőkapcsolatot. Fizikai mobilnetes próba ezen a gépen még nem történt.
