```text
                        .--._    _.--~~/
                         \   '. /     /
                          '-._ | _.-'
                       _.-~~~~~~~-._
                    .-'             '-.
                   /        \|/        \
                  /     \    |    /     \ .-~~-.
                 |     --'-._|_.-'--     |      '.
                 |     --.-'`|`'-.--     |        |
                  \     /    |    \     /|       /
                   \        /|\        /.'     .'
                    '-._           _.-' '-..-~'
                        '--.....--'

                               _
                              | |
   ___  _ __    ___ __      __| |__    ___  _ __  _ __  _   _
  / __|| '_ \  / _ \\ \ /\ / /| '_ \  / _ \| '__|| '__|| | | |
  \__ \| | | || (_) |\ V  V / | |_) ||  __/| |   | |   | |_| |
  |___/|_| |_| \___/  \_/\_/  |_.__/  \___||_|   |_|    \__, |
                                                        |___/

                  tap the beat, win the crown
```

# Candy Keys 🎹🎄

**Play it now: [candykeys.vercel.app](https://candykeys.vercel.app)**

A mobile-first Christmas rhythm game for the browser, made by **Team Galvatron** as a brand campaign game for Snowberry. Tap the falling tiles on the beat, help Santa's sleigh across the sky, and unlock bigger discounts the further you get.

It has 52 songs in three difficulties, and it is built with plain HTML, CSS and JavaScript. There are no libraries or build steps.

## Play

The game is deployed on Vercel, so there is nothing to download or install.

1. Open **[candykeys.vercel.app](https://candykeys.vercel.app)** on your phone.
2. Put your headphones on.
3. Pick a song, tap **Play**, and tap the first tile.

The game is made for mobile first, so a phone with headphones gives the best experience. It also works in a browser on a computer.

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

## Songs

The first ten are tagged **Recommended** and sit at the top of the list in the game.

| Song | By | Difficulty |
|---|---|---|
| Snowman | Sia | Easy |
| The End of the World | Sienna Spiro | Easy |
| Beggin' | Måneskin | Hard |
| APT. | ROSÉ & Bruno Mars | Hard |
| Lovesong | Adele | Easy |
| Come and Get Your Love | Redbone | Medium |
| Baarishein | Anuv Jain | Easy |
| Zara Zara Behekta Hai | Omkar Singh ft. Aditya Bhardwaj | Easy |
| Jingle Bells | James Pierpont, 1857 | Easy |
| Sunflower | Post Malone & Swae Lee | Easy |
| Waka Waka | Shakira | Medium |
| Attention | Charlie Puth | Medium |
| Godzilla | Eminem ft. Juice WRLD | Hard |
| Popular | The Weeknd, Madonna & Playboi Carti | Medium |
| Bye Bye Bye | *NSYNC | Hard |
| Sweater Weather | The Neighbourhood | Medium |
| I Wanna Be Yours | Arctic Monkeys | Easy |
| Astronaut In The Ocean | Masked Wolf | Hard |
| The Real Slim Shady | Eminem | Medium |
| Love Nwantiti | CKay | Easy |
| Ride It | Jay Sean | Medium |
| Kangna Tera Ni | Abeer Arora | Easy |
| Harleys In Hawaii | Katy Perry | Medium |
| Six Days | Tokyo Drift | Easy |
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
| Bekhayali | Arijit Singh | Medium |
| Reflections | The Neighbourhood | Medium |
| Wine Pon You | Doja Cat ft. Konshens | Medium |
| Baarish | Ash King & Shashaa Tirupati | Easy |
| Diet Mountain Dew | Lana Del Rey | Medium |
| double take | dhruv | Easy |
| Paaro | Aditya Rikhari | Easy |
| Pal Pal | Afusic | Medium |
| Rakhlo Tum Chupake | Arpit Bala | Easy |
| Co2 | Prateek Kuhad | Easy |
| Chidiya | Vilen | Easy |
| Snowball Stomp | Snowberry original | Medium |
| Golden Mittens | Snowberry original | Easy |
| Last Light of December | Snowberry original | Easy |
| Silent Night | Franz Gruber, 1818 | Easy |
| We Wish You a Merry Christmas | Traditional English | Medium |
| Deck the Halls | Traditional Welsh | Medium |
| Carol of the Bells | Mykola Leontovych, 1916 | Hard |

### Add your own songs

Choose **Add your own songs** on the home screen and pick an audio file. The game finds the beat and makes the tiles for you. Your files stay in your browser and are never uploaded.

## How it works

- **Tiles:** every note becomes a tile. Its position depends only on how far the song has moved, so its bottom edge meets the line exactly on the beat.
- **Sound:** the Web Audio API plays the music on its own clock, so a slow frame can't put it out of time. The music never depends on the player.
- **Your own songs:** the game looks for sudden rises in the sound, works out the tempo from them, and places tiles on the beats. Faster rounds keep the original pitch.
- **Graphics:** everything is drawn on a canvas. Tiles and scenery are painted once behind the loading screen, then reused to keep play smooth.
- **Accessibility:** the game reduces its motion for players who ask their device for that.

## Files

| File | What it does |
|---|---|
| `index.html` | The page, its screens and buttons |
| `style.css` | How the screens and buttons look |
| `script.js` | The songs, tiles, sound, rules and drawing |
| `songs/` | The 44 song files |
| `CODE-GUIDE.md` | How the code works, and what to change |

### Run your own copy

You only need this to change the code. Songs load through a small local server, not by double-clicking `index.html`. Open a terminal in this folder, run the command below (on Windows, use `python`), then open http://localhost:8000.

```bash
python3 -m http.server 8000
```

## Team Galvatron

| Role | Name |
|---|---|
| Team Leader | Saksham Hada |
| Team Member | Shriyam Gupta |
| Team Member | Ansh Raj |
| Team Member | Sumit Kumar |
