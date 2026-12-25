# Candy Keys: how to explain it

## The one-minute explanation

> Every note of a song becomes a falling tile. `songBeat` is how far the song has
> moved, in beats. One beat is always the same number of pixels, so tiles fall in tempo.
> Each tile's lower edge meets the line of light exactly on its beat. The music plays by itself, from a recording or a piano made in code, and
> never waits for the player. You play the whole song three times: at 1x, 1.25x and 1.5x.
> Santa moves along one bar as the song goes on, past three discounts to a grand prize. Harder songs give bigger prizes.

## What happens when you tap

1. `press` gets the lane, lights its lane and looks at the tiles on the next two beats.
2. If one is in that lane, `hitTile` scores it. Taps make no sound. If not, `loseLife` runs.
3. A tile gets a bright edge just around its beat (`isReady`). Tapping it then is a Perfect: 2 points instead of 1.
4. After ten Perfects in a row, Perfects are worth 3.
5. Opening both tiles of a pair adds 2 bonus points.
6. `addScore` adds the points. Points are for your score and best only. They do not move Santa.
7. `checkRewards` runs every frame. It unlocks a discount when enough of the song is done, and gives one life back.

## Questions judges may ask

**How does the music stay in time?** (songs played in code) `playMusic` runs every frame and books every note due in the next
0.1 seconds at its exact time on the audio clock. A slow frame cannot make a note late.

**How does "Add your own songs" work?** Added files are saved in IndexedDB, the browser's own store, so they
stay in the list on that device. Nothing is uploaded. `prepareOwnSong` runs when you press Play:
1. `findOnsets` cuts the sound into short frames and finds sudden rises in bass and treble.
2. `findBeats` slides those rises along themselves to find the tempo, then finds the chain of strong
   moments about one beat apart.
3. `tilesFromBeats` puts a tile on each beat where something is played. Busy beats get two tiles. It also adds pairs and holds.

**How are the 44 recordings kept on the beat?** `beatMap` lists when the beats are, measured from
each file. A steady song needs two points. Songs that drift, or video versions with a pause, need more.
`readBeatMap` fills in the beats between, then moves the whole map if the phone adds silence when it opens the file.

**Where do the tiles of the 44 recordings come from?** `CHARTS`, near the end of `script.js`, has a
chart for each song, written like sheet music: one character per step, with a space after every four beats. `readChart`
explains the characters, and you can edit them. The charts were made from the singing and the music, always on the
rhythm grid, and the APT chart was checked against a video of Magic Tiles. A repeated line gets the same tiles.
In faster rounds `readChart` leaves out notes between the beats that come too soon to tap. Quick tiles always
swap between the left and right half of the screen, one for each thumb.

**When exactly should you tap?** When a tile's lower edge meets the line. `tileBottom` puts it there exactly on the beat.
`PERFECT_EARLY` and `PERFECT_LATE` say how far off a Perfect may be.

**How fast do tiles fall?** `fallSpeed` makes half a beat as tall as one tile, so quick tiles sit edge to edge. Very slow and
very fast songs stay between `SLOWEST_FALL` and `FASTEST_FALL`. Rounds 2 and 3 are faster, up to `FASTEST_ROUND`.

**When does a note become a hold?** When the singer really holds it. Each singer's voice was separated from the music and measured:
the note must stay loud and on one pitch for about half a second or longer. Shorter sung notes become holds only
if there is room after them, as in Magic Tiles. The hold ends when the singer stops.

**How does pausing work?** The pause button calls `pauseRound`, which stops the sound and shows the menu over the blurred game.
Resume calls `askToResume`. `updateResume` counts 3, 2, 1 (`RESUME_SECONDS`), then the song goes on from the same moment.

**How is the gold on Santa's bar drawn?** `drawMeter` ends it at `tip`, the same scale the stars use, so it touches a star
exactly when that prize is won.

**What happens before a song?** `playSong` shows the phone and headphones tip. It stays until it is tapped.
Then `loadSong` loads the song.

**How do players win a life back?** `state.streak` counts Perfects in a row, and any other tap or miss sets it to 0.
At every 50 (`LIFE_STREAK`) the player gets one life back, unless they already have all three.

**Why can General Levy be learned?** Its chart uses a few one-bar rhythms, and each one repeats for a whole section.
`zigzag: true` makes the thumbs always take turns, and every four beats they move to the next two lanes.
`storm: [252, 292]` is the finale, from beat to beat, with a tile on every quarter beat. At 1.5x every fourth one rests.
`rapid: true` makes tiles fall as if the beat were twice as fast.

**Where do the song pictures come from?** `snowflake` draws a different six-armed snowflake for each song from its number in the list.
The colour behind it shows the difficulty.

**Why does one missed tile not ruin the next taps?** `press` accepts the next two tiles, and any tile due within
`EARLY_TAP` seconds.

**How do tiles stay in step with a recording?** `followRecording` reads the audio clock every frame and
gently corrects `songBeat`.

**How do the three rounds work?** `ROUNDS` lists the speed and the words for each one. When the song ends,
`finishRound` calls `showTransition`, which shows "Speed up!" or "Final showdown" with a countdown.
Then `startNextRound` sets the new speed and starts the song from its first second. Tiles begin
to fall `LEAD_SECONDS` before the music.

**How do the difficulties work?** Every song is Easy, Medium or Hard. `DIFFICULTIES` holds the prizes:
₹25, 50, 75, 100 for Easy, ₹50, 100, 150, 250 for Medium and ₹75, 150, 300, 500 for Hard. Added songs get a
difficulty from their tempo.

**Why does the second prize always come at the end of the song?** `songsDone` says how many times the song is done,
such as 1.5 in the middle of round 2. `PRIZES_AT` uses the same unit: halfway, then after each of the three rounds.

**Why don't voices go squeaky?** Playing a recording faster would raise its pitch. `stretchRecording` cuts
21 ms pieces, skips ahead between them and fades each into the next, so the pitch stays the same.
It nudges each cut to where the sound waves match best.

**Are the fast rounds possible to play?** Each difficulty has a `gap`, the shortest time allowed between two tiles.
`setUpTiles` leaves out quick tiles between beats that would come sooner than that. Those notes still play.

**How do tiles stay on the beat at every speed?** `followRecording` works out which part of the song is being
heard right now, from the audio clock and the current speed. `soundDelay` allows for the time sound
takes to reach the speaker.

**How is the line's place chosen?** `lineNow` uses the song's tempo. At 90 beats a minute or slower the line is 80% of the way
down. At 150 or faster it is 56% down, near the middle. Tempos between get a place between. It never moves during a round.
On Easy and Medium it goes up by `LINE_LIFT` in each faster round.

**What happens on the loading screen?** `playSong` does all the slow work before play:
1. `download` gets the whole song and saves it in the browser for next time.
2. `prepareOwnSong` finds the beat.
3. `rehearse` paints every picture, then plays the stage hidden behind the loading screen.
4. If that is not smooth, `prepareStage` lowers the picture quality, but only when it helps.

**What if the phone stutters?** `feedRecording` keeps a full second of sound ready. After a stutter `followRecording` puts
the tiles straight back in time. Tiles ahead of the sound only slow down, so they never jump back.

**Why are all tiles the same size?** `TILE_SIZE` is fixed. Only holds differ: each is as tall as its note is long. `keepApart` moves a tile to a
free lane if it would touch another one.

**How are the songs stored?** `SONGS` holds one string per bar, such as `'C: E5 E5 E5:2'`.
That means a C chord, then three notes, the last one two beats long. `readSong` turns it into tiles.

**Where do the extra tiles come from?** While a long note rings, `readSong` adds filler tiles
that play notes of the same chord, so they always sound right. Pairs are added where a chord starts.

**How do two presses at once work?** Each finger or key sends its own event with its own id.
They are judged separately, and the second one to land earns the Double bonus.

**How is the piano made?** `playPiano` uses two oscillators slightly out of tune. A custom
wave adds harmonics, the volume starts sharply and fades, and a filter makes the tone duller over time.

**How are the tiles drawn?** `paintTile` paints a dark gradient, a thin edge and a wavy cap of snow.
Hold tiles also get the white line to slide along. `drawHeldTile` raises the colour behind your finger.

**How are the characters drawn?** `drawElf` and `drawRudy` build them from simple shapes. `ink` fills
a shape and adds the dark outline, which gives the cartoon look. They move because positions use
`Math.sin(time)`, which swings smoothly back and forth.

**How does the scene change?** `drawStage` divides `songBeat` by `SCENE_BEATS`. Every 32 beats it
fades to the next colour in `THEMES` and swaps between the standing and sitting scenes.

**How do the lights run along the wire?** In `drawStringLights` each bulb uses the same wave slightly
later than the one before it.

**How is "PERFECT" drawn?** `wordArt` paints glowing gradient text over clear shards of ice.

**Are the pictures image files?** No. Everything is drawn with canvas shapes.

**How do you keep it fast?** Detailed art is painted once into hidden canvases (`sprite`) and
stamped every frame. All of it is painted on the loading screen.

**How does Santa move?** `meterPosition` turns `songsDone` into a place from 0 to 1 and `drawMeter`
draws him there. `santaAt` glides towards it, so he never jumps.

**Are the coupon codes real?** They are a demo, made in the browser. A real campaign would
create and check codes on a server, so nobody could fake one.

**Which songs are recordings?** The 44 in the `songs/` folder. They belong to their artists and are here for private use only.
The other eight are played in code: three originals written for this game and five carols in the public domain.

**How are the drums made?** `playBackingBeat` runs every half beat. The kick is a sine wave that drops
quickly in pitch. The clap and sleigh bells are short bursts of filtered noise.

**Did you copy Magic Tiles?** Falling piano tiles are a known type of game, and it inspired our
layout. The characters, art, songs, Santa's discount bar and all the code are our own.

## Changes to practise (all in script.js)

| Change | Where |
|---|---|
| Change the prizes or when they come | `DIFFICULTIES` and `PRIZES_AT` |
| One mistake ends the game | `LIVES = 1` |
| Slow a song down | Its `bpm` in `SONGS` |
| Change the speed or words of a round | `ROUNDS` |
| Reach 3-point Perfects sooner | `SPARKLE_STREAK` |
| Make tiles fall slower | Lower `SLOWEST_FALL`, `FASTEST_FALL` and `FASTEST_ROUND` |
| Change how long the screen between rounds stays | `READY_SECONDS` |
| Change tile size | `TILE_SIZE` |
| Move the line of light | `line` in `SLOW_SONG` and `FAST_SONG` |
| Change the stage colours | `THEMES` |
| Make the background darker or brighter | `DIM` |
| Change scenes more often | Lower `SCENE_BEATS` |
| Add drums to a carol | `drums: true` in `SONGS` |

Do each one yourself, reload, and undo it. If a judge asks for a live change, it will
probably look like one of these.
