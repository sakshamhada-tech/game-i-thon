# Candy Keys by Snowberry

A Christmas rhythm game for the browser, in plain HTML, CSS and JavaScript. This is the full version with 44 recorded songs.

**For private use only.** The recordings belong to their artists, so don't upload or share this folder.

## Run it

Songs only load through a small local server, not by double-clicking `index.html`.

- **VS Code:** open this folder, install the "Live Server" extension, right-click `index.html` and choose "Open with Live Server".
- **Any other IDE:** open a terminal in this folder and run the command below (on Windows, use `python`), then open http://localhost:8000.

```bash
python3 -m http.server 8000
```

To play on your phone, keep that command running, connect the phone to the same Wi-Fi and open `http://<your computer's IP address>:8000`. Headphones are recommended.

## How to play

- Tap each tile as its bottom edge reaches the line of light.
- Keep your finger on the long tiles until they end.
- Tap both tiles when two arrive together.
- A missed tile or a tap in the wrong lane costs a life. You have three.

| Action | Phone | Keyboard |
|---|---|---|
| Tap the four lanes | Touch | `D` `F` `J` `K` |
| Pause and resume | Pause button | `Esc` |

### Points

| Tap | Points |
|---|---|
| Great | 1 |
| Perfect | 2 |
| Perfect, from the 10th in a row | 3 |
| Second tile of a pair | 2 extra |

Holding a long tile earns extra points. **50 Perfects in a row give you a life back**, and so does each discount you unlock.

### Rounds and discounts

A full game is the same song three times: at normal speed, at 1.25x and at 1.5x. Santa's sleigh shows how far you are.

| Difficulty | Halfway | Finish round 1 | Finish round 2 | Finish round 3 |
|---|---|---|---|---|
| Easy | ₹25 | ₹50 | ₹75 | ₹100 |
| Medium | ₹50 | ₹100 | ₹150 | ₹250 |
| Hard | ₹75 | ₹150 | ₹300 | ₹500 |

The discount codes are for demonstration only. They are made up in the browser and are not connected to a shop.

## Files

| File | What it does |
|---|---|
| `index.html` | The page, its screens and buttons |
| `style.css` | How the screens and buttons look |
| `script.js` | The songs, tiles, sound, rules and drawing |
| `songs/` | The 44 recordings |
| `CODE-GUIDE.md` | How the code works, and what to change |

## Songs

| Song | By | Difficulty |
|---|---|---|
| APT. | ROSÉ & Bruno Mars | Hard |
| The End of the World | Sienna Spiro | Easy |
| Waka Waka | Shakira | Medium |
| Attention | Charlie Puth | Medium |
| Sunflower | Post Malone & Swae Lee | Easy |
| Godzilla | Eminem ft. Juice WRLD | Hard |
| Popular | The Weeknd, Madonna & Playboi Carti | Medium |
| Snowman | Sia | Easy |
| Bye Bye Bye | *NSYNC | Hard |
| Sweater Weather | The Neighbourhood | Medium |
| I Wanna Be Yours | Arctic Monkeys | Easy |
| Astronaut In The Ocean | Masked Wolf | Hard |
| The Real Slim Shady | Eminem | Medium |
| Love Nwantiti | CKay | Easy |
| Beggin' | Måneskin | Hard |
| Ride It | Jay Sean | Medium |
| Kangna Tera Ni | Abeer Arora | Easy |
| Harleys In Hawaii | Katy Perry | Medium |
| Six Days | Tokyo Drift | Easy |
| Come and Get Your Love | Redbone | Medium |
| Jalebi Baby | Tesher | Medium |
| Zeher | Praagya Nandiwal | Medium |
| Ek Raat | Vilen | Easy |
| Hip-Hop Dubplate | General Levy & Little Lion Sound | Hard |
| Badtameez Dil | Benny Dayal & Shefali Alvares | Hard |
| Starboy | The Weeknd ft. Daft Punk | Medium |
| Señorita | Shawn Mendes & Camila Cabello | Medium |
| No Lie | Sean Paul ft. Dua Lipa | Hard |
| Die For You (Remix) | The Weeknd & Ariana Grande | Medium |
| Sahiba | Aditya Rikhari | Easy |
| Baarishein | Anuv Jain | Easy |
| Bekhayali | Arijit Singh | Medium |
| Reflections | The Neighbourhood | Medium |
| Wine Pon You | Doja Cat ft. Konshens | Medium |
| Baarish | Ash King & Shashaa Tirupati | Easy |
| Zara Zara Behekta Hai | Omkar Singh ft. Aditya Bhardwaj | Easy |
| Diet Mountain Dew | Lana Del Rey | Medium |
| double take | dhruv | Easy |
| Paaro | Aditya Rikhari | Easy |
| Pal Pal | Afusic | Medium |
| Rakhlo Tum Chupake | Arpit Bala | Easy |
| Co2 | Prateek Kuhad | Easy |
| Lovesong | Adele | Easy |
| Chidiya | Vilen | Easy |

These eight are played by code and need no files:

| Song | By | Difficulty |
|---|---|---|
| Snowball Stomp | Snowberry original | Medium |
| Golden Mittens | Snowberry original | Easy |
| Last Light of December | Snowberry original | Easy |
| Silent Night | Franz Gruber, 1818 | Easy |
| Jingle Bells | James Pierpont, 1857 | Easy |
| We Wish You a Merry Christmas | Traditional English | Medium |
| Deck the Halls | Traditional Welsh | Medium |
| Carol of the Bells | Mykola Leontovych, 1916 | Hard |
