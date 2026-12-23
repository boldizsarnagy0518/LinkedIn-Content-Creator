# ContentOps Windows alatt

Kezdéshez használd az [ötperces Tudástár-próbát](TUDASTAR_HU.md). Ha csak tesztelsz, a `--preview-db` vagy a `--development` kapcsolót válaszd. A dupla kattintás a személyes fájlt használja.

## Mindennapi indítás

Kattints duplán a projekt gyökerében található [ContentOps.cmd](../ContentOps.cmd) fájlra. Az indító a saját munkateredet nyitja meg (`backend\.data\contentops.db`, vagy a `backend\.env` fájlban megadott `CONTENTOPS_DB_PATH`). Az indítóablak első sorai között ezt „Munkatér · személyes” jelzi. Első alkalommal és változás után elkészíti a webes felületet. Megvárja az API-t és a weben át betöltött írási profilt, majd megnyitja a [munkateret](http://127.0.0.1:3000). Az ablakot hagyd nyitva.

| Billentyű az indítóablakban | Művelet |
| --- | --- |
| **B** | Újra megnyitja a böngészőt. |
| **K** | 15 másodpercre megmutatja a jóváhagyási kódot. Egy másik billentyű elrejti. |
| **Q** | Leállítja a két saját szolgáltatást. Előtte mentsd el az új szövegváltozatot. |

A kód indításonként változik. Képernyőmegosztás alatt ne jelenítsd meg. Csak a jóváhagyásnál, a hozzáférés módosításánál vagy a végleges törlésnél kérő mezőbe írd be. Az első sikeres használat után a böngészőlap megjegyzi, amíg a lapot újra nem töltöd vagy be nem zárod. Az indító újraindítása után új kódot kér. Az **Elfelejtés** gomb azonnal törli. A böngésző bezárása önmagában nem állítja le a szolgáltatásokat.

## Munkaterek

| Indítás | Adatbázis | Webcím |
| --- | --- | --- |
| Dupla kattintás vagy `.\ContentOps.cmd` | Saját munkatér | http://127.0.0.1:3000 |
| `.\ContentOps.cmd --development` | Elkülönített fejlesztői munkatér (`backend\.workspaces\development.db`) | http://127.0.0.1:3100 |
| `.\ContentOps.cmd --preview-db "<teljes útvonal>"` | Megadott próbaadatbázis | http://127.0.0.1:18627 |

A közvetlen Python-indítás alapértelmezése fejlesztői. A projektbeli `.mcp.json` fejlesztői indítást kényszerít ki. A tesztek a saját ideiglenes fájljaikat használják.

## Első telepítés vagy frissítés

Node.js 24, Python 3.12 és uv szükséges. Meglévő telepítésnél őrizd meg az adatbázis útvonalát, és készíts [biztonsági másolatot](RECOVERY.md). Leállított szolgáltatások mellett, a projekt gyökeréből futtasd a függőségek telepítését.

```powershell
uv sync --frozen --directory backend
npm.cmd ci
```

Új helyi telepítéshez az alapbeállítások elegendők. Az indító a `backend` mappából olvassa a szokásos konfigurációt. PostgreSQL-hez, külső azonosításhoz és fejlesztéshez megmaradt a [kézi indítás](../README.md#manual-start). Az indító a helyi webet és az API-t kezeli. Az [MCP-kapcsolat](MCP_IDEA_WORKFLOW.md) és a [telefonos hozzáférés](TELEFON_TAILSCALE_HU.md) külön állítható be.

## Ha nem indul

- **Foglalt port** esetén a már futó ablakban nyomj B-t. A saját munkatér 3000-es webportját és 18000-es API-portját az indító nem veszi el más folyamattól.
- **Sikertelen előkészítés** esetén ellenőrizd a függőségeket, majd futtasd a `npm.cmd run build` parancsot a részletes hiba megtekintéséhez.
- **Adatbázishibánál** ellenőrizd a `CONTENTOPS_DB_PATH` helyét és a mappa írási jogosultságát. Meglévő adatbázist ne törölj.
- **Kézi fejlesztői indításkor** a kód az interaktív API-terminálon jelenik meg. Átirányított kimenetre nem kerül. Egy API-példányt használj automatikus újratöltés nélkül.
