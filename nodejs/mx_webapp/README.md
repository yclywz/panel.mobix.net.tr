# mx_webapp — istemcisiz web altyapısı

Müşteri masaüstü istemci (`mx_client`) kurmak istemezse panel bu sunucuya bağlanır.
`mx_client` çekirdeğini (`proxyRoutes`, `socketService`, `browserPool`, `security`,
`inspector.js`) **olduğu gibi yeniden kullanır** — ayrı bir fork değildir; çekirdekteki
güvenlik/performance düzeltmeleri buraya otomatik yansır. Tek fark: Electron yok,
`0.0.0.0` dinlenir, ayarlar ENV'den gelir.

```
Panel (WebImageDialog.vue)
  → https://webproxy.mobixsys.com/proxy?url=...&token=...   (iframe önizleme)
  → POST /verify-images, /download-zip, GET /electron-file  (token header/query)
  → socket.io (wss) auth.token ile → verify-progress (canlı bar)
```

## Çalıştırma

```bash
cp .env.example .env   # PROXY_TOKEN doldurun (zorunlu)
npm install
npm start               # PORT yoksa 34562
```

`PROXY_TOKEN` boşsa sunucu **açılmayı reddeder** (herkese açık proxy olmasın diye).

## ENV

| Anahtar | Varsayılan | Açıklama |
|---|---|---|
| `PROXY_TOKEN` | — (zorunlu) | `?token=` / `x-proxy-token` / socket `auth.token` |
| `PORT` | `34562` | Dinleme portu |
| `BIND_HOST` | `0.0.0.0` | Dinleme arayüzü |
| `DATA_DIR` | sistem tmp | `tmp/` + `mobix-profiles.json` buraya yazılır |
| `CORS_ORIGINS` | boş (= `*` + uyarı) | Panel domainleri, örn. `https://panel.mobix.net.tr` |
| `ALLOWED_DOMAINS` | boş | Hedef site kısıtı (boş = token bilen her hedef; tasarlanan model) |
| `PROXY_TIMEOUT` | `30` | sn (5–120) |
| `MIN_IMAGE_WIDTH` / `MAX_IMAGE_BYTES` | `100` / `5MB` | Doğrulama eşikleri |
| `ZIP_MAX_COUNT` / `ZIP_MAX_MB` | `100` / `200` | ZIP koruması |
| `UPLOAD_ENDPOINT` | boş (kapalı) | `upload-images` hedefi |

## Docker

```bash
docker build -f mx_webapp/Dockerfile -t mx-webapp nodejs/
docker run -d --name mx-webapp -p 127.0.0.1:34562:34562 \
  -e PROXY_TOKEN=... -e CORS_ORIGINS=https://panel.mobix.net.tr \
  -v mxdata:/var/lib/mx-webapp mx-webapp
```

## nginx örneği (TLS + websocket)

```nginx
client_max_body_size 50m;
map $http_upgrade $connection_upgrade { default upgrade; '' close; }

server {
  listen 443 ssl;
  server_name webproxy.mobixsys.com;

  location / {
    proxy_pass http://127.0.0.1:34562;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 120s;
  }
}
```

## Panel bağlantısı

`WebImageDialog.vue` yerelde `mx_client` arar (`localhost:34561–34580`);
bulamazsa `WEBAPP_URL` (`https://webproxy.mobixsys.com`) kullanır.
Token, dialogun **Ayarlar sekmesine** bir kez girilir (`localStorage`)
ve tüm HTTP + socket isteklerine otomatik eklenir. Socket, yerel **ve**
webapp hostuna bağlanır (başka hostlara denemez).

## mx_client ile farklar

| | mx_client | mx_webapp |
|---|---|---|
| Çalışma | Electron masaüstü, `127.0.0.1` | Node sunucu, `0.0.0.0` |
| Ayar | `settings.json` + UI | ENV |
| Token | opsiyonel | **zorunlu** |
| Profil | `settings.json` yanı | `DATA_DIR/mobix-profiles.json` |
| Olay akışı | tray/pencere bildirimi | stdout log + `/health` |
