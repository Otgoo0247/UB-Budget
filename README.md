# Нийслэлийн 2027 оны төсөв — 4 бүлгийн хяналтын самбар

Build алхамгүй, цэвэр статик сайт (HTML + CSS + JS + JSON). Vercel дээр шууд байршина.

## Бүтэц

```
ub-budget-2027/
├── index.html              # Хуудас
├── favicon.svg
├── vercel.json             # Кэш, аюулгүй байдлын header
├── assets/
│   ├── css/style.css       # Ocean өнгөний токен (цайвар/бараан) + самбарын загвар
│   └── js/
│       ├── d3.min.js       # d3 v7.9 (локал хуулбар, CDN хэрэггүй)
│       ├── dash-lite.js    # Өгөгдөл ачаалах, тооцоолох, зурах жижиг runtime
│       └── app.js          # Тооцоолол (нийт, бүлэг, дүүрэг), график, шүүлтүүр
└── data/
    ├── projects.json       # 391 төсөл, арга хэмжээ (Хавсралт 2–5)
    ├── tabs.json           # Илтгэлийн 16 таб, 4 бүлэг
    ├── reconcile.json      # Илтгэл ба жагсаалтын 51 тулгалт
    └── district_pop.json   # 9 дүүргийн хүн ам (мянга)
```

## Vercel дээр байршуулах

### А. GitHub-аар (санал болгох)
1. Энэ хавтсыг GitHub-д шинэ repository болгон push хийнэ:
   ```bash
   cd ub-budget-2027
   git init && git add . && git commit -m "2027 budget dashboard"
   git branch -M main
   git remote add origin https://github.com/<таны-нэр>/ub-budget-2027.git
   git push -u origin main
   ```
2. https://vercel.com/new → **Import Git Repository** → repo-гоо сонгоно.
3. Тохиргоо:
   - **Framework Preset:** `Other`
   - **Build Command:** хоосон
   - **Output Directory:** хоосон (эсвэл `.`)
4. **Deploy** дарна. Дараа нь `main` руу push хийх бүрт автоматаар шинэчлэгдэнэ.

### Б. Vercel CLI-ээр
```bash
npm i -g vercel
cd ub-budget-2027
vercel          # анхны удаа: нэвтэрч, төслийн тохиргоог батална (Preview)
vercel --prod   # Production руу
```

## Локал дээр ажиллуулах

`index.html`-ийг шууд давхар дарж нээвэл `fetch` хориглогдоно, тиймээс жижиг сервер хэрэгтэй:

```bash
cd ub-budget-2027
python3 -m http.server 8000      # эсвэл: npx serve .
# http://localhost:8000
```

## Өгөгдөл шинэчлэх

`data/*.json` файлуудыг ижил баганатайгаар солиход хангалттай: нийт дүн, бүлгийн хувь, дүүргийн дундаж, тулгалтын тоо бүгд хуудас ачаалахад дахин тооцоологдоно.

| Файл | Заавал байх талбар |
|---|---|
| `projects.json` | `id, name, amt_bn, cost_bn, group, tab, district` |
| `tabs.json` | `order, group, tab, slides, n, invest_bn, offlist_bn, total_bn, note` |
| `reconcile.json` | `key, slide, item, deck_bn, list_bn, diff_bn, status, note` (`status` нь «✓»-ээр эхэлбэл таарсан гэж тооцно) |
| `district_pop.json` | `district, pop_k` |

Дүн бүгд **тэрбум ₮**.

## Онцлог

- Цайвар / бараан горим (системээс автоматаар, баруун дээд товчоор солино; сонголтыг хөтөч санана).
- Бүлгийн карт эсвэл чип дээр дарахад табын график ба топ 10 хүснэгт шүүгдэнэ.
- Утас, таблет, компьютерт тохирсон (responsive).
- Гадны CDN, API, түлхүүр шаардахгүй.
