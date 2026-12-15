# web3dCube

Interaktywna kostka 3D w czystym WebGL. Kostkę można obracać palcem (dotyk) lub myszką, z efektem bezwładności po puszczeniu.

## Uruchomienie

To statyczna strona bez zależności. Wystarczy serwować katalog przez dowolny serwer HTTP, np.:

```bash
python3 -m http.server 8080
```

lub rozszerzenie "Live Server" w VS Code. Następnie otwórz `http://localhost:8080`.

Możesz też po prostu otworzyć `index.html` bezpośrednio w przeglądarce (WebGL nie wymaga serwera dla lokalnych plików).

## Struktura

- `index.html` – strona i kanwa WebGL
- `main.js` – geometria kostki, shadery, macierze, obsługa przeciągania
- `style.css` – stylizacja

## Technologia

Czysty WebGL 1.0, bez bibliotek zewnętrznych. Kolorowe ściany, perspektywa, rotacja X/Y sterowana gestem, płynna animacja przez `requestAnimationFrame`.
