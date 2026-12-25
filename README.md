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

A mobile-first Christmas rhythm game for the browser, made as a brand campaign game for Snowberry. Tap the falling tiles on the beat, help Santa's sleigh across the sky, and unlock bigger discounts the further you get.

<p align="center">
  <img src="images/home.jpg" width="31%" alt="Home screen with the list of songs, an elf, a reindeer and a Christmas tree">
  <img src="images/play.jpg" width="31%" alt="A song being played, with tiles falling to the line of light and a ₹75 discount just unlocked">
  <img src="images/result.jpg" width="31%" alt="Results screen after finishing all three rounds">
</p>

Built with plain HTML, CSS and JavaScript. There are no libraries or build steps, and the characters are drawn in code.

## Play

Go to **[candykeys.vercel.app](https://candykeys.vercel.app)**. There is nothing to download or install.

The game is made for mobile first, so for the best experience **play it on your phone with headphones on**. It also works in a browser on a computer.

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

The game at [candykeys.vercel.app](https://candykeys.vercel.app) has 52 songs: 44 recordings, which belong to their artists, and these eight, which are played by code.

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
| `script.js` | The songs, sound, rules and drawing |
| `images/` | The screenshots on this page. The game doesn't use them |

`script.js` is split into 12 numbered sections, listed at the top of the file. The settings come first, so lives, speeds and prizes are easy to change.

## Team Galvatron

| Role | Name |
|---|---|
| Team Leader | Saksham Hada |
| Team Member | Shriyam Gupta |
| Team Member | Ansh Raj |
| Team Member | Sumit Kumar |
