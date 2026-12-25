/* Candy Keys by Snowberry: tap the falling tiles in time with the song.

   HOW IT WORKS
   Every note of a carol becomes a tile. "songBeat" is how far the song has
   moved, in beats, and a tile is drawn at
       line position - (tile's beat - songBeat) * height of one beat
   so its bottom edge reaches the line of light exactly on its beat.
   The music plays by itself and never depends on the player's taps.

   1. Settings   2. Songs     3. Songs into tiles   4. Sound
   5. State      6. Rules     7. Screens            8. Drawing helpers
   9. The stage and characters   10. Drawing the game   11. Main loop   12. Input and start up */
'use strict';

/* ==================== 1. SETTINGS ==================== */

const LANES = 4;
const LANE_KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
const EARLY_TAP = 0.3;          // seconds before its beat that a tile can be tapped
const LIVES = 3;                // set to 1 for one-mistake rules
const SAFE_TIME = 0.8;          // seconds without penalty after losing a life

// The line of light stays in one place for the whole song. "line" is a share of the screen
// height: slow songs have it near the bottom, fast songs near the middle.
const SLOW_SONG = { bpm: 90, line: 0.8 };
const FAST_SONG = { bpm: 150, line: 0.56 };
const LINE_LIFT = 0.06;         // on Easy and Medium the line moves up this much in each faster round
const TILE_SIZE = 0.24;         // every tile's height, as a share of screen height

// Half a beat is one tile tall, so quick tiles sit edge to edge, as in Magic Tiles.
// Very slow and very fast songs stay between these speeds, in screens per second.
const SLOWEST_FALL = 0.84;
const FASTEST_FALL = 1.35;
const FASTEST_ROUND = 1.6;      // the limit for rounds 2 and 3
const PERFECT_EARLY = 0.1;      // a tap this many seconds before the beat, or
const PERFECT_LATE = 0.14;      // this many after it, is Perfect

const HIT_POINTS = 1;
const PERFECT_POINTS = 2;       // tapped as the tile's lower edge meets the line of light
const SPARKLE_POINTS = 3;       // perfect during a long perfect streak
const LIFE_STREAK = 50;         // every 50 perfects in a row give a life back
const SPARKLE_STREAK = 10;      // from here, perfects are worth 3
const DOUBLE_BONUS = 2;         // for opening both tiles of a pair

const SCENE_BEATS = 32;         // the stage changes colour this often

const DIM = 0.42;               // how dark the background is, from 0 to 1

// A game is the whole song three times. Each round starts from the beginning, faster.
const ROUNDS = [
  { speed: 1 },
  { speed: 1.25, title: 'Speed up!', text: 'Get ready. The song starts again, 1.25x faster.' },
  { speed: 1.5, title: 'Final showdown', text: 'One last time at 1.5x speed. Finish it to win the crown.' },
];
const RESUME_SECONDS = 3;       // the countdown after a pause
const READY_SECONDS = 5;        // how long the screen between rounds stays
const LEAD_SECONDS = 2;         // tiles fall this long before the music starts

// Each song has one of three difficulties. The four prizes (in rupees) come halfway through
// the song, when it first ends, when it ends at 1.25x, and when it ends at 1.5x.
// "gap" is the shortest time in seconds between two tiles. Closer notes get no tile.
const PRIZES_AT = [0.5, 1, 2, 3];
const DIFFICULTIES = {
  Easy: { prizes: [25, 50, 75, 100], gap: 0.22, color: '#6fe0a6' },
  Medium: { prizes: [50, 100, 150, 250], gap: 0.19, color: '#ffd35f' },
  Hard: { prizes: [75, 150, 300, 500], gap: 0.155, color: '#ff7d9c' },
};
for (const difficulty of Object.values(DIFFICULTIES)) {
  difficulty.rewards = difficulty.prizes.map((off, i) => ({ at: PRIZES_AT[i], off, grand: i === 3 }));
}

// Rank depends on how far through the song you get. Each finished round is a star.
const RANKS = [
  { laps: 0,   name: 'Sleepy Elf' },
  { laps: 0.5, name: 'Carol Singer',      goal: 'Get halfway through' },
  { laps: 1,   name: 'Reindeer Rookie',   goal: 'Finish the song' },
  { laps: 2,   name: 'Sleigh Pianist',    goal: 'Finish round 2' },
  { laps: 3,   name: 'Christmas Maestro', goal: 'Win the final showdown' },
];

// Stage colours: the evening sky from top to horizon, the giant words on it, and the snow.
const THEMES = [
  { sky: ['#8f1748', '#cf3565', '#f27f8c', '#ffd0bd'], word: '#7a103e', snow: ['#ffdfe2', '#e58aa4', '#a83c69'] },   // berry
  { sky: ['#1c2a7c', '#3f56bd', '#8c9be8', '#e6dcff'], word: '#17226a', snow: ['#eef0ff', '#a3b0ec', '#5563b8'] },   // frost
  { sky: ['#a03238', '#d95f42', '#f5a066', '#ffe2b4'], word: '#8a2832', snow: ['#fff0da', '#f0b48c', '#b8604f'] },   // ginger
  { sky: ['#46208a', '#7d3fb8', '#c981d5', '#ffd6e8'], word: '#391773', snow: ['#fbe6fa', '#caa0de', '#7c4cab'] },   // plum
  { sky: ['#0a4f50', '#1b806f', '#6fbf9f', '#e2f3d2'], word: '#074142', snow: ['#eefaf0', '#9fd3bf', '#3f8a7e'] },   // holly
];

/* ==================== 2. SONGS ==================== */

// The first three are Snowberry originals, written for this game.
// The five carols are in the public domain.
// drums: true adds a pop beat.
// One string per bar:  'chords: notes'.  Note length in beats follows a colon,
// and is 1 when left out. Two chords share the bar equally. '-' means no chord.
// PRIVATE VERSION: these play recordings from the songs folder.
// Do not publish or share this folder. "volume" evens out their loudness.
// "beatMap" says when the beats are, as [beat number, seconds]. Beats between two points are even.
const SONGS = [
  { id: 'apt', title: 'APT.', credit: 'ROSÉ & Bruno Mars', level: 'Hard', url: 'songs/apt.mp3', volume: 0.8,
    beatMap: [[0, 0.309], [415, 167.423]] },
  { id: 'end', title: 'The End of the World', credit: 'Sienna Spiro', level: 'Easy', url: 'songs/end-of-the-world.mp3', volume: 1,
    beatMap: [[0, 0.341], [189, 165.495]] },
  { id: 'waka', title: 'Waka Waka', credit: 'Shakira', level: 'Medium', url: 'songs/waka-waka.mp3', volume: 1.9,
    beatMap: [[0, 0.282], [442, 209.101]] },
  { id: 'attention', title: 'Attention', credit: 'Charlie Puth', level: 'Medium', url: 'songs/attention.mp3', volume: 0.79,
    beatMap: [[0, 0.268], [340, 204.268]] },
  { id: 'sunflower', title: 'Sunflower', credit: 'Post Malone & Swae Lee', level: 'Easy', url: 'songs/sunflower.mp3', volume: 0.79,
    beatMap: [[0, 1.328], [230, 154.661]] },
  { id: 'godzilla', title: 'Godzilla', credit: 'Eminem ft. Juice WRLD', level: 'Hard', url: 'songs/godzilla.mp3', volume: 0.91,
    beatMap: [[0, 0.347], [493, 178.54], [494, 178.74], [734, 265.478]] },
  { id: 'popular', title: 'Popular', credit: 'The Weeknd, Madonna & Playboi Carti', level: 'Medium', url: 'songs/popular.mp3', volume: 0.97,
    beatMap: [[0, 3.028], [375, 230.3]] },
  { id: 'snowman', title: 'Snowman', credit: 'Sia', level: 'Easy', url: 'songs/snowman.mp3', volume: 0.94,
    beatMap: [[0, 2.353], [188, 163.657]] },
  { id: 'bye-bye-bye', title: 'Bye Bye Bye', credit: '*NSYNC', level: 'Hard', url: 'songs/bye-bye-bye.mp3', volume: 0.92,
    beatMap: [[0, 0.832], [563, 196.59]] },
  { id: 'sweater-weather', title: 'Sweater Weather', credit: 'The Neighbourhood', level: 'Medium', url: 'songs/sweater-weather.mp3', volume: 0.83,
    beatMap: [[0, 0.157], [482, 233.383]] },
  { id: 'i-wanna-be-yours', title: 'I Wanna Be Yours', credit: 'Arctic Monkeys', level: 'Easy', url: 'songs/i-wanna-be-yours.mp3', volume: 1.22,
    beatMap: [[0, 0.259], [202, 179.814]] },
  { id: 'astronaut-in-the-ocean', title: 'Astronaut In The Ocean', credit: 'Masked Wolf', level: 'Hard', url: 'songs/astronaut-in-the-ocean.mp3', volume: 0.83,
    beatMap: [[0, 0.41], [32, 13.21], [33, 13.46], [378, 151.46]] },
  { id: 'the-real-slim-shady', title: 'The Real Slim Shady', credit: 'Eminem', level: 'Medium', url: 'songs/the-real-slim-shady.mp3', volume: 0.88,
    beatMap: [[0, 1.077], [462, 266.417]] },
  { id: 'love-nwantiti', title: 'Love Nwantiti', credit: 'CKay', level: 'Easy', url: 'songs/love-nwantiti.mp3', volume: 0.91,
    beatMap: [[0, 0.396], [276, 194.08]] },
  { id: 'beggin', title: "Beggin'", credit: 'Måneskin', level: 'Hard', url: 'songs/beggin.mp3', volume: 0.79,
    beatMap: [[0, 0.642], [10, 5.101], [28, 13.14], [37, 17.149], [55, 25.193], [65, 29.651], [73, 33.228], [94, 42.64], [112, 50.72], [129, 58.318], [189, 85.201], [209, 94.134], [238, 107.122], [247, 111.161], [259, 116.537], [304, 136.687], [323, 145.202], [338, 151.896], [358, 160.868], [385, 172.953], [405, 181.916], [418, 187.724], [438, 196.707], [464, 208.337]] },
  { id: 'ride-it', title: 'Ride It', credit: 'Jay Sean', level: 'Medium', url: 'songs/ride-it.mp3', volume: 0.84,
    beatMap: [[0, 0.436], [292, 186.997]] },
  { id: 'kangna-tera-ni', title: 'Kangna Tera Ni', credit: 'Abeer Arora', level: 'Easy', url: 'songs/kangna-tera-ni.mp3', volume: 1.15,
    beatMap: [[0, 1.111], [304, 218.249]] },
  { id: 'harleys-in-hawaii', title: 'Harleys In Hawaii', credit: 'Katy Perry', level: 'Medium', url: 'songs/harleys-in-hawaii.mp3', volume: 0.88,
    beatMap: [[0, 0.229], [418, 179.341]] },
  { id: 'six-days', title: 'Six Days', credit: 'Tokyo Drift', level: 'Easy', url: 'songs/six-days.mp3', volume: 0.97,
    beatMap: [[0, 0.766], [294, 206.028], [295, 206.573], [331, 231.71]] },
  { id: 'come-and-get-your-love', title: 'Come and Get Your Love', credit: 'Redbone', level: 'Medium', url: 'songs/come-and-get-your-love.mp3', volume: 1.05,
    beatMap: [[0, 0.186], [17, 9.745], [37, 21.004], [47, 26.613], [64, 36.133], [88, 49.604], [94, 52.962], [105, 59.092], [113, 63.56], [138, 77.572], [155, 87.061], [184, 103.261], [190, 106.606], [196, 109.936], [212, 118.776], [219, 122.661], [224, 125.441], [247, 138.267], [254, 142.16], [259, 144.93], [263, 147.136], [280, 156.475], [293, 163.631], [302, 168.598], [315, 175.783], [321, 179.09], [327, 182.389], [328, 182.881], [339, 188.928], [349, 194.419], [358, 199.386], [361, 201.049], [364, 202.721]] },
  { id: 'jalebi-baby', title: 'Jalebi Baby', credit: 'Tesher', level: 'Medium', url: 'songs/jalebi-baby.mp3', volume: 1.16,
    beatMap: [[0, 0.379], [292, 188.766]] },
  { id: 'zeher', title: 'Zeher', credit: 'Praagya Nandiwal', level: 'Medium', url: 'songs/zeher.mp3', volume: 0.72,
    beatMap: [[0, 0.076], [363, 184.652]] },
  { id: 'ek-raat', title: 'Ek Raat', credit: 'Vilen', level: 'Easy', url: 'songs/ek-raat.mp3', volume: 0.80,
    beatMap: [[0, 0.015], [324, 216.015]] },
  { id: 'general-levy-dubplate', title: 'Hip-Hop Dubplate', credit: 'General Levy & Little Lion Sound', level: 'Hard', url: 'songs/general-levy-dubplate.mp3', volume: 0.62,
    beatMap: [[0, 2.994], [308, 197.542]] },
  { id: 'badtameez-dil', title: 'Badtameez Dil', credit: 'Benny Dayal & Shefali Alvares', level: 'Hard', url: 'songs/badtameez-dil.mp3', volume: 0.97,
    beatMap: [[0, 0.025], [22, 11.414], [27, 13.923], [39, 20.229], [51, 26.35], [60, 31.024], [68, 35.28], [76, 39.241], [83, 42.738], [90, 46.335], [99, 51.129], [101, 52.215], [501, 269.571]] },
  { id: 'starboy', title: 'Starboy', credit: 'The Weeknd ft. Daft Punk', level: 'Medium', url: 'songs/starboy.mp3', volume: 0.79,
    beatMap: [[0, 2.84], [342, 223.49]] },
  { id: 'senorita', title: 'Señorita', credit: 'Shawn Mendes & Camila Cabello', level: 'Medium', url: 'songs/senorita.mp3', volume: 0.85,
    beatMap: [[0, 0.62], [396, 203.7]] },
  { id: 'no-lie', title: 'No Lie', credit: 'Sean Paul ft. Dua Lipa', level: 'Hard', url: 'songs/no-lie.mp3', volume: 0.71,
    beatMap: [[0, 2.488], [368, 218.958]] },
  { id: 'die-for-you', title: 'Die For You (Remix)', credit: 'The Weeknd & Ariana Grande', level: 'Medium', url: 'songs/die-for-you.mp3', volume: 0.80,
    beatMap: [[0, 0.062], [256, 229.316]] },
  { id: 'sahiba', title: 'Sahiba', credit: 'Aditya Rikhari', level: 'Easy', url: 'songs/sahiba.mp3', volume: 1.12,
    beatMap: [[0, 2.901], [296, 180.5]] },
  { id: 'baarishein', title: 'Baarishein', credit: 'Anuv Jain', level: 'Easy', url: 'songs/baarishein.mp3', volume: 0.80,
    beatMap: [[0, 3.255], [82, 68.854], [122, 100.856], [125, 103.29], [140, 115.927], [172, 142.875], [178, 147.924], [183, 151.99], [189, 156.804], [195, 161.747], [200, 165.783], [206, 170.542], [218, 179.846], [227, 186.885], [233, 191.694], [239, 196.468], [243, 199.636], [250, 205.323]] },
  { id: 'bekhayali', title: 'Bekhayali', credit: 'Arijit Singh', level: 'Medium', url: 'songs/bekhayali.mp3', volume: 0.74,
    beatMap: [[0, 0.095], [11, 7.907], [17, 12.088], [24, 16.927], [58, 40.678], [67, 46.928], [202, 141.114], [210, 146.702], [214, 149.42], [221, 154.075], [226, 157.507], [301, 209.838], [313, 218.249], [318, 221.796], [326, 227.303], [355, 247.542], [433, 301.959], [439, 306.099], [449, 312.774], [460, 320.102], [465, 323.475], [490, 340.546], [499, 346.737], [505, 350.907]] },
  { id: 'reflections', title: 'Reflections', credit: 'The Neighbourhood', level: 'Medium', url: 'songs/reflections.mp3', volume: 0.90,
    beatMap: [[0, 0.13], [448, 235.909]] },
  { id: 'wine-pon-you', title: 'Wine Pon You', credit: 'Doja Cat ft. Konshens', level: 'Medium', url: 'songs/wine-pon-you.mp3', volume: 0.91,
    beatMap: [[0, 0.779], [338, 214.255]] },
  { id: 'baarish', title: 'Baarish', credit: 'Ash King & Shashaa Tirupati', level: 'Easy', url: 'songs/baarish.mp3', volume: 1.04,
    beatMap: [[0, 0.69], [9, 6.725], [22, 15.375], [144, 98.561], [186, 127.191], [190, 129.935], [195, 133.242], [204, 139.383], [284, 193.929], [297, 202.789], [322, 219.84], [332, 226.745], [359, 245.153], [369, 251.967], [404, 275.823], [418, 285.361]] },
  { id: 'zara-zara', title: 'Zara Zara Behekta Hai', credit: 'Omkar Singh ft. Aditya Bhardwaj', level: 'Easy', url: 'songs/zara-zara.mp3', volume: 0.87,
    beatMap: [[0, 0.047], [272, 236.569]] },
  { id: 'diet-mountain-dew', title: 'Diet Mountain Dew', credit: 'Lana Del Rey', level: 'Medium', url: 'songs/diet-mountain-dew.mp3', volume: 1.42,
    beatMap: [[0, 2.779], [293, 217.172]] },
  { id: 'double-take', title: 'double take', credit: 'dhruv', level: 'Easy', url: 'songs/double-take.mp3', volume: 1.27,
    beatMap: [[0, 0.072], [304, 167.412]] },
  { id: 'paaro', title: 'Paaro', credit: 'Aditya Rikhari', level: 'Easy', url: 'songs/paaro.mp3', volume: 1.28,
    beatMap: [[0, 8.012], [9, 15.59], [18, 23.252], [22, 26.585], [29, 32.272], [33, 35.574], [40, 41.526], [50, 50.181], [75, 71.622], [80, 75.863], [140, 127.291], [155, 140.191], [164, 147.884], [169, 152.149], [222, 197.576], [227, 201.901], [233, 207.204], [243, 215.899]] },
  { id: 'pal-pal', title: 'Pal Pal', credit: 'Afusic', level: 'Medium', url: 'songs/pal-pal.mp3', volume: 1.16,
    beatMap: [[0, 0.287], [250, 143.143]] },
  { id: 'rakhlo-tum-chupake', title: 'Rakhlo Tum Chupake', credit: 'Arpit Bala', level: 'Easy', url: 'songs/rakhlo-tum-chupake.mp3', volume: 0.80,
    beatMap: [[0, 2.145], [7, 8.655], [16, 16.922], [22, 22.439], [62, 59.375], [71, 67.661], [76, 72.361], [85, 80.592], [93, 87.995], [103, 97.294], [108, 101.819], [114, 107.376], [128, 120.282], [137, 128.663], [150, 140.6], [177, 165.529], [191, 178.449], [197, 184.057], [210, 196.049]] },
  { id: 'co2', title: 'Co2', credit: 'Prateek Kuhad', level: 'Easy', url: 'songs/co2.mp3', volume: 0.71,
    beatMap: [[0, 0.272], [215, 159.525]] },
  { id: 'lovesong', title: 'Lovesong', credit: 'Adele', level: 'Easy', url: 'songs/lovesong.mp3', volume: 0.92,
    beatMap: [[0, 2.572], [7, 6.306], [23, 14.707], [30, 18.403], [39, 23.003], [54, 30.72], [63, 35.31], [73, 40.463], [78, 42.972], [84, 46.075], [95, 51.712], [100, 54.292], [107, 57.883], [122, 65.576], [156, 83.001], [167, 88.673], [173, 91.737], [197, 104.063], [206, 108.658], [284, 148.677], [294, 153.805], [300, 156.893], [322, 168.163], [334, 174.329], [359, 187.145], [384, 199.976], [403, 209.718], [416, 216.403], [428, 222.534], [437, 227.164], [497, 257.939], [529, 274.356], [534, 276.956], [549, 284.598], [564, 292.331], [580, 300.502], [588, 304.543], [599, 310.225]] },
  { id: 'chidiya', title: 'Chidiya', credit: 'Vilen', level: 'Easy', url: 'songs/chidiya.mp3', volume: 1.04,
    beatMap: [[0, 6.839], [6, 10.751], [15, 16.607], [23, 21.895], [27, 24.449], [36, 30.466], [45, 36.312], [54, 42.099], [58, 44.783], [63, 48.106], [72, 53.952], [87, 63.81], [96, 69.642], [104, 74.8], [109, 78.118], [119, 84.598], [128, 90.504], [143, 100.302], [162, 112.509], [172, 118.865], [176, 121.469], [198, 136.185], [214, 146.866], [233, 159.517], [251, 171.48], [264, 180.161], [273, 186.157], [321, 218.154], [372, 252.172], [377, 255.499], [385, 260.957], [396, 268.275], [405, 274.182], [496, 334.854], [550, 370.862], [560, 377.522], [567, 382.221], [581, 391.55]] },
  {
    id: 'stomp', title: 'Snowball Stomp', credit: 'Snowberry original', level: 'Medium', bpm: 128, drums: true,
    bars: [
      'Am: A4 C5:0.5 D5:0.5 E5 C5', 'F: A4:0.5 C5:0.5 F5 E5:0.5 D5:0.5 C5', 'C: E5 G5:0.5 E5:0.5 D5 C5', 'G: D5:0.5 B4:0.5 D5 G5:2',
      'Am: A4 C5:0.5 D5:0.5 E5 A5', 'F: A5:0.5 G5:0.5 F5 E5:0.5 F5:0.5 C5', 'G: D5 G5:0.5 F5:0.5 E5:0.5 D5:0.5 B4', 'C: C5:2 G4:2',
      'F: A5 A5:0.5 G5:0.5 F5 A5', 'G: G5 D5:0.5 G5:0.5 B5:2', 'Em: G5 E5:0.5 G5:0.5 B5 G5', 'Am: A5:0.5 E5:0.5 C5 E5:2',
      'F: F5 A5:0.5 C6:0.5 A5 F5', 'G: G5:0.5 A5:0.5 B5 A5:0.5 G5:0.5 D5', 'C: E5 D5:0.5 C5:0.5 G4 E5', 'C: C5:4',
    ],
  },
  {
    id: 'mittens', title: 'Golden Mittens', credit: 'Snowberry original', level: 'Easy', bpm: 102, drums: true,
    bars: [
      'C: E5:1.5 G5:0.5 E5 C5', 'Am: A4:0.5 C5:0.5 E5:1.5 D5:0.5 C5', 'F: A4:1.5 C5:0.5 A4:0.5 C5:0.5 F5', 'G: D5:1.5 B4:0.5 G4:2',
      'C: G5:1.5 E5:0.5 C5 E5', 'Am: A5:0.5 G5:0.5 E5 C5:0.5 D5:0.5 E5', 'F: F5:1.5 E5:0.5 D5 C5', 'G: B4:0.5 D5:0.5 G5 D5:2',
      'F: A5 F5:0.5 A5:0.5 C6:1.5 A5:0.5', 'C: G5 E5:0.5 G5:0.5 E5:2', 'Dm: F5 D5:0.5 F5:0.5 A5:1.5 F5:0.5', 'G: G5:0.5 F5:0.5 D5 B4:2',
      'F: A4:0.5 C5:0.5 F5 A5 F5', 'C: E5:0.5 D5:0.5 C5 G4 E5', 'G: D5:1.5 E5:0.5 F5:0.5 D5:0.5 B4', 'C: C5:4',
    ],
  },
  {
    id: 'light', title: 'Last Light of December', credit: 'Snowberry original', level: 'Easy', bpm: 92, drums: true,
    bars: [
      'C: G4 E5:2 D5', 'Am: C5:3 A4', 'F: A4 C5:2 F5', 'G: D5:4', 'C: E5 G5:2 E5', 'Em: D5:2 B4:2', 'F: C5 A4:2 C5', 'G: D5:3 G4',
      'Am: A4 C5 E5:2', 'Em: G5:2 E5 D5', 'F: F5:2 E5 C5', 'C: E5:3 C5', 'Dm: D5 F5:2 A5', 'G: G5:2 F5 D5', 'C: C5 E5 D5 B4', 'C: C5:4',
    ],
  },
  {
    id: 'silent', title: 'Silent Night', credit: 'Franz Gruber, 1818', level: 'Easy', bpm: 88,
    bars: [
      'C: G4:1.5 A4:0.5 G4', 'C: E4:3', 'C: G4:1.5 A4:0.5 G4', 'C: E4:3',
      'G: D5:2 D5', 'G: B4:3', 'C: C5:2 C5', 'C: G4:3',
      'F: A4:2 A4', 'F: C5:1.5 B4:0.5 A4', 'C: G4:1.5 A4:0.5 G4', 'C: E4:3',
      'F: A4:2 A4', 'F: C5:1.5 B4:0.5 A4', 'C: G4:1.5 A4:0.5 G4', 'C: E4:3',
      'G: D5:2 D5', 'G: F5:1.5 D5:0.5 B4', 'C: C5:3', 'C: E5:3',
      'C: C5 G4 E4', 'G: G4:1.5 F4:0.5 D4', 'C: C4:3',
    ],
  },
  {
    id: 'jingle', title: 'Jingle Bells', credit: 'James Pierpont, 1857', level: 'Easy', bpm: 112,    // Pierpont, 1857
    bars: [
      'C: E5 E5 E5:2', 'C: E5 E5 E5:2', 'C: E5 G5 C5:1.5 D5:0.5', 'C: E5:4',
      'F: F5 F5 F5:1.5 F5:0.5', 'C: F5 E5 E5 E5:0.5 E5:0.5', 'D: E5 D5 D5 E5', 'G: D5:2 G5:2',
      'C: E5 E5 E5:2', 'C: E5 E5 E5:2', 'C: E5 G5 C5:1.5 D5:0.5', 'C: E5:4',
      'F: F5 F5 F5:1.5 F5:0.5', 'C: F5 E5 E5 E5:0.5 E5:0.5', 'G: G5 G5 F5 D5', 'C: C5:4',
    ],
  },
  {
    id: 'wish', title: 'We Wish You a Merry Christmas', credit: 'Traditional English', level: 'Medium', bpm: 118,   // Traditional
    bars: [
      '-: G4',
      'C: C5 C5:0.5 D5:0.5 C5:0.5 B4:0.5', 'F: A4 A4 A4', 'D: D5 D5:0.5 E5:0.5 D5:0.5 C5:0.5', 'G: B4 G4 G4',
      'E: E5 E5:0.5 F5:0.5 E5:0.5 D5:0.5', 'Am: C5 A4 G4:0.5 G4:0.5', 'G: A4 D5 B4', 'C: C5:2 G4',
      'C: C5 C5 C5', 'G: B4:2 B4', 'D: C5 B4 A4', 'G: G4:2 D5',
      'C: E5 D5 C5', 'C: G5 G4 G4:0.5 G4:0.5', 'G: A4 D5 B4', 'C: C5:2',
    ],
  },
  {
    id: 'deck', title: 'Deck the Halls', credit: 'Traditional Welsh', level: 'Medium', bpm: 122,  // Traditional Welsh
    bars: [
      'C: G5:1.5 F5:0.5 E5 D5', 'C: C5 D5 E5 C5', 'G C: D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5', 'G C: C5 B4 C5:2',
      'C: G5:1.5 F5:0.5 E5 D5', 'C: C5 D5 E5 C5', 'G C: D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5', 'G C: C5 B4 C5:2',
      'G: D5:1.5 E5:0.5 F5 D5', 'C G: E5:1.5 F5:0.5 G5 D5', 'C Am: E5:0.5 F#5:0.5 G5 A5:0.5 B5:0.5 C6', 'G: B5 A5 G5:2',
      'C: G5:1.5 F5:0.5 E5 D5', 'C: C5 D5 E5 C5', 'F C: A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5', 'G C: E5 D5 C5:2',
    ],
  },
  {
    id: 'carol', title: 'Carol of the Bells', credit: 'Mykola Leontovych, 1916', level: 'Hard', bpm: 138,   // Leontovych, 1916
    bars: [
      // The famous four-note bell pattern, over changing chords and then higher.
      ...['Am', 'Am', 'Am', 'Am', 'Am', 'C', 'F', 'Am'].map(chord => `${chord}: C5 B4:0.5 C5:0.5 A4`),
      ...['Am', 'C', 'F', 'Am'].map(chord => `${chord}: E5 D5:0.5 E5:0.5 C5`),
      ...['Am', 'C', 'F', 'E'].map(chord => `${chord}: C6 B5:0.5 C6:0.5 A5`),
      ...['Am', 'C', 'F', 'Am'].map(chord => `${chord}: C5 B4:0.5 C5:0.5 A4`),
      'Am: A4:3',
    ],
  },
];

// These songs come first in the list, in this order, with a "Recommended" tag.
const RECOMMENDED = [
  'snowman', 'end', 'beggin', 'apt', 'lovesong',
  'come-and-get-your-love', 'baarishein', 'zara-zara', 'jingle', 'sunflower',
];
const listPlace = song => RECOMMENDED.includes(song.id) ? RECOMMENDED.indexOf(song.id) : RECOMMENDED.length;
SONGS.sort((a, b) => listPlace(a) - listPlace(b));      // the other songs keep their order

// First note is the left-hand bass, the rest are the chord.
const CHORDS = {
  C:  ['C3', 'E4', 'G4'],
  D:  ['D3', 'F#4', 'A4'],
  E:  ['E3', 'G#4', 'B4'],
  Em: ['E3', 'G4', 'B4'],
  Dm: ['D3', 'F4', 'A4'],
  F:  ['F2', 'F4', 'A4'],
  G:  ['G2', 'G4', 'B4'],
  Am: ['A2', 'E4', 'A4'],
};

/* ==================== 3. SONGS INTO TILES ==================== */

// 'A4' -> 440. Each semitone multiplies the frequency by the 12th root of 2.
function noteToFrequency(name) {
  const semitones = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const sharp = name.includes('#') ? 1 : 0;
  const octave = Number(name.at(-1));
  return 440 * 2 ** ((semitones[name[0]] + sharp - 9) / 12 + octave - 4);
}

// The tune picks the lanes: higher notes step right, lower notes step left,
// and a repeated note jumps two lanes. So the next tile is never in the same lane.
function nextLane(lane, before, now) {
  const step = now > before ? 1 : now < before ? -1 : 2;
  return (lane + step + LANES) % LANES;
}

// Reads one song and returns its tiles, each with a beat, lane and sounds.
// Later laps are busier: more filler tiles and more pairs.
function readSong(song, lap = 0) {
  const tiles = [];
  let beat = 0;
  let lane = 1;
  let previous = 0;

  const add = (at, length, frequency, extra) => {
    lane = nextLane(lane, previous, frequency);
    previous = frequency;
    const tile = { beat: at, length, lane, frequency, backing: [], hold: false, pair: false, ...extra };
    tiles.push(tile);
    return tile;
  };

  song.bars.forEach((bar, barIndex) => {
    const [chordText, noteText] = bar.split(': ');
    const chords = chordText.split(' ');
    const tokens = noteText.split(' ').map(token => {
      const [name, length = 1] = token.split(':');
      return { frequency: noteToFrequency(name), length: Number(length) };
    });
    const barLength = tokens.reduce((sum, token) => sum + token.length, 0);
    let position = 0;
    let lastChord = -1;

    for (const { frequency, length } of tokens) {
      // Left hand: bass and chord when the chord starts, softer chord on other beats.
      const chordIndex = Math.floor(position / (barLength / chords.length));
      const [bass, ...upper] = (CHORDS[chords[chordIndex]] ?? []).map(noteToFrequency);
      const chordStarts = chordIndex !== lastChord;
      const backing = [];
      if (bass && chordStarts) backing.push(bass);
      if (bass && Number.isInteger(position)) backing.push(...upper);
      lastChord = chordIndex;

      // The tune's own note. Notes of 3 beats or more begin with a hold.
      const at = beat + position;
      const hold = length >= 3;
      const tile = add(at, hold ? 1.5 : Math.min(length, 1), frequency, { backing, hold });

      // Pairs: a second tile on the same beat, two lanes away.
      if (bass && chordStarts && (lap > 0 || barIndex % 2 === 1)) {
        tile.pair = true;
        tiles.push({ ...tile, lane: (lane + 2) % LANES, length: Math.min(length, 1),
          frequency: upper[0], backing: [], hold: false });
      }

      // Fillers: chord notes that keep hands busy while a long note rings.
      if (bass) {
        for (let offset = hold ? 2 : 1; offset + 1 <= length; offset++) {
          const split = lap > 0 && offset + 1 === length;
          add(at + offset, split ? 0.5 : 1, upper[offset % 2], { soft: true });
          if (split) add(at + offset + 0.5, 0.5, upper[(offset + 1) % 2], { soft: true });
        }
      }
      position += length;
    }
    beat += barLength;
  });
  return { tiles, beats: beat };
}

/* ----- Charts: which tiles a recording has ----- */

// A chart (near the end of this file) is written like sheet music, with a space after every
// four beats. Each character is one step, and "steps" says how many steps make a beat:
//   .  nothing        0 1 2 3  a tile in that lane        a b c d  a hold in that lane
//   -  the hold goes on        P Q R  two tiles at once (lanes 0+2, 1+3, 0+3)
// "zigzag" in a chart means the thumbs always take turns, in the lanes below.
// "storm" is a part, from beat to beat, with as many tiles as possible.
const ZIGZAG = [[0, 2], [1, 2], [1, 3], [0, 3]];
const STORM_GAP = 0.1;          // seconds between two tiles there, at least
const CHART_PAIRS = { P: [0, 2], Q: [1, 3], R: [0, 3] };

function readChart(song, lap) {
  const { steps, chart, zigzag, storm = [Infinity, Infinity] } = CHARTS[song.id];
  const inStorm = beat => beat >= storm[0] && beat < storm[1];
  const notes = [];
  [...chart.replaceAll(' ', '')].forEach((mark, i) => {
    if (mark === '-') notes.at(-1).length += 1 / steps;
    if (mark === '-' || mark === '.' || i / steps > song.beats) return;
    const lanes = CHART_PAIRS[mark] ?? ['abcd'.includes(mark) ? 'abcd'.indexOf(mark) : Number(mark)];
    const place = i % steps;                           // holds and whole beats matter most, then halves
    if (lap === 2 && inStorm(i / steps) && place === 3) return;       // every fourth one rests at 1.5x
    const weight = i === 0 || 'abcd'.includes(mark) ? 4 : place === 0 ? 3 : place * 2 === steps || place === 2 ? 2 : 1;
    notes.push({ beat: i / steps, lanes, weight, hold: 'abcd'.includes(mark), length: 1 / steps });
  });

  // In faster rounds some notes come too soon after each other to tap.
  // The ones on the beat stay, and the ones between them go.
  const inBeats = seconds => seconds * song.bpm * ROUNDS[lap].speed / 60 - 0.01;
  const gap = inBeats(DIFFICULTIES[song.level].gap), stormGap = inBeats(STORM_GAP);
  const kept = [];
  for (const weight of [4, 3, 2, 1]) {
    for (const note of notes) {
      const room = inStorm(note.beat) ? stormGap : gap;
      if (note.weight === weight && kept.every(other => Math.abs(other.beat - note.beat) >= room)) kept.push(note);
    }
  }
  kept.sort((a, b) => a.beat - b.beat);

  // Quick tiles always swap between the left and right half of the screen, one for each thumb.
  const tiles = [];
  let before = null;
  for (const { beat, lanes, hold, length } of kept) {
    if (zigzag) {
      // Left thumb, right thumb, left, right. Every four beats the thumbs move to the next two lanes.
      const [left, right] = ZIGZAG[Math.floor(beat / 4) % ZIGZAG.length];
      const lane = before && before.lane < 2 ? right : left;
      tiles.push({ beat, part: 0, lane, length, hold, pair: false });
      before = { beat, pair: false, lane };
      continue;
    }
    const pair = lanes.length === 2;
    let places = lanes;
    if (!pair && before && !before.pair && beat - before.beat < 1.5 && (lanes[0] < 2) === (before.lane < 2)) {
      places = [(lanes[0] + 2) % LANES];
    }
    for (const lane of places) tiles.push({ beat, part: 0, lane, length, hold, pair });
    before = { beat, pair, lane: places[0] };
  }
  return tiles;
}

/* ----- Your own songs: files you add, kept in this browser on this device ----- */

const SAVED = 'download:';      // marks a song that came with the game, not an added file

// IndexedDB is the browser's store for large data. Nothing is ever uploaded.
function openSongStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('candy-keys', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('songs');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs one action, such as store => store.get(name), and waits until it is saved.
async function songStore(mode, action) {
  const database = await openSongStore();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('songs', mode);
    const request = action(transaction.objectStore('songs'));
    transaction.oncomplete = () => { database.close(); resolve(request.result); };
    transaction.onabort = transaction.onerror = () => { database.close(); reject(transaction.error); };
  });
}

// "bytes" is only kept in memory when the browser refuses to save the file.
function listOwnSong(fileName, bytes = null) {
  const title = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 36) || 'My song';
  const song = { id: 'own-' + title, title, credit: 'On this device', level: null, fileName, bytes };
  const old = SONGS.findIndex(other => other.fileName === fileName);
  if (old >= 0) SONGS.splice(old, 1);
  SONGS.unshift(song);
  return song;
}

// Gets a whole song before play starts. It is then saved in the browser, so the
// next time needs no internet at all.
async function download(song, report, signal) {
  const key = SAVED + song.url;
  song.bytes ??= await songStore('readonly', store => store.get(key)).catch(() => null);
  if (song.bytes) return song.bytes;

  const response = await fetch(song.url, { signal });
  if (!response.ok) throw new TypeError('download failed');
  const size = Number(response.headers.get('Content-Length'));
  const chunks = [];
  let received = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    report('Loading the song', size ? 0.7 * Math.min(1, received / size) : 0.3);
  }
  song.bytes = await new Blob(chunks).arrayBuffer();
  songStore('readwrite', store => store.put(song.bytes, key)).catch(() => {});   // no space: load it again next time
  return song.bytes;
}

// Decodes the file and builds its tiles. Only one song stays decoded, as they are large.
async function prepareOwnSong(song, report = () => {}, signal) {
  const bytes = song.url ? await download(song, report, signal)
    : song.bytes ?? await songStore('readonly', store => store.get(song.fileName));
  report('Finding the beat', 0.7);
  await nextFrame();
  const recording = await audio.decodeAudioData(bytes.slice(0));      // decoding empties its copy
  signal?.throwIfAborted();
  const { onsets, brightness, rate } = findOnsets(recording);
  const beatFrames = song.beatMap ? readBeatMap(song.beatMap, onsets, rate) : findBeats(onsets, rate);
  let end = brightness.length - 1;
  while (brightness[end] < 0.3) end--;                               // silence after the song
  while (beatFrames.at(-1) > end) beatFrames.pop();
  if (beatFrames.length < 40) throw new Error('too short');

  for (const other of SONGS) {
    if (other === song) continue;
    delete other.recording;
    delete other.samples;
    if (other.url) delete other.bytes;                               // saved in the browser, so free the memory
  }
  const beats = beatFrames.length - 1;
  const tempo = 60 * rate * beats / (beatFrames.at(-1) - beatFrames[0]);
  Object.assign(song, {
    recording, beats,
    // Reading the sound is slow for a whole song, so it is done once, here.
    samples: [0, recording.numberOfChannels - 1].map(channel => recording.getChannelData(channel)),
    level: song.level ?? (tempo < 110 ? 'Easy' : tempo < 140 ? 'Medium' : 'Hard'),
    bpm: tempo,
    beatTimes: beatFrames.map(frame => frame / rate),                // seconds
    laps: CHARTS[song.id] ? null : [0, 1, 2].map(lap => tilesFromBeats(beatFrames, beats, lap, onsets, brightness)),
  });
}

// Cuts the sound into short frames and measures how much louder each one is than
// the last, in the bass and in the treble. A sudden rise is an "onset": a drum or note.
function findOnsets(buffer) {
  const size = 512;
  const left = buffer.getChannelData(0), right = buffer.getChannelData(buffer.numberOfChannels - 1);
  const count = Math.floor(left.length / size);
  const rate = buffer.sampleRate / size;                             // frames per second
  const smoothing = 1 - Math.exp(-2 * Math.PI * 150 / buffer.sampleRate);
  const bass = new Float32Array(count), treble = new Float32Array(count);
  let low = 0, previous = 0;
  for (let frame = 0; frame < count; frame++) {
    let bassSum = 0, trebleSum = 0;
    for (let i = frame * size; i < (frame + 1) * size; i++) {
      const sample = left[i] + right[i];
      low += (sample - low) * smoothing;                             // keeps only slow waves
      bassSum += low * low;
      trebleSum += (sample - previous) ** 2;                         // keeps only fast changes
      previous = sample;
    }
    bass[frame] = Math.sqrt(bassSum / size);
    treble[frame] = Math.sqrt(trebleSum / size);
  }

  const loudness = band => {                                         // roughly how ears hear it
    const top = band.reduce((a, b) => Math.max(a, b), 1e-6);
    return band.map(value => Math.log(1 + 50 * value / top));
  };
  const bassLoud = loudness(bass), trebleLoud = loudness(treble);
  const onsets = bassLoud.map((value, i) => i === 0 ? 0 :
    Math.max(0, value - bassLoud[i - 1]) + Math.max(0, trebleLoud[i] - trebleLoud[i - 1]));
  const spread = Math.sqrt(onsets.reduce((sum, value) => sum + value * value, 0) / count) || 1;
  return { onsets: onsets.map(value => value / spread), brightness: trebleLoud, rate };
}

function findBeats(onsets, rate) {
  // 1. Tempo: slide the onsets along themselves. The slide that matches best is one
  //    beat long. Tempos near 120 are preferred, as most songs are close to it.
  let period = 0, best = -Infinity;
  for (let lag = Math.floor(rate * 60 / 180); lag <= rate * 60 / 70; lag++) {
    let match = 0;
    for (let i = lag; i < onsets.length; i++) match += onsets[i] * onsets[i - lag];
    match *= Math.exp(-0.5 * (Math.log2(lag / (rate * 0.5)) / 0.9) ** 2);
    if (match > best) { best = match; period = lag; }
  }
  // 2. Beats: find the chain of frames that lands on strong onsets while staying
  //    about one period apart. This follows songs that speed up or slow down.
  const score = new Float32Array(onsets.length), from = new Int32Array(onsets.length).fill(-1);
  for (let i = 0; i < onsets.length; i++) {
    let top = 0;
    for (let gap = period >> 1; gap <= period * 2 && gap <= i; gap++) {
      const value = score[i - gap] - 100 * Math.log(gap / period) ** 2;
      if (value > top) { top = value; from[i] = i - gap; }
    }
    score[i] = onsets[i] + top;
  }
  let last = Math.max(0, onsets.length - period * 2);
  for (let i = last; i < onsets.length; i++) if (score[i] > score[last]) last = i;
  const beats = [];
  for (let i = last; i >= 0; i = from[i]) beats.unshift(i);
  while (beats[0] >= period) beats.unshift(beats[0] - period);       // fill a quiet intro
  return beats;
}

// Turns a beat map into beats. Some phones add a moment of silence when they open an MP3,
// so the whole map moves to where it matches the sound best.
function readBeatMap(map, onsets, rate) {
  const beats = [];
  map.slice(1).forEach(([beat, time], i) => {
    const [fromBeat, fromTime] = map[i];
    for (let b = fromBeat; b < beat; b++) beats.push(rate * (fromTime + (time - fromTime) * (b - fromBeat) / (beat - fromBeat)));
  });
  beats.push(rate * map.at(-1)[1]);

  let best = -1, move = 0;
  for (let shift = -0.08 * rate; shift <= 0.08 * rate; shift += 0.25) {
    let match = 0;
    for (const beat of beats) {
      const at = beat + shift, before = Math.floor(at);
      match += (onsets[before] || 0) * (before + 1 - at) + (onsets[before + 1] || 0) * (at - before);
    }
    if (match > best) { best = match; move = shift; }
  }
  return beats.map(beat => beat + (Math.abs(move) > 0.012 * rate ? move : 0)).filter(beat => beat >= 0);
}

// A tile on every beat, two on busy beats, holds in calm places and pairs on accents.
// Later rounds are busier.
function tilesFromBeats(beatFrames, count, lap, onsets, brightness, split = 2) {
  const reach = 4;                                                   // frames, about 45 ms
  const strongest = frame => {                                       // the clearest hit near a moment
    let best = frame;
    for (let f = frame - reach; f <= frame + reach; f++) if ((onsets[f] || 0) > (onsets[best] || 0)) best = f;
    return { frame: best, value: onsets[best] || 0 };
  };
  const beats = [], between = [];
  for (let i = 0; i < count; i++) {
    const from = beatFrames[i], length = beatFrames[i + 1] - from;
    beats.push(strongest(Math.round(from)));
    // The clearest hit between this beat and the next: at the half, or at a third.
    const places = Array.from({ length: split - 1 }, (_, k) => (k + 1) / split)
      .map(part => ({ part, ...strongest(Math.round(from + part * length)) }));
    between.push(places.reduce((a, b) => b.value > a.value ? b : a));
  }
  const level = (list, share) => list.map(hit => hit.value).sort((a, b) => a - b)[Math.floor(count * share)];
  const clear = [...onsets].sort((a, b) => a - b)[Math.floor(onsets.length * 0.9)];
  const busy = Math.max(clear, level(between, [0.8, 0.7, 0.62][lap]));
  const calm = level(beats, 0.3), accent = level(beats, 0.6);

  const tiles = [];
  let lane = 1, previous = 0, last = 0;                              // last = beat of the last tile
  const add = (i, part, extra) => {
    const bright = brightness[Math.round(beatFrames[i])];                     // brighter sound, further right
    lane = nextLane(lane, previous, bright);
    previous = bright;
    last = i;
    tiles.push({ beat: i + part, length: 1, part, lane, hold: false, pair: false, ...extra });
  };
  for (let i = 0; i < count; i++) {
    const hit = beats[i], middle = between[i];
    const quiet = beats[i + 1]?.value <= calm && middle.value < busy;
    const accented = i % 4 === 0 && hit.value >= accent && middle.value <= busy;
    // Nothing is played on this beat, so it has no tile. A clear hit just after it gets one.
    // But never leave a long gap.
    if (i > 0 && hit.value < clear && (i - last < 2 || middle.value >= clear)) {
      if (middle.value >= clear) add(i, middle.part);
      continue;
    }
    if (i > 0 && hit.value >= clear && (i % 8 === 4 || accented)) {
      add(i, 0, { pair: true });
      tiles.push({ ...tiles.at(-1), lane: (lane + 2) % LANES });
    } else if (i > 0 && i % 2 === 0 && i + 2 < count && quiet) {
      add(i, 0, { hold: true, length: 1.5 });
      i++;                                                           // the hold covers two beats
    } else {
      add(i, 0);
      if (i > 0 && middle.value > busy) add(i, middle.part);
    }
  }
  return tiles;
}

/* ==================== 4. SOUND ==================== */

let audio = null;               // created on the first tap, as browsers require
let volume = null;
let pianoWave = null;
let noise = null;
let muted = false;

function setUpAudio() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    volume = audio.createGain();
    volume.gain.value = muted ? 0 : 0.8;
    volume.connect(audio.createDynamicsCompressor()).connect(audio.destination);
    // A string rings at its main pitch plus quieter multiples of it (harmonics).
    const harmonics = [0, 1, 0.55, 0.3, 0.22, 0.12, 0.08, 0.05, 0.03];
    pianoWave = audio.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics));

    noise = audio.createBuffer(1, audio.sampleRate * 0.1, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  audio.resume();
}

// One piano string: a sharp attack, a long fade, and a tone that gets duller.
function playPiano(frequency, loudness, seconds, delay) {
  const now = audio.currentTime + delay;
  const length = Math.max(1.1, seconds + 0.5) * (frequency < 200 ? 1.5 : 1);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(loudness, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(loudness * 0.4, now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);

  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(9000, frequency * 9), now);
  filter.frequency.exponentialRampToValueAtTime(frequency * 2.5, now + length * 0.6);
  filter.connect(gain).connect(volume);

  // Two strings a hair out of tune sound warmer than one.
  for (const detune of [-3, 3]) {
    const string = audio.createOscillator();
    string.setPeriodicWave(pianoWave);
    string.frequency.value = frequency;
    string.detune.value = detune;
    string.connect(filter);
    string.start(now);
    string.stop(now + length);
  }
}

function playSimple(type, frequency, loudness, length, delay = 0) {
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(loudness, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(volume);
  oscillator.start(start);
  oscillator.stop(start + length);
  return oscillator;
}

function playTile(tile, delay) {
  const seconds = tile.length * 60 / beatsPerMinute();
  playPiano(tile.frequency, tile.soft ? 0.17 : 0.3, seconds, delay);
  tile.backing.forEach(frequency => playPiano(frequency, 0.1, seconds, delay));
}

// The music plays by itself. It never waits for the player or changes with their
// taps. Each frame we book the sounds due in the next 0.1 seconds at their exact time.
function playMusic() {
  const secondsUntil = beat => Math.max(0, (beat - state.songBeat) * 60 / beatsPerMinute() - soundDelay());
  for (const tile of state.tiles) {
    if (tile.played || secondsUntil(tile.beat) > 0.1) continue;
    tile.played = true;
    playTile(tile, secondsUntil(tile.beat));
  }
  while (secondsUntil(state.nextHalfBeat / 2) <= 0.1) {
    playBackingBeat(state.nextHalfBeat, secondsUntil(state.nextHalfBeat / 2));
    state.nextHalfBeat++;
  }
}

/* ----- Playing a recording at any speed, without squeaky voices ----- */
let player = null;

// A time below zero means the music starts that much later.
function startRecording(time) {
  const from = Math.max(0, time);
  const startsAt = audio.currentTime + 0.05 + Math.max(0, -time) / state.speed;
  const gain = audio.createGain();
  gain.gain.value = state.song.volume ?? 1;
  gain.connect(volume);
  player = {
    gain,
    delay: soundDelay(),                          // eased towards what the phone reports
    since: audio.currentTime,
    read: Math.round(from * audio.sampleRate),    // sample of the song to play next
    piece: Math.round(from * audio.sampleRate),   // where the last piece was cut from
    nextAt: startsAt,                             // when the next part must start
    parts: [{ at: startsAt, from, speed: state.speed }],   // what plays when, to know where we are
  };
  feedRecording();
}

// Keeps the next 0.4 seconds of sound ready.
function feedRecording() {
  const { currentTime } = audio;
  // Keep a full second ready, in case the phone is busy. Add only one part per frame.
  for (let parts = 0; player && player.nextAt < currentTime + (parts ? 0.3 : 1); parts++) {
    player.nextAt = Math.max(player.nextAt, audio.currentTime);
    const buffer = stretchRecording(state.speed);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(player.gain);
    source.start(player.nextAt);
    player.nextAt += buffer.duration;
  }
}

function stretchRecording(speed) {
  const size = 1024, pieces = 8, reach = 480;     // samples: 21 ms pieces, nudged up to 10 ms
  const input = state.song.samples;
  const output = audio.createBuffer(2, size * pieces, audio.sampleRate);
  player.parts.push({ at: player.nextAt, from: player.read / audio.sampleRate, speed });
  if (player.parts.length > 12) player.parts.shift();

  for (let n = 0; n < pieces; n++) {
    const follow = player.piece;                  // what would come next with no skip
    const target = Math.round(player.read + size * (speed - 1) / 2);   // the middle of the skip
    let cut = target;
    if (cut !== follow) {
      let best = -Infinity;
      for (let nudge = -reach; nudge <= reach; nudge += 4) {
        let match = 0;
        for (let i = 0; i < size; i += 8) {
          match += (input[0][follow + i] || 0) * (input[0][target + nudge + i] || 0);
        }
        match -= Math.abs(nudge) * 1e-6;          // in silence, do not nudge
        if (match > best) { best = match; cut = target + nudge; }
      }
    }
    for (const channel of [0, 1]) {
      const from = input[channel], to = output.getChannelData(channel);
      for (let i = 0; i < size; i++) {
        const fade = i / size;
        to[n * size + i] = (from[follow + i] || 0) * (1 - fade) + (from[cut + i] || 0) * fade;
      }
    }
    player.piece = cut + size;
    player.read += size * speed;
  }
  return output;
}

function stopRecording() {
  player?.gain.gain.setTargetAtTime(0, audio.currentTime, 0.1);        // a short fade
  player = null;
}

// Sound takes a moment to reach the speaker. Tiles wait for it, so eyes and ears agree.
const soundDelay = () => audio.outputLatency || audio.baseLatency || 0;

// Follows the recording's own clock, so the tiles can never drift away from it.
// Frame time keeps the movement smooth, and small errors are corrected gently.
function followRecording(seconds) {
  const { beatTimes } = state.song;
  // The delay a phone or headphones report can waver many times a second. Following it calmly
  // keeps the tiles from shaking. A real change, such as putting headphones on, is followed faster.
  const change = soundDelay() - player.delay;
  const starting = audio.currentTime - player.since < 1;
  player.delay += change * (starting || Math.abs(change) > 0.05 ? 0.1 : 0.01);
  const now = audio.currentTime - player.delay;
  const part = player.parts.findLast(p => p.at <= now) ?? player.parts[0];
  const heard = part.from + (now - part.at) * part.speed;
  const step = seconds * part.speed;
  const error = heard - (state.songTime + step);
  // Tiles ahead of the sound slow down a little, so they never stop or jump back.
  // Tiles left behind by a stutter go straight to the right place.
  const nudge = Math.max(-step / 2, Math.min(step / 2, error * 0.05));
  state.songTime += error > 0.1 * part.speed ? step + error : step + nudge;
  let beat = Math.max(0, beatTimes.findLastIndex(time => time <= state.songTime));
  beat = Math.min(beat, beatTimes.length - 2);
  state.songBeat = beat + (state.songTime - beatTimes[beat]) / (beatTimes[beat + 1] - beatTimes[beat]);
}

function playMistake() { playSimple('sawtooth', 92, 0.16, 0.3); playSimple('sawtooth', 98, 0.16, 0.3); }

// Called for every half beat. Sleigh bells keep time in every song, and pop songs
// add a kick on beats 1 and 3 and a clap on beats 2 and 4.
function playBackingBeat(halfBeat, delay) {
  playNoise('highpass', 7000, halfBeat % 2 === 0 ? 0.13 : 0.05, 0.08, delay);
  if (!state.song.drums) return;
  if (halfBeat % 4 === 0) {
    playSimple('sine', 120, 0.36, 0.22, delay).frequency
      .exponentialRampToValueAtTime(45, audio.currentTime + delay + 0.15);
  }
  if (halfBeat % 4 === 2) playNoise('bandpass', 1700, 0.24, 0.1, delay);
}

function playNoise(filterType, frequency, loudness, length, delay = 0) {
  const start = audio.currentTime + delay;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  filter.type = filterType;
  filter.frequency.value = frequency;
  gain.gain.setValueAtTime(loudness, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(volume);
  source.start(start);
}

function playJingle() {
  ['G5', 'C6', 'E6', 'G6'].forEach((n, i) => playSimple('sine', noteToFrequency(n), 0.13, 0.5, i * 0.08));
}

/* ==================== 5. STATE ==================== */

const state = { screen: 'title', song: null, tiles: [] };

function resetRound(song) {
  Object.assign(state, {
    song, beats: song.beats ?? readSong(song).beats,
    songBeat: 0,
    songTime: song.beatTimes?.[0] ?? 0,   // seconds into a recording
    nextHalfBeat: 0,            // the next backing beat to play
    started: false,             // the song waits for the first tap
    lap: 0,                     // rounds finished
    speed: ROUNDS[0].speed,     // 1.25 is one and a quarter times as fast
    score: 0, reward: 0,        // reward = how many discounts are unlocked
    santaAt: 0,                 // glides towards songsDone, so Santa never jumps
    wait: 0,                    // seconds left on the screen between rounds
    lives: LIVES, streak: 0, safeUntil: 0, clock: 0,
    ending: 0,                  // counts down after the last mistake
    shake: 0,
    tiles: [], bits: [], popups: [], flashes: [], gains: [],
    pads: Array(LANES).fill(0), // glow of each lane, fades to 0
    holds: new Map(),           // finger or key -> the tile it is holding
  });
  setUpTiles();
}

const beatsPerMinute = () => state.song.bpm * state.speed;

// How many times the song is done, such as 1.5 in the middle of round 2.
function songsDone() {
  const part = state.lap < ROUNDS.length ? state.songBeat / state.beats : 0;
  return state.lap + Math.min(0.999, Math.max(0, part));
}

// Tiles in one lane must not touch. A tile too close to an earlier one moves to a free lane.
function keepApart(tiles) {
  const placed = [];
  for (const tile of tiles) {
    const near = placed.slice(-6).filter(other => tile.beat - other.beat < (other.hold ? 2 : 1));
    const taken = near.map(other => other.lane);
    const free = [2, 1, 3].map(step => (tile.lane + step) % LANES).find(lane => !taken.includes(lane));
    placed.push(taken.includes(tile.lane) && free !== undefined ? { ...tile, lane: free } : tile);
  }
  return placed;
}

// Makes the tiles for this round. When the song is very fast, notes between the beats
// have no tile, because nobody could tap them. They still play.
function setUpTiles() {
  const { song, lap } = state;
  if (CHARTS[song.id]) {
    state.tiles = readChart(song, lap).map(tile => ({ ...tile, age: 0, result: 'waiting' }));
    state.tiles[0].first = lap === 0;
    return;
  }
  const tiles = song.laps ? song.laps[lap] : readSong(song, lap).tiles;
  const gap = DIFFICULTIES[state.song.level].gap * beatsPerMinute() / 60;      // in beats
  const onBeat = tile => !(tile.part ?? tile.beat % 1);
  let last = -Infinity;                                // beat of the last tile that stays
  state.tiles = keepApart(tiles).map((tile, i) => {
    const next = tiles.slice(i + 1, i + 5).find(onBeat);
    const close = tile.beat - last < gap || (next && next.beat - tile.beat < gap);
    const skip = !onBeat(tile) && close;
    if (!skip) last = tile.beat;
    return { ...tile, age: 0, result: skip ? 'skipped' : 'waiting' };
  });
  state.tiles[0].first = state.lap === 0;
}

// Storage can be blocked in private windows, so never let it break the game.
const storage = {
  get(key) { try { return localStorage.getItem('candy-keys-' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('candy-keys-' + key, value); } catch { /* play on */ } },
};

/* ==================== 6. RULES ==================== */

// Rapid songs have tiles on quarter beats, so they fall as if the beat were twice as fast.
const pace = () => state.song.bpm * (CHARTS[state.song.id]?.rapid ? 2 : 1);

// How fast tiles fall, in screens per second. It never changes during a round.
function fallSpeed() {
  const speed = TILE_SIZE * 2 * pace() / 60;
  return Math.min(FASTEST_ROUND, Math.min(FASTEST_FALL, Math.max(SLOWEST_FALL, speed)) * state.speed);
}

// One beat of the song is always this many pixels, so tiles fall in tempo.
const beatHeight = () => view.height * fallSpeed() * 60 / beatsPerMinute();

// Where the line is for this song. Tempos between slow and fast get a place between.
function lineNow() {
  const share = (pace() - SLOW_SONG.bpm) / (FAST_SONG.bpm - SLOW_SONG.bpm);
  const lift = state.song.level === 'Hard' ? 0 : LINE_LIFT * Math.min(state.lap, ROUNDS.length - 1);
  return view.height * (SLOW_SONG.line + (FAST_SONG.line - SLOW_SONG.line) * Math.min(1, Math.max(0, share)) - lift);
}

// A tile's lower edge meets the line exactly on its beat: that is the moment to tap.
// A hold is as tall as its note is long, so its top meets the line when the note ends.
const tapHeight = () => view.height * TILE_SIZE;
const tileHeight = tile => tile.hold ? Math.max(tapHeight() * 1.5, distance(tile.beat, tile.beat + tile.length)) : tapHeight();
const tileBottom = tile => lineNow() - distanceAhead(tile.beat);

// In a recording the tempo can drift a little. Tiles are placed by time there, not by beat,
// so they fall at one steady speed and still meet the line exactly on the beat.
const pixelsPerSecond = () => view.height * fallSpeed() / state.speed;      // per second of the recording
function timeOfBeat(beat) {
  const times = state.song.beatTimes;
  const i = Math.min(times.length - 2, Math.max(0, Math.floor(beat)));
  return times[i] + (beat - i) * (times[i + 1] - times[i]);
}
const distance = (from, to) => state.song.beatTimes
  ? (timeOfBeat(to) - timeOfBeat(from)) * pixelsPerSecond() : (to - from) * beatHeight();
const distanceAhead = beat => state.song.beatTimes
  ? (timeOfBeat(beat) - state.songTime) * pixelsPerSecond() : (beat - state.songBeat) * beatHeight();

// A tile is "ready" just around its beat. Tapping it then is Perfect.
function isReady(tile) {
  const late = -distanceAhead(tile.beat) / (view.height * fallSpeed());         // in seconds
  return tile.result === 'waiting' && late >= -PERFECT_EARLY && late <= PERFECT_LATE;
}

// "finger" identifies the touch or key, so several can be used at once.
function press(lane, finger) {
  if (state.screen !== 'playing' || state.ending) return;
  state.pads[lane] = 1;

  // The next two tiles count, and any tile due very soon. So fast rolls are forgiven, and one
  // missed tile does not spoil the taps after it.
  const waiting = state.tiles.filter(tile => tile.result === 'waiting');
  const later = waiting.find(tile => tile.beat > waiting[0].beat);
  const soon = state.songBeat + EARLY_TAP * beatsPerMinute() / 60;
  const lastBeat = later ? Math.max(later.beat, soon) : Infinity;
  const tile = waiting.find(g => g.lane === lane && g.beat <= lastBeat && tileBottom(g) > 0);

  if (!state.started) {
    if (!tile?.first) return;        // the first tile starts the song
    state.started = true;
    if (state.song.recording) startRecording(state.songTime);
  }
  if (tile) hitTile(tile, finger);
  else if (!justOpened(lane) && state.songBeat >= 0) loseLife(lane, 'WRONG LANE');
}

// A nervous second tap on a tile that just opened is ignored.
function justOpened(lane) {
  return state.tiles.some(tile => tile.lane === lane && tile.result === 'hit' && tile.age < 0.2);
}

function hitTile(tile, finger) {
  const perfect = isReady(tile);
  const early = state.songBeat < tile.beat;
  state.streak = perfect ? state.streak + 1 : 0;
  const sparkle = state.streak >= SPARKLE_STREAK;

  tile.result = 'hit';
  let points = sparkle ? SPARKLE_POINTS : perfect ? PERFECT_POINTS : HIT_POINTS;
  let message = perfect ? 'PERFECT' : 'GREAT';
  const note = perfect ? (state.streak > 1 ? `x${state.streak}` : '') : early ? 'early' : 'late';
  if (state.streak === SPARKLE_STREAK) message = 'ON FIRE!';
  const healed = perfect && state.streak % LIFE_STREAK === 0 && state.lives < LIVES;
  if (healed) state.lives++;             // addScore below updates the lives on screen

  const twin = tile.pair && state.tiles.find(g => g !== tile && g.pair && g.beat === tile.beat);
  if (twin && twin.result === 'hit') {
    points += DOUBLE_BONUS;
    message = 'DOUBLE';
  }

  if (healed) {
    message = '+1 LIFE';
    celebrate(12);
  }
  addPopup(message, healed ? 1.6 : 0.8, note);
  navigator.vibrate?.(8);
  if (perfect) burst(tile, 2);
  if (tile.hold) {
    tile.holding = true;
    state.holds.set(finger, tile);
  }
  addScore(points);
}

function addScore(points) {
  state.score += points;
  updateHeader();
}

// The four prizes of the song being played.
const rewards = () => DIFFICULTIES[state.song.level].rewards;

function rewardText({ off, grand }) {
  return grand ? `GRAND ₹${off} OFF!` : `₹${off} OFF!`;
}

// Every discount on the bar also gives a life back.
function checkRewards() {
  const next = rewards()[state.reward];
  if (!next || songsDone() < next.at) return;
  state.reward++;
  state.lives = Math.min(LIVES, state.lives + 1);
  addPopup(rewardText(next), next.grand ? 3 : 1.6);
  celebrate(next.grand ? 40 : 12);
  if (!player) playJingle();             // over a recording it could clash
  updateHeader();
}

// The song has ended: the next round, or the results after the last one.
function finishRound() {
  [...state.holds.keys()].forEach(release);
  stopRecording();
  state.lap++;
  state.songBeat = 0;
  state.tiles = [];
  checkRewards();
  if (state.lap === ROUNDS.length) state.ending = 2.5;
  else showTransition();
}

function addGain(tile, text) {
  const y = Math.max(view.top + 90, tileBottom(tile) - tileHeight(tile) - 16);
  state.gains.push({ text, x: laneCenter(tile.lane), y, age: 0 });
}

function release(finger) {
  const tile = state.holds?.get(finger);
  if (tile) tile.holding = false;
  state.holds?.delete(finger);
}

// Holding until the tile's top reaches the line earns its length in points.
function updateHolds() {
  for (const [finger, tile] of state.holds) {
    if (tileBottom(tile) - tileHeight(tile) < lineNow()) continue;
    const points = Math.max(2, Math.round(tile.length));
    addGain(tile, `+${points}`);
    release(finger);
    addScore(points);
  }
}

function loseLife(lane, reason) {
  state.flashes.push({ lane, age: 0 });
  if (state.clock < state.safeUntil) return;
  state.safeUntil = state.clock + SAFE_TIME;
  state.streak = 0;
  state.lives--;
  state.shake = 1;
  addPopup(reason);
  playMistake();
  navigator.vibrate?.(60);
  updateHeader();
  if (state.lives === 0) state.ending = 0.9;
}

/* ==================== 7. SCREENS ==================== */

const $ = id => document.getElementById(id);
const game = $('game');
const formatted = number => number.toLocaleString('en-IN');

function showScreen(name) {
  state.screen = name;
  game.dataset.screen = name;
}

function updateHeader() {
  $('score').textContent = formatted(state.score);
  $('meter').setAttribute('aria-label', `${state.reward} of ${rewards().length} discounts won`);
  $('lives').setAttribute('aria-label', `${state.lives} lives left`);
  [...$('lives').children].forEach((candy, i) => candy.classList.toggle('lost', i >= state.lives));
}

// The song list appears on the title and results screens.
function showSongs(listId, songs) {
  $(listId).replaceChildren(...songs.map(song => {
    const best = Number(storage.get(song.id));
    const item = document.createElement('li');
    item.innerHTML = `
      <button type="button" class="song" style="--ribbon: ${DIFFICULTIES[song.level]?.color ?? '#d9b8ff'}">
        <svg class="cover" viewBox="-30 -30 60 60" aria-hidden="true"><path d="${snowflake(SONGS.indexOf(song))}"/></svg>
        <b></b>
        <span>${song.credit}${best ? `<strong>Best ${formatted(best)}</strong>` : ''}</span>
        <i>${song.level ? `${song.level} · ₹${DIFFICULTIES[song.level].prizes[3]}` : 'Your song'}</i>
        ${RECOMMENDED.includes(song.id) ? '<small>Recommended</small>' : ''}
        <em>Play</em>
      </button>`;
    item.querySelector('b').textContent = song.title;       // may be a file name, so never as HTML
    item.firstElementChild.addEventListener('click', () => playSong(song));
    if (song.fileName) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove ${song.title} from this list`);
      remove.addEventListener('click', () => { removeOwnSong(song); item.remove(); });
      item.append(remove);
    }
    return item;
  }));
}

// Every song has its own snowflake, all drawn the same way: six equal arms.
// The number chooses the twigs on each arm, its tip and the middle, so 64 songs in a row all differ.
function snowflake(number) {
  const twigs = [[0.62], [0.42, 0.7], [0.5], [0.36, 0.56, 0.76]][number % 4];
  const tip = (number + (number >> 2)) % 4;
  const middle = [0, 6, 10, 3.5][number >> 4 & 3];      // the size of the hexagon in the middle
  let path = '';
  for (let arm = 0; arm < 6; arm++) {
    const angle = arm * Math.PI / 3;
    // "out" is the distance from the middle, "side" is left or right of the arm.
    const at = (out, side) => `${(out * Math.sin(angle) + side * Math.cos(angle)).toFixed(1)} ${(side * Math.sin(angle) - out * Math.cos(angle)).toFixed(1)}`;
    path += `M${at(middle, 0)}L${at(20, 0)}`;
    twigs.forEach((place, i) => {
      const long = twigs.length === 1 ? 6.5 : 6 - i * 1.3, out = place * 20;
      path += `M${at(out + long * 0.7, -long)}L${at(out, 0)}L${at(out + long * 0.7, long)}`;
    });
    if (tip === 1) path += `M${at(20, -2.6)}L${at(20, 2.6)}`;
    if (tip === 2) path += `M${at(20, 0)}L${at(22.4, -2.4)}L${at(24.8, 0)}L${at(22.4, 2.4)}Z`;
    if (tip === 3) path += `M${at(23.6, 0)}L${at(23.7, 0)}`;
    if (middle) path += `M${at(middle, 0)}L${(middle * Math.sin(angle + Math.PI / 3)).toFixed(1)} ${(-middle * Math.cos(angle + Math.PI / 3)).toFixed(1)}`;
  }
  return path;
}

async function addOwnSongs(files) {
  setUpAudio();
  let saved = true;
  const added = [];
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    try {
      await songStore('readwrite', store => store.put(bytes, file.name));
      added.push(listOwnSong(file.name));
    } catch {
      saved = false;
      added.push(listOwnSong(file.name, bytes));
    }
  }
  $('own-text').textContent = saved ? 'Add your own songs' : 'Added until you close this page';
  if (state.screen !== 'title') return;
  showTitle();
  $('songs').scrollTop = 0;
  if (added.length === 1) playSong(added[0]);
}

function removeOwnSong(song) {
  SONGS.splice(SONGS.indexOf(song), 1);
  songStore('readwrite', store => store.delete(song.fileName)).catch(() => {});
}

async function listSavedSongs() {
  try {
    const names = (await songStore('readonly', store => store.getAllKeys())).filter(name => !name.startsWith(SAVED));
    names.reverse().forEach(name => listOwnSong(name));
    if (names.length && state.screen === 'title') showTitle();
  } catch { /* storage is blocked, so there are no saved songs */ }
}

let loading = null;             // lets the player cancel, and stops an old load from starting a song
let stageReady = false;         // all art is painted and the picture quality is chosen

// Starts any song. Everything it needs is loaded and painted first, behind the loading
// screen, so nothing is left to do while the player taps.
async function playSong(song) {
  setUpAudio();                          // phones only allow this during a tap
  loading?.abort();
  const { signal } = loading = new AbortController();
  stopRecording();
  showScreen('tip');
  await new Promise(done => { $('tip').onclick = done; });
  if (!signal.aborted) await loadSong(song);
}

async function loadSong(song) {
  setUpAudio();
  loading?.abort();
  const { signal } = loading = new AbortController();
  const hasSound = !(song.fileName || song.url) || song.recording;
  if (hasSound && stageReady) return startRound(song);

  stopRecording();
  $('load-title').textContent = song.title;
  $('load-credit').textContent = song.credit;
  $('load-retry').hidden = true;
  $('load-retry').onclick = () => loadSong(song);
  showProgress('Getting ready', 0);
  showScreen('loading');
  await nextFrame();
  try {
    if (!hasSound) await prepareOwnSong(song, showProgress, signal);
    signal.throwIfAborted();
    resetRound(song);
    await prepareStage(hasSound ? 0 : 0.8, signal);
    await soundIsRunning();
    signal.throwIfAborted();
  } catch (error) {
    if (signal.aborted) return;
    if (song.url && error instanceof TypeError) {          // the download stopped
      showProgress('Check your internet, then try again', 0);
      $('load-retry').hidden = false;
      return;
    }
    $('own-text').textContent = 'Could not play that file. Try an MP3.';
    showTitle();
    return;
  }
  startRound(song);
}

const nextFrame = () => new Promise(requestAnimationFrame);

function showProgress(text, share) {
  $('load-text').textContent = text;
  $('load-share').textContent = Math.round(share * 100) + '%';
  $('load-bar').style.transform = `scaleX(${share})`;
}

// Paints all the art, then finds a picture quality this phone can draw smoothly.
async function prepareStage(from, signal) {
  let time = await rehearse(from, signal);
  while (!stageReady && time > SLOW_FRAME && quality > 1) {
    const before = quality;
    quality -= 0.5;
    resizeCanvases();
    const faster = await rehearse(from, signal);
    if (faster > time * 0.85) {                            // it did not help, so keep it sharp
      quality = before;
      resizeCanvases();
      await rehearse(from, signal);
      break;
    }
    time = faster;
  }
  stageReady = true;
  showProgress('Ready', 1);
}

// Holds have different heights. This lists a painting job for each one in all three rounds.
function holdPictures() {
  const { lap, speed, tiles } = state;
  const jobs = new Map();
  ROUNDS.forEach((round, i) => {
    Object.assign(state, { lap: i, speed: round.speed });
    setUpTiles();
    for (const tile of state.tiles) {
      if (tile.hold) jobs.set(tileName(tile), () => {
        const now = state.speed;
        state.speed = round.speed;
        tileSprite(tile);
        state.speed = now;
      });
    }
  });
  Object.assign(state, { lap, speed, tiles });
  return [...jobs.values()];
}

// Paints one picture per frame, then plays the stage hidden behind the loading screen, so the
// phone has already drawn everything once. Returns the usual time between frames, in ms.
async function rehearse(from, signal) {
  const jobs = [...THEMES.map((theme, i) => () => backdrop(i)),
    () => tileSprite({ hold: false }), ...holdPictures(),
    ...BIT_KINDS.map(kind => () => bitSprite(kind)),
    ...WORDS.map(word => () => wordArt(word)),
    () => drawStage(0, 0), () => drawStage(0, SCENE_BEATS)];
  for (const [i, job] of jobs.entries()) {
    job();
    showProgress('Setting the stage', from + (0.95 - from) * i / jobs.length);
    await nextFrame();
    signal.throwIfAborted();
  }
  for (const art of spriteCache.values()) stamp(pen, art, 0, 0);
  const times = [];
  let last = await nextFrame();
  for (let i = 0; i < 24; i++) {
    drawGame();
    const now = await nextFrame();
    times.push(now - last);
    last = now;
  }
  signal.throwIfAborted();
  return times.sort((a, b) => a - b)[12];
}

// A phone can take a moment to switch its sound on. Waits for that, but not for ever.
async function soundIsRunning() {
  const start = audio.currentTime;
  for (let i = 0; i < 60 && audio.currentTime <= start; i++) await nextFrame();
}

function showTitle() {
  loading?.abort();
  stopRecording();
  showSongs('songs', SONGS);
  showScreen('title');
}

function startRound(song) {
  document.activeElement?.blur();
  setUpAudio();
  stopRecording();
  resetRound(song);
  updateHeader();
  showScreen('playing');
}

// The screen between rounds says what is coming, with a countdown.
function showTransition() {
  const { title, text } = ROUNDS[state.lap];
  state.popups = [];
  state.wait = READY_SECONDS;
  $('next-won').textContent = `₹${rewards()[state.reward - 1].off} off won`;
  $('next-title').textContent = title;
  $('next-text').textContent = text;
  $('transition').classList.toggle('final', state.lap === ROUNDS.length - 1);
  showScreen('transition');
}

function updateTransition(seconds) {
  state.clock += seconds;
  state.wait -= seconds;
  $('countdown').textContent = Math.max(1, Math.ceil(state.wait));
  $('loading-bar').style.transform = `scaleX(${Math.min(1, 1 - state.wait / READY_SECONDS)})`;
  if (state.wait <= 0) startNextRound();
}

// The song begins again from its first second. Tiles start to fall a little earlier.
function startNextRound() {
  state.speed = ROUNDS[state.lap].speed;
  state.songTime = -LEAD_SECONDS * state.speed;
  state.songBeat = -LEAD_SECONDS * beatsPerMinute() / 60;
  state.nextHalfBeat = 0;
  setUpTiles();
  if (state.song.recording) startRecording(state.songTime);
  showScreen('playing');
}

function pauseRound() {
  if (!['playing', 'resuming'].includes(state.screen) || state.ending) return;
  [...state.holds.keys()].forEach(release);
  stopRecording();
  showScreen('paused');
}

// Resume counts 3, 2, 1 first. A song that has not started yet needs no countdown.
function askToResume() {
  if (state.screen !== 'paused') return;
  document.activeElement?.blur();
  setUpAudio();                          // phones only allow this during a tap
  state.resumeIn = state.started ? RESUME_SECONDS : 0;
  $('resume-count').textContent = '';
  showScreen('resuming');
  updateResume(0);
}

function updateResume(seconds) {
  state.resumeIn -= seconds;
  if (state.resumeIn <= 0) {
    if (state.song.recording && state.started) startRecording(state.songTime);
    showScreen('playing');
    return;
  }
  const count = $('resume-count'), number = String(Math.ceil(state.resumeIn));
  if (count.textContent === number) return;
  count.textContent = number;
  count.classList.remove('pop');
  void count.offsetWidth;                // restarts the animation for each number
  count.classList.add('pop');
}

function endRound() {
  stopRecording();
  const best = Number(storage.get(state.song.id));
  const laps = songsDone();
  const rank = RANKS.findLastIndex(r => laps >= r.laps);
  const next = RANKS[rank + 1];

  $('result-song').textContent = state.song.title;
  $('rank').textContent = RANKS[rank].name;
  [...$('stars').children].forEach((star, i) => star.classList.toggle('won', i < state.lap));
  $('stars').setAttribute('aria-label', `${Math.min(3, state.lap)} of 3 stars`);
  $('final-score').textContent = formatted(state.score);
  $('next-rank').textContent = next ? `${next.goal} to become ${next.name}` : 'That is the top rank';

  const newBest = state.score > best;
  if (newBest) storage.set(state.song.id, state.score);
  storage.set(state.song.id + '-stars', Math.max(Math.min(3, state.lap), Number(storage.get(state.song.id + '-stars'))));
  $('best-line').textContent = newBest ? 'New best' : `Best ${formatted(best)}`;
  $('best-line').classList.toggle('new', newBest);
  showSongs('more-songs', SONGS.filter(song => song !== state.song));
  showCoupon();

  // Ignore the buttons briefly, in case the player is still tapping.
  for (const id of ['replay', 'change', 'next']) {
    $(id).disabled = true;
    setTimeout(() => { $(id).disabled = false; }, 500);
  }
  showScreen('result');
}

// Shows the biggest discount won, or how close the first one was.
function showCoupon() {
  const won = rewards()[state.reward - 1];
  const next = rewards()[0];
  $('coupon').classList.toggle('won', Boolean(won));
  if (won) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const ending = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    $('coupon-title').textContent = `₹${won.off} off your next Snowberry`;
    $('coupon-text').textContent = `Code SNOWBERRY${won.off}-${ending}`;
  } else {
    $('coupon-title').textContent = 'No discount yet';
    $('coupon-text').textContent = `Play a little further for ₹${next.off} off`;
  }
}

function setMuted(value) {
  muted = value;
  if (volume) volume.gain.value = muted ? 0 : 0.8;
  for (const button of document.querySelectorAll('.sound')) button.setAttribute('aria-pressed', muted);
  document.querySelector('.sound-text').textContent = muted ? 'Sound off' : 'Sound on';
  storage.set('muted', muted ? 'yes' : 'no');
}

/* ==================== 8. DRAWING HELPERS ==================== */

/* ----- Drawing helpers. p is the canvas pen. ----- */
function box(p, color, x, y, width, height, radius = 0) {
  p.fillStyle = color;
  p.beginPath();
  p.roundRect(x, y, width, height, radius);
  p.fill();
}
function oval(p, color, x, y, radiusX, radiusY = radiusX, turn = 0) {
  p.fillStyle = color;
  p.beginPath();
  p.ellipse(x, y, radiusX, radiusY, turn, 0, Math.PI * 2);
  p.fill();
}
function shape(p, color, path) {
  p.fillStyle = color;
  p.fill(new Path2D(path));
}
function line(p, color, width, path) {
  p.strokeStyle = color;
  p.lineWidth = width;
  p.lineCap = p.lineJoin = 'round';
  p.stroke(new Path2D(path));
}
function write(p, text, x, y, size, color, outline) {
  p.font = `900 ${size}px ${FONT}`;
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  if (outline) {
    p.lineWidth = size / 4;
    p.lineJoin = 'round';
    p.strokeStyle = outline;
    p.strokeText(text, x, y);
  }
  p.fillStyle = color;
  p.fillText(text, x, y);
}

/* ----- Sprites: detailed art is painted once into a hidden canvas and then
   stamped every frame, which is much faster than painting it again. ----- */
let quality = 2;                // 2x is sharp enough. Slow phones get less.
const SLOW_FRAME = 21;          // ms between frames. A smooth 60 a second is 17.
const pixels = () => Math.min(devicePixelRatio || 1, quality);
const spriteCache = new Map();

function sprite(name, width, height, paint) {
  if (!spriteCache.has(name)) {
    const image = document.createElement('canvas');
    image.width = Math.ceil(width * pixels());
    image.height = Math.ceil(height * pixels());
    const p = image.getContext('2d');
    p.scale(pixels(), pixels());
    paint(p, width, height);
    spriteCache.set(name, { image, width, height });
  }
  return spriteCache.get(name);
}

function stamp(p, art, x, y, width = art.width, height = art.height) {
  p.drawImage(art.image, x, y, width, height);
}

// A soft ball of light. Light is added to what is behind it, so it really glows.
function glow(p, color, x, y, radius, strength = 1) {
  const art = sprite('glow' + color, 64, 64, q => {
    const light = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, color);
    light.addColorStop(0.35, color + '66');
    light.addColorStop(1, color + '00');
    q.fillStyle = light;
    q.fillRect(0, 0, 64, 64);
  });
  p.globalCompositeOperation = 'lighter';
  p.globalAlpha = Math.max(0, Math.min(1, strength));
  stamp(p, art, x - radius, y - radius, radius * 2, radius * 2);
  p.globalAlpha = 1;
  p.globalCompositeOperation = 'source-over';
}

/* ==================== 9. THE STAGE AND ITS CHARACTERS ==================== */

const LIGHT_COLORS = ['#ff5a8a', '#ffd76a', '#6fe3a8', '#6fc4ff', '#d59bff'];

/* ----- Backdrop: one bold colour, big slanted words and a snowy floor ----- */
function paintBackdrop(p, theme) {
  const { width, height } = view;
  const down = (colors, stops, top = 0, bottom = height) => {        // a gradient from top to bottom
    const paint = p.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => paint.addColorStop(stops[i], color));
    return paint;
  };
  let seed = 7;                                      // the same "random" forest every time
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  p.fillStyle = down(theme.sky, [0, 0.34, 0.6, 0.74]);
  p.fillRect(0, 0, width, height);
  for (let i = 0; i < 60; i++) {                     // stars, fewer near the horizon
    oval(p, `rgb(255 255 255 / ${0.25 + random() * 0.5})`, random() * width, random() ** 1.6 * height * 0.5, 0.5 + random() * 1.1);
  }
  const halo = p.createRadialGradient(width * 0.6, height * 0.36, 0, width * 0.6, height * 0.36, width * 0.8);
  halo.addColorStop(0, 'rgb(255 240 220 / .3)');     // moonlight behind the words
  halo.addColorStop(1, 'rgb(255 240 220 / 0)');
  p.fillStyle = halo;
  p.fillRect(0, 0, width, height);

  p.save();                                          // giant words in the sky
  p.translate(width * 0.47, height * 0.29);
  p.rotate(-0.2);
  p.textAlign = 'center';
  p.fillStyle = theme.word;
  p.globalAlpha = 0.8;
  p.font = `900 ${width * 0.29}px ${FONT}`;
  for (const line of [0, 1, 2]) p.fillText('HO!', width * (line - 1) * 0.05, width * (line * 0.26 - 0.05));
  p.restore();

  p.globalAlpha = 0.5;                               // far mountains with snowy tops
  for (const [x, top, half] of [[0.12, 0.53, 0.36], [0.55, 0.56, 0.32], [0.93, 0.51, 0.38]]) {
    const peak = top * height, foot = height * 0.76, side = half * width, middle = x * width;
    shape(p, theme.sky[1], `M${middle - side} ${foot}L${middle} ${peak}L${middle + side} ${foot}Z`);
    const cap = (foot - peak) * 0.3, reach = side * 0.3;
    shape(p, theme.snow[0], `M${middle - reach} ${peak + cap}L${middle} ${peak}L${middle + reach} ${peak + cap}L${middle + reach * 0.4} ${peak + cap * 0.75}L${middle} ${peak + cap * 1.15}L${middle - reach * 0.45} ${peak + cap * 0.7}Z`);
  }
  p.globalAlpha = 1;

  const forest = (ground, size, alpha, step) => {    // a row of pines, lighter when far away
    p.globalAlpha = alpha;
    for (let x = -step; x < width + step; x += step * (0.7 + random() * 0.6)) {
      const tall = size * (0.7 + random() * 0.6), half = tall * 0.24, y = ground + random() * 6;
      let tree = '';
      for (const [top, wide] of [[1, 0.55], [0.74, 0.8], [0.46, 1]]) tree += `M${x} ${y - tall * top}L${x + half * wide} ${y - tall * (top - 0.46)}H${x - half * wide}Z`;
      shape(p, theme.word, tree);
    }
    p.globalAlpha = 1;
  };
  forest(height * 0.745, height * 0.075, 0.4, 15);
  shape(p, down([theme.snow[0], theme.snow[1]], [0, 1], height * 0.72, height * 0.84),
    `M0 ${height * 0.75}Q${width * 0.3} ${height * 0.715} ${width * 0.58} ${height * 0.745}T${width} ${height * 0.73}V${height}H0Z`);

  // A small cottage with warm windows
  const house = width * 0.13, houseX = width * 0.44, houseY = height * 0.752;
  box(p, theme.word, houseX, houseY - house * 0.5, house, house * 0.5);
  shape(p, theme.snow[0], `M${houseX - house * 0.14} ${houseY - house * 0.46}L${houseX + house / 2} ${houseY - house * 0.95}L${houseX + house * 1.14} ${houseY - house * 0.46}Z`);
  for (const x of [0.16, 0.6]) box(p, '#ffd77a', houseX + house * x, houseY - house * 0.36, house * 0.24, house * 0.2, 1);
  glow(p, '#ffc64d', houseX + house / 2, houseY - house * 0.26, house * 0.9, 0.5);

  forest(height * 0.79, height * 0.11, 0.75, 34);
  shape(p, down(theme.snow, [0, 0.45, 1], height * 0.77), `M0 ${height * 0.785}Q${width * 0.24} ${height * 0.76} ${width * 0.5} ${height * 0.79}T${width} ${height * 0.78}V${height}H0Z`);
  shape(p, 'rgb(255 255 255 / .16)', `M0 ${height * 0.9}Q${width * 0.35} ${height * 0.86} ${width * 0.7} ${height * 0.9}T${width} ${height * 0.89}V${height}H0Z`);

  const edge = p.createRadialGradient(width / 2, height * 0.5, height * 0.3, width / 2, height * 0.5, height * 0.72);
  edge.addColorStop(0, 'rgb(20 0 30 / 0)');          // darker corners
  edge.addColorStop(1, 'rgb(20 0 30 / .38)');
  p.fillStyle = edge;
  p.fillRect(0, 0, width, height);
}

function paintPine(p) {
  box(p, '#4b2f22', 72, 184, 16, 24);
  for (let i = 0; i < 4; i++) {
    const bottom = 192 - i * 42, half = 72 - i * 14, top = bottom - 74;
    ink(p, i % 2 ? '#1f8a63' : '#1a7a58', `M${80 - half} ${bottom}L80 ${top}L${80 + half} ${bottom}Q80 ${bottom + 14} ${80 - half} ${bottom}Z`);
    shape(p, '#ffffff', `M${80 - half * 0.4} ${top + 34}L80 ${top + 3}L${80 + half * 0.4} ${top + 34}Q${80 + half * 0.2} ${top + 26} 80 ${top + 36}Q${80 - half * 0.2} ${top + 26} ${80 - half * 0.4} ${top + 34}Z`);
  }
}

function drawTwinklingTree(x, base, size, time) {
  stamp(pen, sprite('pine', 160, 210, paintPine), x - size * 0.38, base - size, size * 0.76, size);
  for (let i = 0; i < 18; i++) {
    const down = (i + 1) / 19;
    const across = Math.sin(i * 2.4) * size * 0.3 * down;
    const bright = 0.3 + 0.7 * Math.max(0, Math.sin(time * 3 + i * 1.9));
    const y = base - size * (0.95 - down * 0.8);
    oval(pen, LIGHT_COLORS[i % 5], x + across, y, size * 0.016);
    glow(pen, LIGHT_COLORS[i % 5], x + across, y, size * 0.07, bright);
  }
  glow(pen, '#ffc64d', x, base - size, size * (0.24 + 0.04 * Math.sin(time * 2.5)), 0.9);
  pen.save();
  pen.translate(x, base - size);
  paintStar(pen, size * 0.09, '#ffe27a');
  pen.restore();
}

// Bulbs on a wire across the wall. They light up one after another.
function drawStringLights(time, top) {
  const { width } = view;
  const hang = at => top + Math.abs(Math.sin(at * Math.PI * 2)) * 26;
  pen.strokeStyle = 'rgb(60 10 40 / .6)';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 48; i++) pen.lineTo(i / 48 * width, hang(i / 48));
  pen.stroke();
  for (let i = 0; i < 14; i++) {
    const at = (i + 0.5) / 14;
    const color = LIGHT_COLORS[i % 5];
    glow(pen, color, at * width, hang(at) + 6, 20, 0.25 + 0.75 * Math.max(0, Math.sin(time * 4 - i * 1.1)));
    oval(pen, color, at * width, hang(at) + 6, 3.8, 5.4);
  }
}

/* ----- Characters: cartoon shapes with a dark outline ----- */
const OUTLINE = '#3b1524';
function ink(p, color, path, width = 2.6) {
  const outline = new Path2D(path);
  p.fillStyle = color;
  p.fill(outline);
  p.strokeStyle = OUTLINE;
  p.lineWidth = width;
  p.lineJoin = 'round';
  p.stroke(outline);
}
const round = (x, y, radiusX, radiusY = radiusX) =>
  `M${x - radiusX} ${y}A${radiusX} ${radiusY} 0 1 0 ${x + radiusX} ${y}A${radiusX} ${radiusY} 0 1 0 ${x - radiusX} ${y}Z`;
function limb(p, color, width, path) {              // an arm: a thick line with an outline
  line(p, OUTLINE, width + 5, path);
  line(p, color, width, path);
}

// Both characters are about 215 units tall and stand on (x, y).
function character(x, y, size, facing, sitting, draw) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 215 * facing, size / 215);
  oval(pen, 'rgb(60 0 30 / .2)', 0, 0, sitting ? 62 : 44, 9);
  if (sitting) pen.translate(0, 34);
  draw();
  pen.restore();
}

// Pip the elf sings, sways and blinks.
function drawElf(x, y, size, time, facing = 1, sitting = false) {
  const p = pen;
  const sway = calmMotion ? 0 : Math.sin(time * 4);
  const hop = calmMotion ? 0 : Math.abs(Math.sin(time * 4)) * 4;
  const hair = '#e8793a', skin = '#ffdcc2', green = '#1f9d63', red = '#e02746';

  character(x, y, size, facing, sitting, () => {
    if (!sitting) {
      for (const side of [-1, 1]) {
        ink(p, '#ffffff', `M${side * 5} -50H${side * 20}V-10H${side * 5}Z`);
        for (const stripe of [-42, -31, -20]) line(p, red, 4.5, `M${side * 7.5} ${stripe}H${side * 17.5}`);
        ink(p, green, `M${side * 3} -12H${side * 21}Q${side * 34} -10 ${side * 34} 0H${side * 3}Z`);
      }
    }
    p.translate(0, -hop);
    p.rotate(sway * 0.025);
    ink(p, hair, round(0, -132, 57, 50));
    for (const side of [-1, 1]) {                    // braids
      ink(p, hair, round(side * 54, -102, 14, 16));
      ink(p, hair, round(side * 57 + sway * 2, -78, 12, 14));
      ink(p, red, round(side * 57 + sway * 2, -91, 8, 4));
    }
    limb(p, red, 13, `M15 -78L${sitting ? 48 : 37} ${-68 - sway * 9}`);
    ink(p, skin, round(sitting ? 55 : 43, -70 - sway * 10, 7));
    ink(p, red, 'M-18 -90H18L32 -46Q0 -36 -32 -46Z');
    ink(p, '#ffffff', 'M-32 -51Q0 -41 32 -51L35 -41Q0 -29 -35 -41Z');
    line(p, '#2a1820', 6, 'M-22 -67Q0 -62 22 -67');
    box(p, '#ffd35f', -6, -71, 12, 11, 2);

    for (const side of [-1, 1]) ink(p, skin, `M${side * 42} -134L${side * 74} ${-146 - sway * 2}L${side * 44} -114Z`);
    ink(p, skin, round(0, -130, 47, 42));
    drawEyes(p, time);
    oval(p, 'rgb(255 110 120 / .45)', -31, -109, 8, 5);
    oval(p, 'rgb(255 110 120 / .45)', 31, -109, 8, 5);
    const open = 7 + Math.abs(sway) * 5;             // singing
    ink(p, '#8f1f33', `M-8 -107Q0 -104 8 -107Q6 ${-107 + open} 0 ${-107 + open}Q-6 ${-107 + open} -8 -107Z`, 2);
    ink(p, hair, 'M-48 -126Q-52 -176 0 -176Q52 -176 48 -126Q42 -146 26 -152Q10 -140 -4 -154Q-24 -140 -38 -146Q-46 -140 -48 -126Z');
    ink(p, green, `M-47 -150Q-32 -198 10 -210Q42 -210 ${60 + sway * 4} -184Q42 -192 33 -184Q46 -168 47 -150Q0 -172 -47 -150Z`);
    limb(p, '#ffffff', 11, 'M-45 -149Q0 -170 45 -149');
    ink(p, '#ffffff', round(61 + sway * 4, -180 + sway * 3, 9));

    limb(p, red, 13, 'M-16 -78L-34 -70L-25 -84');    // microphone arm
    line(p, '#4a4458', 7, 'M-26 -80L-17 -95');
    ink(p, '#b9b4c9', round(-15, -99, 8));
    ink(p, skin, round(-26, -83, 7));
    if (sitting) drawCrossedLegs(p, '#ffffff', green, red);
  });
}

function drawEyes(p, time) {
  const blink = !calmMotion && time % 3.7 < 0.13;
  for (const side of [-1, 1]) {
    const x = side * 19;
    if (blink) { line(p, OUTLINE, 3, `M${x - 9} -121Q${x} -115 ${x + 9} -121`); continue; }
    oval(p, '#3a1c14', x, -122, 9.5, 12.5);
    oval(p, '#a8612f', x, -117, 6.5, 6.5);
    oval(p, '#ffffff', x - 3, -127, 3.6, 4.4);
    oval(p, '#ffffff', x + 4, -116, 1.8);
    line(p, OUTLINE, 3, `M${x - 11 * side} -132Q${x + 2 * side} -138 ${x + 13 * side} -128`);
  }
}

function drawCrossedLegs(p, trousers, shoes, stripe) {
  for (const side of [-1, 1]) {
    ink(p, trousers, `M${side * 8} -46Q${side * 60} -46 ${side * 54} -30Q${side * 40} -22 ${side * -10} -34Z`);
    if (stripe) line(p, stripe, 5, `M${side * 30} -42L${side * 26} -31M${side * 43} -40L${side * 39} -28`);
    ink(p, shoes, round(side * -20, -34, 16, 9));
  }
}

// Rudy the cool reindeer nods along in dark glasses. His antlers carry lights.
function drawRudy(x, y, size, time, facing = 1, sitting = false) {
  const p = pen;
  const nod = calmMotion ? 0 : Math.sin(time * 4 + 0.6);
  const coat = '#33283f', fur = '#a9693c', cream = '#ecc9a0';

  character(x, y, size, facing, sitting, () => {
    if (!sitting) {
      for (const side of [-1, 1]) {
        ink(p, '#4a5a94', `M${side * 3} -50H${side * 21}V-10H${side * 4}Z`);
        ink(p, '#ffffff', `M${side * 2} -12H${side * 22}Q${side * 34} -9 ${side * 34} 0H${side * 2}Z`);
        line(p, '#e02746', 3, `M${side * 5} -4H${side * 31}`);
      }
    }
    p.translate(0, nod * 1.5);
    ink(p, coat, 'M-25 -90H25L32 -42H-32Z');
    ink(p, '#ffffff', 'M-9 -90H9L11 -42H-11Z');
    if (sitting) {
      limb(p, coat, 14, `M20 -78L50 ${-70 + nod * 6}`);
      ink(p, fur, round(57, -70 + nod * 6, 7));
      limb(p, coat, 14, 'M-20 -78L-34 -58L-16 -50');
    } else {                                         // arms folded
      limb(p, coat, 14, 'M-23 -78L-30 -60L10 -58');
      limb(p, coat, 14, 'M23 -78L30 -60L-6 -66');
    }
    p.translate(0, nod * 2.5);
    p.rotate(nod * 0.05);
    for (const side of [-1, 1]) {
      limb(p, '#6f4327', 6, `M${side * 20} -164L${side * 34} -204M${side * 28} -186L${side * 48} -196M${side * 25} -178L${side * 12} -194`);
      for (const [i, [bx, by]] of [[34, -206], [49, -197], [11, -196]].entries()) {
        const color = LIGHT_COLORS[(i + side + 5) % 5];
        oval(p, color, side * bx, by, 5);
        glow(p, color, side * bx, by, 17, 0.4 + 0.6 * Math.max(0, Math.sin(time * 5 + i * 2 + side)));
      }
      ink(p, fur, `M${side * 40} -146Q${side * 78} -160 ${side * 74} -138Q${side * 62} -122 ${side * 42} -130Z`);
    }
    ink(p, fur, round(0, -128, 47, 43));
    ink(p, '#7b4a2a', 'M-22 -166Q-12 -184 2 -172Q14 -186 22 -166Q10 -156 0 -160Q-12 -156 -22 -166Z');
    ink(p, cream, round(0, -103, 27, 18));
    ink(p, '#15131c', 'M-42 -142H42L38 -122Q26 -110 9 -120Q0 -128 -9 -120Q-26 -110 -38 -122Z');
    line(p, 'rgb(255 255 255 / .55)', 3.5, 'M-32 -136L-24 -122M-24 -136L-19 -127M16 -136L24 -122');
    ink(p, '#ff2f4d', round(0, -113, 10, 8));
    oval(p, '#ffffff', -3, -116, 3, 2);
    line(p, OUTLINE, 3, 'M-10 -96Q2 -89 12 -98');
    if (sitting) { p.rotate(-nod * 0.05); drawCrossedLegs(p, '#4a5a94', '#ffffff'); }
  });
}

/* ----- The whole stage. The scene changes every few bars, as in a music video. ----- */
function drawStage(time, songBeat) {
  const { width, height } = view;
  const scene = Math.floor(Math.max(0, songBeat) / SCENE_BEATS);
  const fade = songBeat - scene * SCENE_BEATS;       // beats since this scene began
  if (scene > 0 && fade < 1) {
    stamp(pen, backdrop((scene - 1) % THEMES.length), 0, 0);
    pen.globalAlpha = fade;
  }
  stamp(pen, backdrop(scene % THEMES.length), 0, 0);
  pen.globalAlpha = 1;

  const size = Math.min(height * 0.36, width * 0.78);
  const base = height * 0.89;
  drawStringLights(time, view.top + 84);
  if (scene % 2 === 0) {
    drawTwinklingTree(width * 0.54, base - size * 0.14, size * 0.86, time);
    drawElf(width * 0.29, base, size, time);
    drawRudy(width * 0.79, base - size * 0.06, size * 0.93, time, -1);
  } else {
    drawSnowman(pen, width * 0.5, base - size * 0.18, size * 0.0062, time, '#e02746');
    drawRudy(width * 0.25, base, size * 0.95, time, 1, true);
    drawElf(width * 0.75, base, size, time, -1, true);
  }
}

// A living snowman, about 100 units tall, standing on (x, y).
// He bounces, tilts his head, waves both arms and blinks.
function drawSnowman(p, x, y, size, time, scarf) {
  const dance = calmMotion ? 0 : Math.sin(time * 3.2);
  const squash = 1 + dance * 0.025;
  const ball = sprite('snowball', 120, 120, q => {
    const round = q.createRadialGradient(44, 38, 6, 60, 60, 60);
    round.addColorStop(0, '#ffffff');
    round.addColorStop(0.65, '#dfeaf8');
    round.addColorStop(1, '#93abd0');
    oval(q, round, 60, 60, 59);
  });
  p.save();
  p.translate(x, y);
  p.scale(size / squash, size * squash);
  stamp(p, ball, -29, -54, 58, 56);

  for (const side of [-1, 1]) {                      // twig arms
    const lift = -12 - (dance * side + 1) * 9;
    line(p, '#54382a', 3, `M${side * 19} -52L${side * 40} ${-52 + lift}M${side * 35} ${-50 + lift * 0.75}L${side * 44} ${-46 + lift * 0.8}M${side * 37} ${-51 + lift * 0.85}L${side * 36} ${-60 + lift}`);
  }
  stamp(p, ball, -21, -76, 42, 41);
  for (const buttonY of [-60, -50, -30]) oval(p, '#27303f', 1, buttonY, 2.2);

  p.translate(0, -74);
  p.rotate(dance * 0.12);
  stamp(p, ball, -16, -25, 32, 31);                  // head
  const blink = !calmMotion && time % 4 < 0.14 ? 0.15 : 1;
  oval(p, '#1c2330', -6, -13, 2, 2.4 * blink);
  oval(p, '#1c2330', 6, -13, 2, 2.4 * blink);
  shape(p, '#ff8a2a', 'M-1 -10L13 -6L0 -5Z');
  line(p, '#1c2330', 1.5, 'M-6 -3Q0 2 6 -3');
  box(p, scarf, -14, 2, 28, 6, 3);
  line(p, scarf, 6, `M8 6Q${12 + dance * 3} 14 ${10 + dance * 5} 24`);
  box(p, '#1f3b4a', -17, -26, 34, 5, 2);             // hat
  box(p, '#1f3b4a', -11, -44, 22, 20, 3);
  box(p, scarf, -11, -31, 22, 5);
  p.restore();
}

/* ----- Small pieces for confetti, each in a 28 x 28 square ----- */
function paintStar(p, radius, color) {
  p.fillStyle = color;
  p.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.45 : radius;
    const angle = i * Math.PI / 5 - Math.PI / 2;
    p.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  p.fill();
}

// Each of these is painted around the middle of a 28 x 28 square.
const BIT_ART = {
  flake(p) {
    for (let i = 0; i < 6; i++) {
      line(p, '#ffffff', 2.4, 'M0 0V-11M0 -7L-3.5 -10.5M0 -7L3.5 -10.5');
      p.rotate(Math.PI / 3);
    }
  },
  star(p) { paintStar(p, 11, '#ffffff'); },
};
const BIT_KINDS = ['flake', 'star'];
const bitSprite = kind => sprite('bit-' + kind, 28, 28, p => { p.translate(14, 14); BIT_ART[kind](p); });

/* ----- Santa, his sleigh and a reindeer. These move, so they are drawn live. ----- */
function drawSleigh(p, time) {
  const wave = Math.sin(time * 6) * 7;
  shape(p, '#7a4a2c', 'M-52 14Q-58 -20 -32 -24Q-10 -20 -16 14Z');             // sack
  box(p, '#1fa56f', -44, -30, 15, 13, 2);
  box(p, '#ffd27a', -38, -30, 3, 13);
  oval(p, '#e5284a', 6, -4, 18, 21);                                          // Santa
  line(p, '#e5284a', 9, `M-4 -10L-18 ${-28 + wave}`);                         // waving arm
  oval(p, '#ffffff', -20, -33 + wave, 5);
  oval(p, '#f7c6a3', 10, -25, 11);
  shape(p, '#ffffff', 'M-2 -24Q1 -3 13 -4Q25 -8 22 -23Q11 -16 -2 -24Z');
  oval(p, '#f09a86', 20, -24, 3);
  shape(p, '#e5284a', 'M-3 -30Q0 -48 14 -45Q22 -41 22 -31Z');
  line(p, '#e5284a', 5, `M2 -42Q-7 -45 -10 ${-36 + wave * 0.4}`);
  oval(p, '#ffffff', -10, -34 + wave * 0.4, 5);
  line(p, '#ffffff', 6, 'M-2 -30L22 -31');
  oval(p, '#1b1b1b', 16, -25, 1.6);
  shape(p, '#b3122f', 'M-56 -2Q-42 8 -8 7Q24 7 38 -8Q48 -6 44 8Q38 30 16 30L-30 30Q-52 28 -56 -2Z');
  line(p, '#ffd27a', 3.5, 'M-48 12Q-20 18 38 10');
  line(p, '#ffd27a', 4, 'M-50 41L36 41Q52 40 52 26M-28 30L-32 41M18 30L22 41');
}

function drawReindeer(p, time) {
  const swing = Math.sin(time * 11) * 9;
  const legs = [[-14, swing], [-9, -swing], [11, -swing], [15, swing]];
  for (const [x, move] of legs) line(p, '#6b4027', 5, `M${x} 6L${x + move * 0.6} 16L${x + move} 26`);
  oval(p, '#a06a42', 0, 0, 23, 12);
  oval(p, '#ffffff', -23, -5, 4);
  line(p, '#a06a42', 11, 'M16 -6L25 -23');
  oval(p, '#a06a42', 32, -27, 12, 8, 0.25);
  line(p, '#6b4027', 3, 'M26 -33L20 -50M23 -42L14 -46M30 -34L34 -51M32 -43L40 -48');
  oval(p, '#ff2f4d', 43, -24, 5);
  oval(p, '#1b1b1b', 32, -29, 1.8);
  line(p, '#e5284a', 5, 'M14 -14L26 -8');
}

/* ==================== 10. DRAWING THE GAME ==================== */

const FONT = getComputedStyle(document.documentElement).getPropertyValue('--font');
const hasKeyboard = matchMedia('(hover: hover) and (pointer: fine)').matches;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pen = $('board').getContext('2d', { alpha: false });
const meterPen = $('meter').getContext('2d');
// Sizes in pixels. "top" is the bottom edge of the header.
const view = { width: 0, height: 0, top: 0, lane: 0 };
let snow = [];

function resizeCanvases() {
  const same = [pen, meterPen].every(p => p.canvas.width === Math.round(p.canvas.clientWidth * pixels())
    && p.canvas.height === Math.round(p.canvas.clientHeight * pixels()));
  if (same) return;                     // phones also send this event when nothing changed
  stageReady = false;
  for (const p of [pen, meterPen]) {
    p.canvas.width = Math.round(p.canvas.clientWidth * pixels());
    p.canvas.height = Math.round(p.canvas.clientHeight * pixels());
    p.setTransform(pixels(), 0, 0, pixels(), 0, 0);
  }
  view.width = pen.canvas.clientWidth;
  view.height = pen.canvas.clientHeight;
  view.top = $('score').getBoundingClientRect().bottom;
  view.lane = view.width / LANES;
  spriteCache.clear();
  snow = Array.from({ length: calmMotion ? 0 : 16 }, () => ({
    x: Math.random(), y: Math.random(), phase: Math.random() * 9, size: 1.2 + Math.random() * 2.6, speed: 0.05 + Math.random() * 0.08,
  }));
  if (state.song) drawGame();           // resizing wipes a canvas, so repaint it
}

const backdrop = number => sprite('backdrop' + number, view.width, view.height, p => paintBackdrop(p, THEMES[number]));
const tileName = tile => tile.hold ? 'hold' + Math.round(tileHeight(tile)) : 'tile';
const tileSprite = tile => sprite(tileName(tile), view.lane + 8, tileHeight(tile) + 12,
  (p, width, height) => paintTile(p, width - 8, height - 12, tile.hold));

// Every message that can appear in a game, so each can be painted before it starts.
const WORDS = ['PERFECT', 'GREAT', 'DOUBLE', 'ON FIRE!', '+1 LIFE', 'Missed one', 'WRONG LANE',
  ...Object.values(DIFFICULTIES).flatMap(difficulty => difficulty.rewards.map(rewardText))];

function drawTitle(time) {
  const { width } = view;
  stamp(pen, backdrop(1), 0, 0);
  const floor = $('songs').getBoundingClientRect().top + 4;
  const size = Math.min(floor - 150, width * 0.62);
  drawStringLights(time, 142);
  if (size > 40) {
    drawTwinklingTree(width * 0.5, floor, size * 0.95, time);
    drawElf(width * 0.27, floor, size, time);
    drawRudy(width * 0.75, floor, size * 0.95, time, -1);
  }
  drawSnow(time);
}

function drawGame() {
  const time = state.clock;
  const shake = calmMotion ? 0 : Math.sin(time * 70) * state.shake * 7;
  pen.save();
  pen.translate(shake, 0);
  drawStage(time, state.songBeat);
  box(pen, `rgb(30 6 40 / ${DIM})`, -10, 0, view.width + 20, view.height);   // keeps the tiles easy to see
  drawLanes();
  drawLine();
  const far = state.songBeat + 2 * view.height / beatHeight() + 1;
  const near = state.tiles.filter(tile => tile.beat < far);
  for (const tile of near) drawTile(tile);
  drawBits();
  drawGains();
  pen.restore();
  drawSnow(time);
  if (state.started) drawMessages();
  else drawSongCard();
  drawMeter();
}

function drawSnow(time) {
  pen.fillStyle = 'rgb(255 255 255 / .85)';
  for (const flake of snow) {
    const x = ((flake.x + Math.sin(time * 0.6 + flake.phase) * 0.02 + 1) % 1) * view.width;
    const y = ((flake.y + time * flake.speed) % 1) * view.height;
    pen.beginPath();
    pen.arc(x, y, flake.size, 0, Math.PI * 2);
    pen.fill();
  }
}

const laneCenter = lane => (lane + 0.5) * view.lane;

function drawLanes() {
  for (let lane = 0; lane < LANES; lane++) {         // a pressed lane lights up
    if (state.pads[lane] <= 0) continue;
    pen.globalAlpha = state.pads[lane] * 0.07;
    box(pen, '#ffffff', lane * view.lane, 0, view.lane, view.height);
  }
  for (const flash of state.flashes) {               // red lane after a mistake
    pen.globalAlpha = 0.4 * (1 - flash.age / 0.4);
    box(pen, '#e8001f', flash.lane * view.lane, 0, view.lane, view.height);
  }
  pen.globalAlpha = 0.2;
  for (let lane = 1; lane < LANES; lane++) box(pen, '#ffffff', lane * view.lane - 0.5, 0, 1, view.height);
  pen.globalAlpha = 1;
}

// A streak of light marks the perfect moment and pulses with the beat.
function drawLine() {
  const pulse = state.started ? 1 - state.songBeat % 1 : 0.5;
  const y = lineNow();
  const light = sprite('light', 8, 70, (p, width, height) => {
    const fade = p.createLinearGradient(0, 0, 0, height);
    fade.addColorStop(0, '#ffd0ec00');
    fade.addColorStop(0.5, '#ffd8f0cc');
    fade.addColorStop(1, '#ffd0ec00');
    p.fillStyle = fade;
    p.fillRect(0, 0, width, height);
  });
  const tall = 22 + pulse * 14;
  pen.globalCompositeOperation = 'lighter';
  pen.globalAlpha = 0.35 + pulse * 0.35;
  stamp(pen, light, 0, y - tall / 2, view.width, tall);
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = 'source-over';
  box(pen, 'rgb(255 255 255 / .9)', 0, y - 1, view.width, 2);
  if (hasKeyboard) {
    LANE_KEYS.forEach((key, lane) => write(pen, key.at(-1), laneCenter(lane), view.height - 22, 17, '#ffffff', OUTLINE));
  }
}

/* ----- Tiles: plain dark piano keys with a dusting of snow on top ----- */
function paintTile(p, width, height, hold) {
  p.translate(4, 8);
  const dark = p.createLinearGradient(0, 0, 0, height);
  dark.addColorStop(0, '#6a1a34');
  dark.addColorStop(0.28, '#2c0716');
  dark.addColorStop(0.6, '#150209');
  dark.addColorStop(1, '#0d0106');
  box(p, dark, 0, 0, width, height, 5);
  p.strokeStyle = '#a8405c';
  p.lineWidth = 1.6;
  p.beginPath();
  p.roundRect(1.5, 1.5, width - 3, height - 3, 4);
  p.stroke();

  if (hold) {                                        // the path to slide along
    line(p, '#ffffff', 2.5, `M${width / 2} 34V${height - 36}`);
    oval(p, '#ffffff', width / 2, 34, 4.5);
    oval(p, '#ff6b8d', width / 2, height - 34, 9);
    oval(p, '#ffffff', width / 2, height - 34, 6);
  }
  // Snow, with a wavy lower edge
  let snowPath = `M-1 3Q0 -5 7 -5H${width - 7}Q${width} -5 ${width + 1} 3`;
  for (let i = 0; i < 6; i++) {
    const from = width + 1 - i * (width + 2) / 6, to = from - (width + 2) / 6;
    snowPath += `Q${(from + to) / 2} ${[13, 21, 11, 18, 24, 12][i]} ${to} 3`;
  }
  shape(p, '#ffffff', snowPath + 'Z');
}

function drawTile(tile) {
  const bottom = tileBottom(tile);
  const height = tileHeight(tile);
  const top = bottom - height;
  if (bottom < -10 || top > view.height + 10) return;
  const x = tile.lane * view.lane;
  const middle = x + view.lane / 2;

  if (tile.result === 'skipped') return;
  if (tile.result === 'missed') {
    box(pen, 'rgb(232 0 31 / .75)', x, top, view.lane, height, 5);
  } else if (tile.holding) {
    drawHeldTile(tile, x, top, bottom);
  } else if (tile.result === 'hit') {
    // A played tile turns to faint glass and falls on.
    const flash = Math.max(0, 1 - tile.age / 0.15);
    box(pen, `rgb(60 10 40 / .22)`, x + 1, top, view.lane - 2, height, 5);
    if (flash) box(pen, `rgb(255 225 238 / ${0.4 * flash})`, x + 1, top, view.lane - 2, height, 5);
  } else {
    stamp(pen, tileSprite(tile), x - 4, top - 8);
    if (isReady(tile)) {                             // a bright edge means "tap me now"
      pen.strokeStyle = '#ffb3cf';
      pen.lineWidth = 2.5;
      pen.beginPath();
      pen.roundRect(x + 1.5, top + 1.5, view.lane - 3, height - 3, 5);
      pen.stroke();
    }
    if (tile.first) write(pen, 'START', middle, top + height / 2, Math.min(23, view.lane / 4), '#ffffff');
  }
}

// Colour rises behind your finger, with rings of light around it.
function drawHeldTile(tile, x, top, bottom) {
  const middle = x + view.lane / 2, radius = view.lane / 2;
  stamp(pen, tileSprite(tile), x - 4, top - 8);
  const finger = Math.max(top + radius, Math.min(bottom - radius, lineNow()));
  const color = pen.createLinearGradient(0, finger - radius, 0, bottom);
  color.addColorStop(0, '#ffa6dc');
  color.addColorStop(0.35, '#ff6f92');
  color.addColorStop(1, '#ff5348');
  box(pen, color, x, finger - radius, view.lane, bottom - finger + radius, [radius, radius, 4, 4]);
  const pulse = calmMotion ? 0 : Math.sin(state.clock * 6) * 1.5;
  for (const [size, alpha] of [[0.55, 0.3], [0.24, 1]]) {
    oval(pen, `rgb(255 255 255 / ${alpha})`, middle, finger, radius * size + pulse);
  }
}

function drawBits() {
  for (const bit of state.bits) {
    pen.save();
    pen.globalAlpha = Math.min(1, (1 - bit.age) * 2);
    pen.translate(bit.x, bit.y);
    pen.rotate(bit.turn);
    pen.scale(bit.size, bit.size);
    stamp(pen, bitSprite(bit.kind), -14, -14);
    pen.restore();
  }
  pen.globalAlpha = 1;
}

// "+2" floats above a finished hold or pair.
function drawGains() {
  for (const gain of state.gains) {
    pen.globalAlpha = Math.min(1, (0.7 - gain.age) * 4);
    write(pen, gain.text, gain.x, gain.y - gain.age * 40, 30, '#ffffff', 'rgb(90 10 50 / .5)');
  }
  pen.globalAlpha = 1;
}

/* ----- Shiny words: PERFECT, GREAT, prizes ----- */
function wordArt(text) {
  return sprite('word' + text, 340, 96, (p, width, height) => {
    const cool = text === 'GREAT';
    p.font = `900 38px ${FONT}`;
    const size = Math.min(38, 38 * 285 / p.measureText(text).width);
    const half = Math.min(150, p.measureText(text).width * size / 76 + 22);
    p.translate(width / 2, height / 2);

    p.shadowColor = cool ? '#00e5ff' : '#ffffff';
    p.shadowBlur = 5 * pixels();
    write(p, text, 0, 0, size, '#ffffff', '#ffffff');
    p.shadowBlur = 0;
    const color = p.createLinearGradient(-half, 0, half, 0);
    color.addColorStop(0, cool ? '#00b8e6' : '#b56cff');
    color.addColorStop(0.5, cool ? '#19d9ee' : '#e889d8');
    color.addColorStop(1, cool ? '#00b8e6' : '#ff9a5c');
    write(p, text, 0, 0, size, color);
  });
}

function drawMessages() {
  const middle = view.width / 2;
  const y = view.top + 28;
  for (const popup of state.popups) {
    const art = wordArt(popup.text);
    const pop = (popup.life > 1 ? 0.9 : 0.68) + Math.max(0, 0.1 - popup.age) * 0.8;   // prizes are larger
    pen.globalAlpha = Math.min(1, (popup.life - popup.age) * 5);
    stamp(pen, art, middle - art.width / 2 * pop, y - art.height / 2 * pop, art.width * pop, art.height * pop);
    if (popup.note) write(pen, popup.note, middle, y + 27, 15, '#ffffff', 'rgb(90 10 50 / .45)');
  }
  pen.globalAlpha = 1;
}

// A new message replaces the old one, but never hides a prize message early.
// "note" is the small text below it, such as x12.
function addPopup(text, life = 0.8, note = '') {
  const current = state.popups[0];
  if (current && current.life > 1 && life <= 1 && current.age < current.life - 0.3) return;
  state.popups = [{ text, life, note, age: 0 }];
}

// Before the song starts: its name, best score and stars.
function drawSongCard() {
  const middle = view.width / 2;
  const y = view.top + 12;
  const band = pen.createLinearGradient(0, 0, view.width, 0);
  band.addColorStop(0, 'rgb(120 60 230 / .85)');
  band.addColorStop(1, 'rgb(220 60 190 / .75)');
  box(pen, band, 0, y, view.width, 112);
  const { title, credit, id } = state.song;
  write(pen, title, middle, y + 26, Math.min(24, view.width / title.length * 1.5), '#ffffff');
  write(pen, credit, middle, y + 52, 14, '#ffffff');
  const best = Number(storage.get(id));
  write(pen, best ? `Best ${formatted(best)}` : 'New song', middle - 54, y + 84, 17, '#ffe45c');
  const stars = Number(storage.get(id + '-stars'));
  for (let i = 0; i < 3; i++) {
    pen.save();
    pen.translate(middle + 24 + i * 32, y + 83);
    paintStar(pen, 13, i < stars ? '#ffd73b' : 'rgb(40 10 70 / .5)');
    pen.restore();
  }
  write(pen, 'Tap each tile on the light', middle, y + 134, 16, '#ffffff', 'rgb(90 10 50 / .7)');
}

/* ----- The one progress bar: Santa rides from left to right past the discounts ----- */

// Discounts are evenly spaced on the bar, however long they take.
function meterPosition(done) {
  const index = rewards().findIndex(reward => done < reward.at);
  if (index < 0) return 1;
  const from = index ? rewards()[index - 1].at : 0;
  return (index + (done - from) / (rewards()[index].at - from)) / rewards().length;
}

function drawMeter() {
  const width = meterPen.canvas.clientWidth, height = meterPen.canvas.clientHeight;
  const track = 42;
  const from = 6, length = width - 24 - from;                           // the crown is at the end
  const tip = from + meterPosition(state.santaAt) * length;             // how far the gold has come
  const nose = Math.max(70, tip);                                       // the reindeer leads the gold
  const sleigh = nose - 42;
  meterPen.clearRect(0, 0, width, height);

  box(meterPen, 'rgb(255 255 255 / .6)', 6, track - 1.5, width - 12, 3, 1.5);
  const trail = meterPen.createLinearGradient(from, 0, tip + 1, 0);         // golden trail
  trail.addColorStop(0, '#fff3b0');
  trail.addColorStop(1, '#ffb52e');
  if (tip > from + 1) box(meterPen, trail, from, track - 3, tip - from, 6, 3);
  glow(meterPen, '#ffd35f', tip, track, 18, 0.9);

  rewards().forEach(({ off, grand }, i) => {
    const x = from + (i + 1) / rewards().length * length;
    const won = i < state.reward;
    if (won) glow(meterPen, '#ffc64d', x, track, 26, 0.9);
    meterPen.save();
    meterPen.translate(x, track);
    if (grand) {
      const beat = 1 + Math.sin(state.clock * 5) * 0.07;
      meterPen.scale(beat, beat);
      ink(meterPen, won ? '#ffd73b' : '#ffffff', 'M-14 9L-17 -9L-8 -1L0 -14L8 -1L17 -9L14 9Z', 1.5);
    } else {
      paintStar(meterPen, 12, OUTLINE);
      paintStar(meterPen, 10, won ? '#ffd73b' : '#ffffff');
    }
    meterPen.restore();
    write(meterPen, `₹${off}`, Math.min(x, width - 22), track + 23, grand ? 15 : 12, won || grand ? '#ffe45c' : '#ffffff', OUTLINE);
  });

  const time = calmMotion ? 0 : state.clock;
  const hop = Math.sin(time * 6) * 1.5;
  line(meterPen, '#ffe9a8', 1.5, `M${sleigh + 14} ${track - 19 + hop}L${sleigh + 34} ${track - 17 - hop}`);
  for (const [draw, x, y] of [[drawSleigh, sleigh, track - 20 + hop], [drawReindeer, nose - 14, track - 14 - hop]]) {
    meterPen.save();
    meterPen.translate(x, y);
    meterPen.scale(0.42, 0.42);
    draw(meterPen, time);
    meterPen.restore();
  }
}

/* ----- White snowflakes, stars and candy canes that fly off a tapped tile ----- */
function throwBit(x, y, speedX, speedY) {
  if (state.bits.length > 90) return;
  state.bits.push({
    kind: BIT_KINDS[Math.floor(Math.random() * BIT_KINDS.length)],
    x, y, speedX, speedY, age: 0,
    turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, size: 0.35 + Math.random() * 0.3,
  });
}

function burst(tile, count) {                        // two small sparkles, for a Perfect
  for (let i = 0; i < count; i++) {
    throwBit(laneCenter(tile.lane) + (i ? 1 : -1) * view.lane * 0.3, lineNow(), (i ? 1 : -1) * 40, -110);
  }
}

function celebrate(count = 20) {
  for (let i = 0; i < count; i++) {
    throwBit(Math.random() * view.width, view.height * 0.12, (Math.random() - 0.5) * 80, 60 + Math.random() * 240);
  }
}

/* ==================== 11. MAIN LOOP ==================== */

let lastFrame = performance.now();

function frame(now) {
  const seconds = Math.min(Math.max(now - lastFrame, 0) / 1000, 0.05);
  lastFrame = now;
  if (state.screen === 'playing') {
    feedRecording();
    updateRound(seconds);
    updateEffects(seconds);
    drawGame();
  } else if (state.screen === 'transition') {
    updateTransition(seconds);
    updateEffects(seconds);
    drawGame();
  } else if (state.screen === 'resuming') {
    updateResume(seconds);
  } else if (state.screen === 'title') {
    drawTitle(now / 1000);
  }
  requestAnimationFrame(frame);
}

function updateRound(seconds) {
  state.clock += seconds;
  if (state.ending) {                     // hold still for a moment, then results
    state.ending = Math.max(0, state.ending - seconds);
    if (state.ending === 0) endRound();
    return;
  }
  if (!state.started) return;

  if (state.song.recording) {
    followRecording(seconds);
  } else {
    state.songBeat += seconds * beatsPerMinute() / 60;
    playMusic();
  }

  checkRewards();
  if (state.songBeat > state.beats + 1.5) {       // the last tile has left the screen
    finishRound();
    return;
  }

  for (const tile of state.tiles) {
    const middle = tileBottom(tile) - tapHeight() / 2;
    if (tile.result !== 'waiting' || middle < view.height) continue;   // still on the screen
    tile.result = 'missed';
    loseLife(tile.lane, 'Missed one');
    if (state.ending) break;
  }
  updateHolds();
  state.tiles = state.tiles.filter(tile => tile.beat > state.songBeat - 12);   // forget old tiles
}

function updateEffects(seconds) {
  state.santaAt += (songsDone() - state.santaAt) * Math.min(1, seconds * 4);
  state.shake = Math.max(0, state.shake - seconds * 3);
  state.pads = state.pads.map(glow => Math.max(0, glow - seconds * 5));
  for (const tile of state.holds.values()) {
    state.pads[tile.lane] = 1;
  }
  for (const tile of state.tiles) if (tile.result !== 'waiting') tile.age += seconds;
  for (const bit of state.bits) {
    bit.age += seconds * 1.1;
    bit.speedY += 420 * seconds;          // gravity
    bit.x += bit.speedX * seconds;
    bit.y += bit.speedY * seconds;
    bit.turn += bit.spin * seconds;
  }
  for (const popup of state.popups) popup.age += seconds;
  for (const flash of state.flashes) flash.age += seconds;
  for (const gain of state.gains) gain.age += seconds;
  state.bits = state.bits.filter(bit => bit.age < 1);
  state.popups = state.popups.filter(popup => popup.age < popup.life);
  state.flashes = state.flashes.filter(flash => flash.age < 0.4);
  state.gains = state.gains.filter(gain => gain.age < 0.7);
}

/* ==================== CHARTS: THE TILES OF EACH RECORDING ==================== */

// See readChart for what the characters mean. You can edit these.
const CHARTS = {
  'apt': { steps: 2, chart: '0...30.. 31..2... 0c-.1... 3..03... b-20213. a-21302. b-30.21. P.02130. b-30.21. Q.02130. b-30.21. R.02130. 312.0302 130c--.. .1303120 2.12031. d-0.c-13 020d-.1. .3021203 1.203b-- ..3b---. P.0.20d- Q.31c--. R.3.0213 0.2b--.3 0.c-0213 02130202 1.d--.a- b-30.21. P.02130. b-30.21. Q.02130. c-03021. R.03120. d-13.02. P.302131 31213021 30213.Q. 20312031 20203120 3.120.R. 021d-.1. .1303120 2.12031. 3.a---.2 0.3.0.2. P.31c--. Q.c-1.31 2.1c--.0 3.0.2.13 03021202 1.d--.03 1.20302. R.20303. P.21.30. Q.12031. R.21.30. P.12031. Q.02021. R.02130. 3.12.13. 02.....1 30213130 21d-0213 0.21.3a- 2120312a ---.d--- -----.12 1.P.0c-1 d-02130c -b------ ----...2 0.30.2b- Q.02031c -------. ..b-2.a- R.0.31.2 a-30c--- .02.13.0 c--.12.. 0.d---.1 2.a-2.0. P.13.0.2 1.c-0.31 d-b---.2 0.2.0.21 30213020 2.b---.3 1.2a-21. Q.03120. d-13.021 313021.. R.0d-02. P.21303. a-21.213 0.2..031 3.02.12. Q.31.20. R.12.120 3.b--.c- P.21.30. Q.12031. 3..b-20. 3.02130' },
  'end': { steps: 3, chart: '0..3..1..2.0 3..1..2..... a--..3a-..d- -.1......2.. a--..21c-.03 b--......2.. a-.d-----..1 c-.........0 c-.b-.d-...a -.c-.....1.. c--..02...b- .30......2.. a--..20d-..1 d---.....0.. c-.b--.d--.0 c---...a-..2 0.3a----..2. .a---....... ..2b-.d-.b-- -..c-......0 3121.3a-.302 b-.........3 1.c-.03...12 1d--.12....0 c-.b-.d-.a-- .d--.....1.. c-...02...03 120........c ----.0c--.b- ...d-.a-.... c-.b-.3a--.c ----..0....2 1.3a-.c-..0. .d----...... .1.d-.a--.3b -....c-.02.. a-----.3b--- .c-----..... 0d-..12....1 ..d-...a--.2 0.3a--.c---. .....b------ .d---.a--..3 ......1....3 1.....20.3.. 1.....2..0.3 1..2..0..3.. 1' },
  'waka': { steps: 4, chart: '0.3.1.2.0.3.1... 2...0...3...1... 2...0...3....... 1...2.......0... 3...1...2...0... 3...1...2....... ......a--------- ---------.d----- ------------..0. .c-----....b--3. ..0.....2.1.3... 0.2........1..3. ..0.....2.1.2... 0.3.1......3..0. ..0.....2.1.3... 0.2........1..3. ..1.....2.0.3... 1.2..0.....d--1. d--.P.....2...1. d---0.2.1..3..0. 2.0...3.0..2..1. 3...0.2.1..d--0. d--.b----..2..0. d--.1.3.0..2.0.. 2.0..3.1.3.0..2. 1...d---....0.c- -.1.d------...0. c-------..1.2.0. ..3.b-------..3. ..0..2..0.3...1. 2...a--.3.1.2.1. 3...Q...2..0..2. 1..2..0.3.1.2.0. 2.1.3...a------- ..2.b--.3.1.2.0. 3...R...3.0..2.. 1..2..0...3.1.2. 0.3.b--.2.0...3. ....1.2.0...3.1. 2...0.3.1...2.0. 3...1.2.0...3.1. 2...0.3.1...2.0. 3...1.2.0...3.1. 2...0.3.1...2.0. 3...1.2.0...3.1. 2...........0.3. b--.P...0..3..1. 2...a---...2..1. 3..0....2..1..3. a--.c---1..3..0. d--.b---...2..0. 3...b---3..0.2.. 0..3..1.2..1..3. 0...2..0..3.1.d- -.0.d----...0..c -------...1.2.a- -.3.b-------..3. ..a---2.0..2.1.. 2...0.3.1..3.0.. 2...Q...d--1..2. 0..2..0...3.1.2. 0.3.1...2.a---3. 1.3.0...2.0.3.1. 2...R...3.0...2. 1...2.0.3.1.3.0. 2...P...2.0...3. 1.3.a--.2.1.3.0. 3...Q...2.0...2. 1..2..0...2.1.d- -.0.3..b----..3. 1.2.0.2.1.3...1. 2.0.3.1.2.0.2.0. 3.0.2.1.3.1...3. 0...2.1.2..0..3. 1...R...0..3..1. 3...P...3..1..2. 0.3.0.3...1.2.0. 2.1.3...0.2...0. .3...1....3...1. .....2.0..2...0. .3.1..d--.0.2... ..0...3..b--..2. ..1...3..0....c- -.0...2...0...3. 1...2.1...3.0.2. 1.2.0...3.1...3. 1.3.0...2.1.2.1. 3...Q...2.b--.2. 0...2.0.2.1.3.0. 2...R...3..a---- ..3.a--.2.1.2.0. 3...P...3.0...2. 0..2..1...3.1.c- -.0.3.0.2.1...3. 1.2.0...3.1.2.0. d--.Q...3.1...2. 0..3..1.3.1.2.0. 3...R...2.1...3. 0...P...1.2.0.3. 1...Q...1.3...0. 2..0..2.0.3.1.2. 0...R...1.....2. 0.3.......1.2.0. 3.1.c---......0. 3.1.......3.0.2. 1.3.b---........ ..2.0..3..0...2. 1.3........0.c-- 1..2....1..2..0. 3.1.........2.0. 3...1...2' },
  'attention': { steps: 4, chart: '0.3.1.2.0.3.1.2. 0.3.1.......2.a- --..........2.b- ----..3.......0. 2.1.d--.a---..2. a--.3.0.2.....1. 3..a---.c--..... 1.......3.0...2. 1.3.b--.c---..0. 3...0.2.1.....3. 1.3.0.2.0.2.0... 3.......1.c---.. ..0.3.1.3.0.2.0. ..2.1.3.1......2 .1.3.0.3.0.2.1.d ------....0..... ..2.0.d----...0. ..2...1.3....... 1..3.0.3.1.2.0.3 ..b----...2.0.2. 0.3.....1.3.0.2. b--3....0.2.1.3. .1..c--.a--...3. 1...2...1.3.0.2. 0.3.1...3.1.2.0. 3..1....2.0.2.1. .d--0...P...0.3. 1...2...1.3.0.2. 1.2.0.2.a---..2. 1...3.0.2.....1. 3.1.2.0.2.0.2... Q.......3.0.2.0. 3.1.d-------..1. 3...0.2.0...2.0. 2.1.d---..0.2... 1.3.....0..c---- -...1.3.1.2.0.2. .a----..3.1.2..0 .3.1.2.1.3.0.2.. 1.2..0.3.0.2.1.3 ..0.2...1.3.0... 2.0...3.1...2.0. 3..1.3.1.2.0..d- --....1.3.1.2.0. 0.3.....1.3.0.2. b--3....0.2.1.3. .1..c--.a--...3. 1.2.0.3.1.3.0.2. 0.3.1...R...1.2. 1...3...0.2.0.2. 1....3.0.2..0.2. 1.3.a--.2.1.d--- ....0.3.1..3...0 .2....1.3...1..d ---...0....2.0.2 .0....3.1...P... 1.2.0.3.a--.2..1 .3..1...Q...0... 3.1....2.0.2.1.3 .0..3.1.2....... 0...3.1.3.0.2.0. ....3.1......... 3..1.3.0.c----.. ..1.....3....... ..0.2.b----..c-- -...0.3.1...2.0. 3..1.2.1.2.0.3.0 ..c-----....1... 3......1..2.0.2. 0.3...1.3.1...2. ....1.3.0.2.0... R...b--.c--.0.3. 1...2.1.3.0.c--. P...2.0.3.1.2.0. 3..1..3.0.2.0.3. 1....c--0...2.1. 3..0..c--.1.3... .....1...3...0.2 .0...2.1....3.0. 2..0.2..1..3.0.2 .0...3..1...d--. ..0..3..1..2..0. 2...1.3.0...c--. .0..d---...0..3. 1..2..0.....3.1. 2' },
  'sunflower': { steps: 4, chart: '0.3.1.2.0...3.1. ......2.a--.d--. b-----......2... ..1.3.0.2...b--- .d--..0.....2.1. 3.0.....2...a--. c----...1...3.0. ......3.b---.d-- ....a----...2.1. 3.0.2.1.....P... 0.2.1.3.0.2.1... 3.0.3.1.2.0.3.1. c---..1.2...0.2. 1.3.1.2.0...3.0. 2.1.3.0.2.0.d--. ..1.3.1.c---..0. d---..0..c--..1. 3.0.3.1..c--..1. 3...0.3.0...2... b---..3.0...2... 1.3.1.3.a---.... 2.1.3.1.2...0.2. .b--...3......0. d---..1..2.0.d-- 1.3.0.2.....0.2. 1...3.0....c--.. 0...3.1.2.a--.d- ----..1.2..a--.. ....3.1.2.b----- ----..2.0.3.1.c- ----..0.3.1.2.a- ----..2.1..d--.. ....0.2.1.d----- ---...0.2.b---.. 2.0.3..b--2.0.2. 1.3.1.2...0.2.0. 2.1.3.0.2.1.2... 0.3.1..2..0.2... b---..d---..Q... 3.1.c---..b----- --..3.1.2.0.2... 1.3.a--.c---..0. ..3..a---.....c- -.b----...d--... ..0...2.0...d--- -...1..2.a------ --.d--..1.c--.a- ---...2.1..d--.. ....0.2.1.3.a--- ---...2.1.3.a--- ..2..0..3.b--.c- -----...0..d--.. ...1..2.0.d----. b---..2.0.3..... 1.......2....... 0.......3...1... 2.....0.....3... ......1' },
  'godzilla': { steps: 2, chart: '0....31. ...20.3. ..021.3. 021.3021 ..302.1. 2130302. 1...302. 1313020. 31.2021. 30.3021. 3.031202 13021302 03120203 1.203121 303.1302 120.3.13 021.3130 203.P..2 030.Q... 1.203031 20213120 21302031 20213120 21302031 21.21213 03131203 12030.c- --..13.0 ..312.a- 20d-1213 a--.3.a- 21.20302 ..1.3.1. 20d----- ..120.30 21.3b-31 2.R.303. ..121.30 31....P. 03a----. c---.02. b-..3130 213.1203 13021302 13a-3031 21302130 3.031202 13021302 12031203 .1203120 20213120 21302031 20213120 21302031 21.31.20 21303031 20213120 21302031 .2.12.b- --...302 031302a- 303.1213 a-203.a- 21d---.0 ..1.3.1. 20d----- ..120.3. 13.0c-03 0.Q.120. 3.131.30 31....R. 03a----- ..2.02b- d-..0313 030.P... 120.3130 213.Q..2 12030313 a-R.1.20 313.P.20 313021.2 120.3130 03120203 1.203121 203.1213 021203.1 30213020 312031.3 203.1213 021203.1 20213120 21302031 20213120 21302031 03120203 1.203121 20312031 2031303. Q...2120 313020.. 30213.12 12030212 0.313.02 13021303 1202.031 212.0302 13120312 130.2120 3021.303 1203130. 213021.3 .0203120 21302130 3120.2.1 31.21.3. R.203121 20213120 21302031 .3121313 02131203 20213120 21302031 2.....1. 3.0....2 1.30.21. .30.2... .1..2..0 .2...0.. 312.0.21 .30..312 0312..13 0.2...02 20213120 21302031 20213120 21302031 20213120 21302031 20213120 21302031 21302130 31203b-- -.c--.03 12a---.3 20213120 21302031 2b--.302 03120312 30213.12 12030212 03021303 121d--.0 2130.213 ....021. 2...03.. ..1..... ..21d-02 1......3 02...... ...03.1. 203.1.20 31.3...0 20213120 21302031 2..13.0. ..2.0.3a -213...0 .21..... ...30... ....2... 1...3.02 1..3.02b -d-a-... ...3..0. 2.130212 0.3.a--. 21312030 212....0 3...b--- ..2.0.3. 1.2.0.31 2.0.3.1. 2.0.3.1. 20312' },
  'popular': { steps: 4, chart: '0...3.........1. 2............0.3 .1...........2.. 0.3..........1.. .2......0.3.1... ..2.....0....... ..3..1......2... 0...3.......1.3. 1.....3...1..c-- -.....0.....3..1 .3.0.2...0.3..1. 2.0..2......1.3. 1.2...0.2..1.d-- ---.......0.2..1 .3.1.2.0...3.1.. 2.1...3...0...2. 1.2.1.3.0.2.1.2. 0.3.1.2.0.3.1.3. 0.3.1.2.1.3.1.2. 0.3...0.2.1.3.0. 2.1.3.0...3.a--- -...2.1...3...1. 2.a--...2.1.2.0. 3.1...2.0.2.1.3. 0..2..1.3.0.3.a- -...2.1.3.0.2.1. 2.0.3.b---..2.a- --..3.1.2.0.3.a- --..3.1.2.1.3.0. 2.1.3.1.2.0.3.1. 2.0.3.1.2.0.3.0. ..2.1.3.0.2..b-- --..3.1.2.0.3.1. 2...1.3.0.2.1.3. 1.2.1.3.0.2.1.2. 0.3.1.2.0.3.1.3. 1.3...1....2.0.. c--.........1..3 .1.2.0.3.0.2.b-- 3...........0.2. 1.3...0....3.a-- ---.........2..1 .3..0..c--.1.3.0 ......2...0.3... 1.2.1.3.0.2.1.2. 0.3.1.2.0.3.1.3. 1.3...0.2.1.3.0. 2.1...2.0.3.1.2. 0.2.1.3...1.2.a- --..3.1...3..1.c ---..0..3.0.2..a ---...3.0.2.1.3. 0..2..1.3.0..c-- --..1.3.0.2.1.3. 0.2.1.d---...a-- --..2.1.3..0.c-- --..3.1.2.1.3.0. 2.1.3.1.2.0.3.1. ..3.1.3.0.2..a-- --..3.1.2.0..c-- ---...1.3.0.2.1. 2...1.3.0.2.1.3. 1.2.1.3.0.2.1.2. 0.3.1.2.0.3.1.3. 1.2.1.3.0.2.1.2. 0.3.1.2.0.3.1.3. 0.2.1.3.0.2.1.d- --..1.3.0.2.1.3. 0....3..1.2.1.3. .....1..3...0.2. 1.3.0.2.0.3.0.2. 1.3.1.3.0.2.1.d- --..3.1.2.1.3.0. 2.1.3.1.2.0.3.1. 2...0.3.0.2.1.2. 0.3...b---..3.0. 2..b--....d----- ---...1......... 2...0...3.1.2... 0...3...1.2..... 0..2..1.3.0..c-- --..1.3.0.2.1.3. 0.2.0.2.1.3..a-- --..2.1.3.0..c-- --..3.1.2.1.3.0. 2.1.3.1.2.0.3.1. ..3.1.3.0.2..a-- --..3.1.2.0..c-- --......1....... 3.......0...2... 1...3...0...2... ....1...3...0... 2...1.......3... 0...2...1...3' },
  'snowman': { steps: 3, chart: '0.....3..1.. ...2..0..... 3.....1..... 2.0.d--..1c- -..P..3.12.0 3.13....02.1 .30.c-.....a --.31c-.0d-. 0..2b-..3a-. 2.13.....1c- ..03.....1.. ....203.b-.c -.02131.2021 3a-.203.b-.2 020d--...b-. 2.0213120213 1.2031302031 30202130203b --.20213.021 3.02.b--.c-. 0.20.....3.. ..12.a--.d-- --.b-....... 2.a-.....3.. 1..2.....0.. 2.1..d-.0213 0.21d---.0.3 1.21..2.0..d -.1c-.0....c --.1d--.0312 ...0.31203.. 1.21202.03.1 2.03.a-..... 2...121.d-.a -.02131.2021 3a-.203.b-.2 020d--...b-. 2.02131202.1 1.2031302031 30202130203b --.20213.021 3.02.b--.c-. 0.20.....3.. ..12.a--.d-- ---..0...... 3.a-.....2.. 1..3..0..2' },
  'bye-bye-bye': { steps: 2, chart: '0...3... 1...2.0. ..3...1. ..2...0. ..3...1. 2.03.1.. 2.0...P. 1.202.Q. 3.130.2. 1302130. 2.1.302. 130.R.0. 3.03..1. 2031203. 1..2..03 13....P. 2.1.303. 1.30c-Q. 3.a-2.13 12a-R.1. 2.0.3031 3.02b--- ..d---.. P.21c-0. 2.Q.3.1. 30212.R. 3.a-..P. 120.d-Q. 30c-.02. 130.R.b- 2.1.2.P. 20312.02 1.Q.a-d- 0.212.b- 31c-030. 21d-a--. ..312a-- ..202.R. 312.021. P.120.3. 1202130. 213.0213 0202031. 203..... .1203.12 0.203.Q. 312.021. R.120.3. 020.2.13 130.2.02 130.312. 021..... .3130.30 2.131.30 212.030. P.1c---. ..02..03 12..1.30 ..c-.12. 031.20.3 1.c-..13 02131.Q. 0.203.1d ---..13. R.c-031. c-P.3.0. 2.Q.302. 1302a-R. 1.20.21. 30213.P. 2.02121. 3.021.d- --..0.21 2031c-a- --..d-b- 203.1.Q. 1.2030d- 1c-----. ..b-3a-- -...2.a- 312.021. R.120.3. 120.312. 021.3.13 020.312. 130...2. .1313.02 0.20d-P. 312.020. Q.b-2.0. 312.0213 120.3.03 020.312. 130...2. .1312.02 0.31d--- ..R.212. 1.P.a-.c --..130. 2.1.3... 0202031. 213.Q.21 30213.0. 203.R.3. ..02021. 30.21.30 21312.P. 31.2031. 2.0...31 d-a--.c- --..0d-- ..121.c- -..120.. .30.2.Q. ..3.0.R. 1.3...P. 2.0.2.Q. c-0.3.13 0.R.0.3. 1.213.02 ..0312.0 3.P.3b-- -.c--.a- ---.c--. b----..2 13.13020 3.1...Q. 12030203 .121c--- -..0d-R. 3.1.202. P.302.1. .30.2.02 130.2.13 0.21302. .1..3120 .1312.02 0.31d--- ..Q.303. 1.203.1. ..2...0' },
  'sweater-weather': { steps: 2, chart: '0312031. 2.0.3.1. 2.031.2. ....0.3a --..P.0d -1212.0d -.1.d-0c --.03.03 ....Q.21 .3020.31 3021302b -302130c --.03121 3...0213 ..021.30 312.1302 13020313 0.302130 20d-.120 c--.a-R. 1312020. ..3130.. 3b--.203 1d--.021 .3b-30c- 13a-2031 20312021 .3020213 031..2b- ---.3.P. d-....12 a-.30c-. b---.20d ---.0.Q. b-.c--.0 c-.13b-- .3120202 13021302 1.302031 20312.a- ..312020 31203021 ..313021 3021302a -.313031 2a-.313. 120312a- .31.20d- --.02b-- .3b--.c- -.a-.203 13b-.2a- 2130...2 b---.202 0213.02b ---.2031 c---.03b --.20.d- d---..12 a-.30c-. b--...c- ---.0.R. b-.c--.0 c-.13b-- ......d- ..120.P. 1..c-.02 a-312a-- ..3.0.c- ..1.3.Q. 2..b--.3 a-31c-.a ---.c-.a ---.3... 1.2...0. 3.1..203 1.2...0. 3.1...2. 0.3.b--- ---.d--- ....0... 2....... 1..d---- .a------ -.c----- ---.0.2. ...b---- -------- -.d---.. 0.2.1.3. ...13... R...20.3 1.2a---- ---.c--- ...b---- ---.d--- -.a---.. ...213a- P...a-d- ..12a-d- d---..12 a-.30c-. b--..2a- ---.Q.1. 2..a--.2 ..03120. d-.1..c- -.1302b- d--...12 0d--.a-- ...3.03b -...20d- R.21d-.b -.203b-- ...2131c ---.03.b ---....c --..a--- ..3.1' },
  'i-wanna-be-yours': { steps: 4, chart: '0...3.1.2....... 0...3.1.2...0... 3...1.2.0...3... 1...2.0.3....... 1...2.0.....3... 1.2.1.3..a--.... .2..b-.d-....... .0.3.1..2.a-.... ..d---.1........ .2..0.3..b---... ..2.0.3..1..2... .0..c-.1.2..0.3. 1.3.a--......... 2.1.3.0.c---.... 0.d--.1.2.a-..3. 0.2.1.2.0.3.0.2. 1.3.0.2.1.3.0..d --..1.2.0.3.1..d -.b--...2.0.d--- .b--..3.1.2.a--- ------..3....... .1.c--..P....... ..3.b-.c--..0.2. 1.3.0.2..0...... .2..1.3.a--..... 2.1.3.0.2.....1. ..3...0..c-...0. 3.1.2.0.3..0.c-- ..1.3.......0... 2.1..d--..0.3... 0.c--.1.3.0.2... a-..3.1.3.0.2.0. 3.1.2.0.2.1.d-.a -----.2.0.3.1..d ----..0.2.1.3..a ----..3.1.2.0.c- ----..1.2.0.d--- .b--..2.1.3.a-.c -----...0.3.1..d --..0...2.1.d-.b -----...3.1..c-- ..0.2.0.3...1.d- -.1.c--.0.3.1.3. .0.2.1.2......b- -..d---.0.c--.0. ....d--.1.3.0.2. 0...3.0..c-.0.3. 1.c-----..b-.d-- ---.........0... 2...1....3...... 0...2' },
  'astronaut-in-the-ocean': { steps: 2, chart: '031.30.c -13021.. 3...12.0 ......3. 1..2..0. ....3120 21...... 30313.03 0.2.130. 312.0... ....3... 02..1... ..3.0.2. 130.2.1. 3.0.2.1. 302.1.3. 0.2.1..2 13b-d--. a-c--.12 02b-30c- -.b--.3. 13021203 1202b-30 20312..0 31203120 20312.a- --.d-.12 03b-20d- 12b--.P. 02131203 12021313 02131..2 031.2.03 .02.120. Q.02..13 020312.0 31203130 21302.02 13130.31 20c-1203 120312.0 3.R.2.02 13131.20 20d-1.20 .2130213 1203b-20 31312.03 .0213120 31.30.3. .120302. 12130.30 3.12021. 31302.13 021.30d- -.120.31 203.1202 130.2.13 03021203 120313.0 21302131 30212031 2020d-b- 20313.02 12a-30c- 13a-2.02 03121303 120.3130 21303120 31203130 21302.02 13030.31 203.021. 3120d-P. 20d-b--. 20d--.Q. 20d-02b- 3021302. 02131203 1202b-30 20312..0 21302.13 02130.c- -.1d-.02 02b-30c- -.13120. 31213021 12021313 02131..2 03120.31 2.....13 0.312.0. ..3...1. ..2...0. 3....12. 02020' },
  'the-real-slim-shady': { steps: 4, chart: '0.3.1.2.0.3..... .....1.2.0..3... ........0.2.1.3. 1..........2.0.. 3.1.2...0.3..... ....1..3.....0.. 3.1.2.0....2.1.3 ....0.2.0.2...1. ..3.0.3.0.2.0.3. 1.3.0.2.1.2...0. 3...0.2.1.2.0.3. 1.2.1.2.0.2...1. 3.0...2.0...3.0. .3.1.2.0..2..0.. ..3.1.3.....1..2 ..0.3.1..2..1.3. .0..2.0.2.0.3.1. 2.0.2.1.3...0.2. 0.3..0.3..1.2..0 ..3..1.2.0.3.0.. 3.1.2.0...3.1... P...0.3.1.2.1.2. 0.3.0.3.1.2.0.3. 1...2.0.3.0.2... Q...3...1...2... 0.3..1..3.0.2... 0.2.0.2.1.3.1.2. 0.3.1.3.0...3.0. 3.1.2.0.3.1.2.0. 3.1.2.0.3.0.3.1. .2..0.2.1..3..0. 2.0...2.1.2.1.3. ..1.2.0.2.0.3.1. 2.1.2.0.3.0.3.1. 3.1.2.0.3.1.2.0. 3.1.2.0.3.0.3.1. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 2.0.2..0..2.1.3. 1.2..0..2...R... 3.0.2.1.3.1.3..0 .2..1.2.0.3.1.2. 1.3.0...2.1...2. .0..3...1.3..0.2 ..1.3.1.2..0.... 2...0.3.1.2.0.3. 1...2.0.2..1..3. 0.3...1....3...0 ..3.1...2.0...3. 1.2.0..3..1.3.0. 2.0.3.1.2..1..2. 0..3.1..3...P... 2.0.3.1.2.0.3.1. 2.0.2.1...2.1.2. ..0.3.0.2.1...3. .0..3..0.2..1.3. 1...2.1.3.0.3.1. 2...0..3..1.2... 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2.0.2.1.3.0. ..2.1.2...0.3.1. 2.1.3.0.2.1.3.1. 2.0.3...1.2.0.3. 1...2.0.3.1.2.0. .3..1.2.0.3...1. 2.0.3.1.2.1.3.0. 2.1.3.0.2.1.3... Q...2.0.3.1.2... 0.3.1.2.0.3.1.2. 0.3.1.2.....0.3. 1.2.0..3..1.2.0. 3.1.2.0.3.1.2.0. .3..1.2.0.3.0.2. ..1.3.0.3.1.2.0. 2...1.3.1.2.0.2. 3.1.2.0.3.1.2.0. .3..1.2.0.3.0.2. 0.2.0.2.1.3.1.2. 0.3.1.3.0...3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..0.2.0.3.1.2... 0.3.0...2.1.3.0. 3.1.2..0..3.1... 2.0.3..1.2..1..3 ..1.3.0.2.1.3... 0.2.1...3.0.3..1 ....2..0....3.1. 2.0.3.1.....2.0. 3...1.2.0.3.1.2. 0...3...0.2.1... 3.1.2.0.3.1.2.0. 3.1.2.0.3.0.3.1. ......3.0.2.1.3. 0...2.1.3' },
  'love-nwantiti': { steps: 4, chart: '0.....3.1....... 2.....0.3..b---. ..2..0.d-------- ..1.c----...0.2. ....1.3...0...2. ....P...3.0.2.1. 2.0.d--...0...2. 1.2.0.3.1.2...0. 3..0.c------.... 1..d--0.2.0.3.1. .2.1..d----..0.. 2..1..3.a--.2..b ---...3..0.2...b --..2.0.3.1.2.0. 3...1.3.0.2.0... 2.1.3.0.c----.b- ----..2.0.3.1.2. 0.3.b---..2.1.d- ----..0.2.0.3.1. 2.1.3.0.2.0.3.b- ----..2.0.3.1.2. 0.3.b---..2.1.d- ----...a------.. 2.1.d---..0.3.1. 2.0.3.0.2.0.2... 0.3.1.2.0.3.1.2. 0...3.1.2.0.3.1. 2...0.3.1.2.0.2. 0...d----...1.2. 0.3.1.2.0..3..1. 3...0.2.1...Q... .a--..3.1.2.1.3. 0...2.1.3.0.2.0. d--...0.2.1.2.0. 3...1.2.0.2.0... 3.1.3.0.2.1.3..a ----..2.0.3.1... 2.1.3.0.2.0.3.1. c---..0.3.1.2.1. 3.0.3.0.2.0.3.b- ----...c----..0. 3.1.3.0.2.0.3.1. c---...a------.. 3..b--..3.0.2.1. 3.0.3.1.....2.1. 3.0.3.b--...R... 0.2.1.3.0...2.1. 3.0.2.0.....P... 1.2.0.3.1...2..1 .3.0.2..1...3... 0.2.1.3.0...2..1 .3.0.3..b---.... Q...0.3.0.2.1.3. 0.2.1.3.0.2.1.3. 1..2.0..2...1.3. 0.3.b--...2.0.d- ----..0.2.0.3.1. 2.0.3.0.2.0.d--- ----..0.2.0.3.1. 2.1.3.0.2.0.3.b- ----..c----...1. 3.0.3.0.2.0.3.b- ----...c---.a--- ..3.1.2.0.2.1.3. 0.2..1....3.0.3. ..1.2.....1.3... ...0........2... ....1.......3... ..0' },
  'beggin': { steps: 2, chart: '0...3b-c -.a-.d-- ----..1. c----..a --.c---- ---..... .....b-- -.d----. a-.c---- -...1.30 21302.1. 30213.02 .1302.13 021....3 1.P.0d-1 2.a--.31 21302.Q. 302b--.2 030.2b-2 0.d--.02 13.02.R. 3a--...2 .03...12 .12....0 .3.12.P. 312....0 .d--..12 .0d-...1 .2a--.c- 1302130. 31203121 30213a-. 21302031 20303120 31202020 3.b---.. .c-a---- --.20..3 b-Q.03.0 20c--.13 1302120. d-b-2.13 030..c-1 30c--.13 03120.R. 12.0.3.1 2.03a-.2 .....13b ---.d-02 .0...312 a---.c-- .031c-0d --.13.0c ----...1 .21...3a -20....3 1d-02.P. 302....1 .20...30 .2b-...3 .03.021. 3120302. 1.213021 3.021213 0..31203 12031203 21302031 20303120 ..213021 30213021 .312.031 .202.130 2031202b -312.... .031c-.. a-3..1.2 1.d--..0 213020d- b-c--.02 b-Q.0d-0 31c--.02 13020.R. 1c-.0.20 d-.1c-0. .c-..131 3..1c--- -.0..213 0312a-3b -.c-P.3a --.21.30 d-..1.20 d-0.21.2 ..0...3. 130203.1 2.a--.20 d-0.21.2 1.d-02.1 302031.. 3a----.2 a-c-0d-0 31c--.02 13020.Q. 1.c-a-21 d-R.20.2 12a--.30 21302.a- P.b-..20 d-1.20.2 1.d---.0 31203.Q. 2.b-..30 c-R.31.2 1.d---.0 2031.20d -b----.2' },
  'ride-it': { steps: 4, chart: '0...3.1.2...0.3. 1...2.0.....3.1. 0...3.1.2...0.3. 1...2.0.....3.1. 0...3.1.2...0.3. 1...2.0.....3.1. 0...3.1.2...0.3. 1...2.0.....3.1. 0...3.1.2...0.3. 1...2.0.....3.1. 2...0.3.....1.2. 0.......3.1..c-- ..0.3.0.2...0.3. 1.3.0.2.a--.2.1. 3....a--...2.1.. 3.1.2.0.2.0.2... P...3..0..2.1... .d-----..a--2.1. 3.1.2..0.2.1..3. 0.2.1.3.1.2.0... 2.1.3..a----..3. 0.....2.1.3.b--- ..2.0.2...1.3.0. 2.....0.3.1.c--- ..0.3.1.2.1.3.0. 2.....0.3.1.3... 0.2.1.2.1.3.1.2. 0.....2.1.3.a--. 2.1.2.0.2...0.3. 1.3.0.2.a--.2.0. 3.1.2...0..3.0.. 2.1.3.0.2...0.3. 1...2.0.3...0.2. 1.3.0.2.1...3.0. .2..0...3..1..2. 1.3.0.2.0....d-- -..1.2..1.3.0... Q...0...3.1..c-- --..1.2.0.3.0... 2.1.3.1.d---.a-- .c----.b----..3. 0.2...1.3.0.d--- ..1.2.0...2.1... R.....0.3.1.2.0. 3.0...2.1.3.1.2. 0.....2.1.3.1... 2.0.3.0...3.1.2. 0.....2.1.3..a-- ..2.0.3.1.2.1... 3.0.3.1.3.0.2..0 ..3.1...2.0.3... 1.2.1.3...0.c--1 .2..0.2...1.3... 0.2.1.3.0.2.1... 3.1.3.0.2.1.3..0 .2.1..2.0..3.b-- ............2... 0...3.1.....2.0. 0...3.1.2...0.3. 1...2.0.....3.1. 0...3.1.2...0.3. 1...2.0.....3.1. 3...1.2.0...3.1. 2...1.3.....0... ......2...1.3.0. ..2.1..d----..0. 3..a---...3.1... 2.0.3.0...2..b-- ..3.0.3...1.2... P...3.1.2.0.d--- ....Q...2.0..d-- ..1.3.0.2.1...3. 0...2.1.3.1.2' },
  'kangna-tera-ni': { steps: 4, chart: '0...3.......1.2. a--.d-------..b- ------....2..b-- .d---------..... ....0......3.b-- -----------.c--. ...........0.d-- ------...1..2..a --3.0.2..1..3.0. d---..1..c---... 1.3.0.2..1..2.0. d---..1.2.1.2.0. d-----.1..3.0.2. 1.3...0.2.1....3 ..1.2.a--------- -------.....2.b- ---...d------.1. 3..0.d----.b---- ....2.0.3.1..c-- ----..0.2..1..3. .1.3..0.2.1.2.0. ..d------..1..2. 0.3.1.2.0.3.0.c- ------..1.d--..0 ..3.0.2..1..3.0. d---..1..c---... 1.2.0.2..1..2.0. d---..b--.2.0.2. 1...3..0..3.1.2. 1.3.a---..2....1 ..3.0.c--------- ----------...... a--.3.1.2.0.c--- -..0..d------.1. ..2.1.3..a--.... .c---.b-----..d- --...a----..P... 1.3.0.2...b--..3 .0..3.b-----.c-- ..0.3.b--.c--.a- --..3.........b- --..2.b--....... .2..........0..d --..1.c--......a --3.0.2..1..3.0. d---..1..c---... 1.3.0.2..1..2.0. d---..1.2.1.2.0. 2.1.3..1..3.0.2. 1.3.a---...c--.1 ..3...a-----.c-- -------...0.d--- ---------..1..3. 1..2..0.3.1.2..a -----.3.1.d---.. 1..2..0..d--.1.. 3.0.3.0..2..b--. d---..1.2...a--- --..3.1.2.0.2.1. ..3.0.2.0..c--.b --3.0.2..1..3.0. d---..1..c---... 0.3.0.2..1..2.0. d---..b-----..2. 0...3..0..3.1.2. 1.3.a---...c--.1 ..3.1.c-----.a-- -----------..... 2.1.3..a--...... ..3..a----...... 2.1.3..a--...... ..3.1.c---...... 0.3.1..c--...... 0.3..a------.... 2.1.3..a--...... ..3.1.c---' },
  'harleys-in-hawaii': { steps: 2, chart: '0.31..2. ..0.3.1. 2.03..1. ..2...0. P..12130 2.13a-21 d-0.3120 31202.02 1..30213 a-213.03 b-203120 31c-020. Q..12.02 1d-02b-- -..20d-1 2.031203 1..30.20 31.20d-. a--.3120 2.....1. 20312.1c -1302130 21302.1c -a-.3120 3.1.2.0c -1302130 213.1.2. a---..31 203...12 .0313121 20312.1c -1302130 2.031.3b -2130212 030.312. 0.c--... 1..30213 a-213..1 3.0.2130 3.120c-1 c-.03121 c-03a--. c-130312 13a-.203 1..20.21 3..02a-- -..31c-1 d-021203 1..30.20 31.20d-. b--.3.12 0c-0.20. 313.1.2a -3120312 20312.1c -1302130 2.031.3b -2130212 031.2.03 b---..20 312.0.31 .2130312 02b-3.03 .1303021 2.031.3b -2130212 b-3.0213 0.2.R.c- ..1..d-- -------. 0c-----. 1d--.02. 1.313020 .d----.1 c------. a----.2. .1..3... 0...2... 1...3.02 ..03130. 31..202b --...313 312.0.31 .2130312 0.2.1302 .1302131 2.0.d-1. 3...0.21 20312.02 .1303120 312.0.31 .2130312 0..21302 .0312031 2.130212 1.d-031. P..02b-- ...30c-- ---..1.3 0c---.0. Q..12.02 1d-02b-- .c--.b-- .3a-312. 0.3' },
  'six-days': { steps: 4, chart: '0...3...1...2... ....0.3.1...2... 0.........3.1.2. 0..3.1..2.b---.. .........3.0.2.. 1..3......1...3. .0..2.1.3.1.2.1. 3.a--..2..0.2.0. 3.1.2.0.3.1.2.0. 2.1...3.0.2.1.3. 1.2.....P...3.1. 2.0.3.1.2.0.3.b- --.c----......0. ........2.0.3.1. 2.1.....2.0.3.1. 3.1.....2.0.3.b- --------........ 2..........0.c-- ...1..2.0..3..0. c---..1.......2. ..0.3.1.2.1.3.0. .2..1.3.0.2.1... 3.1.2..0..2.1.d- --.....0..2.1.d- --.a---.....Q... ....1.3.0.2.1.3. 0..2....1.2.0.3. 1..2....0.2.1.d- --.a---......2.0 ........3....b-- ---.....R...0..c ---..........b-- ...3..1.2.0..d-- ---.....b----... 2.0.2.0..3.1.... ....2.0.2.1..... ....3.1.2.1..... 3...0.3..1....2. 0.3.0.2.1.3..... ..1.2.0.3.1..... ..2.0.3.1.2..... ..0.3.0.2...1.3. 0.2...1.2..0..3. 0.2...1.3..0..3. 0.2...1.2..0..3. 0.2...1.3..0..3. 1.2...1.3..0..2. 0.2...1.2.0.3.1. 3.0.2...0.3...1. ..3...0.3..0.3.. ....1.2.0.3.1.2. 1.3.0.2.0.3.1... 2..1.2..0.3.1.2. 0.3.1.2.1.3.0..2 ...0..2.0.2.1.3. 0.3.1.2.1.2.0..3 .1.3..0.2..1.3.. 0.2.0...3.1.3.1. 3.1.2..0..2.1.d- ---....0..2.1.d- -------....0.2.. 1......3..0.2.1. 3..a--..2.0.3.1. 3.0.....2.0.3..b -------......2.. 0.......3....b-- -...2.0.2.0.3.1. 2.0.2.0.2....... ...1.3.0..2..b-- ...3..0.2.0..3.. b---...2.0..3... ....1.......3.a- ----.c---...0.3. ....b----....... 2.......0...3.1. 2.0..2..1.3..0.. 3.1.2.0.3.0..... 2.1.3...1.2..0.. 3.0.2.1.3.0.3... 1.2.0...3.1..2.. 0.3.0...P...1.2. 0.3.1.2.1.3..1.. .3..0.2.1' },
  'come-and-get-your-love': { steps: 2, chart: '031.2.03 120.3120 312.0.31 2.031203 1...c--. a-2..0.3 a-20d-.. .13a-..2 1...c-.. P.3..120 d-.0c-.1 d-.0.312 a-..c--. b-...302 a-.21.30 d-...12. a-..31c- .0...3.1 20203.12 0312.130 2b-...Q. 121d-... 0213..R. 30c--.1. 3.0...P. 120d-... 1.2...Q. 2030..2. 13021.3. 02..b-.. c-...1.3 a-.2b-.. .3.0c-.. b-..d-.. .03b-..3 b-.20.R. .b-.d-.. .021d-.. b-...312 0202b-.. .31c-... .0..d-.. P.2..1.3 02021.Q. 0.2..130 21203.R. 30.c-.1. 302...13 30.c-.1. 302...13 30.c-.1. 302...13 0c-a-.3. 1.2.0.3. ....1302 130212.. ....0312 0.3131.. ....0312 0.3131.. 3...0213 120303.1 2.....P. 302a--.. 3.12..Q. 2031.... 2031..R. 120d--.. 2031..P. 120d-... 13021.3. 02..b-.. d-...1.2 0202b-.. .3.0c-.. b-..d--. .031...2 b-.c-.Q. .d-.1.20 3.120312 03120.31 2.03120. 31203... .b-.3021 3021c--- ---.130. 20312a-- ----..R. 1202031. 2.03130. 212...13 0' },
  'jalebi-baby': { steps: 4, chart: '0.3.1.......2... 0.....3..0..2... 1....3....0.2... 1.3.0.2.1...3... 0...2.0..c---... 0.2.1.3.1.2.1.2. 0.3.1.2.0.3.1.2. 0.2.1.3.0.2.1... 2.0.3.0.2.1.3.1. 2.a---..3.1..3.. 1...2.0.3..1.d-- 1.2...0.3.1.2.0. 3.1...2.1.3.0.2. 1.2.1.3.0.2.1.3. 1.2.1.2.0.3...1. 3.0.2...1.2...0. 3...1.2.0.3.1.2. 0..3..0.2.0.2.1. ..3.0.3.0.3.1.2. 0.3.1.2.0.3...0. 2...1.2.0.2.1.3. 0.2.0.2.1.3.1.2. 0.3.1.2.0.2.1.3. 0.2.1.3.1.2.0.3. 2...1.2.0.2.1.3. 0.2.0.2.1.3.1.2. ....1..2..0.2.0. 2...P...3...0..c ---...1......... 3.0.2.1.3.0...3. 1...2.0......... 3.1.2...0.3..... Q...2.0.3...1... 2.0.3...R...2... 1...3...P...2... ..1.3.0.2.....0. ..2.....0.2.1... 2..0..3.1.2.0.2. 0.3.1.2.0.2.1.3. 0.2.1.3.1.2.0.3. 1.3.0.3.1...2.1. 2..0..3.1..2..0. 2.1.3.1.3.0.2.1. 3.0...2.1.3.1.2. 0.3..0.2.1.3.1.. 2.0.3.1.2.0.3.0. 2.1.3.1.2.0.3.0. 2.1.....3.0.2... 2...1.2.0.2.1.3. 0.2.0.2.1.3.1.2. 0.3.1.2.0.2.1.3. 0.2.1.3.1.2.0.3. 2...1.2.0.2.1.3. 0.2.0.2.1.3.1.2. 1.2...0.3.1.3.0. 2...1.3.0...2.1. 0.3.1.2.0.2.1.3. 0.2.1.3.1.2.0.3. 1.3.0.2.0.2.1.3. 0.2.0.2.1..d--.. Q...2.1.2.0.3.1. 2.0.2.0.3.1.3.0. 2.1.2.0.3.1.3.0. c---..1..3...... 0.2...1.3.0.2.1. ..3...0...2...1. 3.0.2...1.3..0.. 2.1.3...0.2.1.3. 0.2.....1.2.0.3. ..1...2...0...3. ..1...3...0...2. ..1.3.0.2.1.3.0. ..2.1...R...0... 2' },
  'zeher': { steps: 2, chart: '0..31.20 3.....1. 2..03.12 0...3... 1.203.1. 2.0.3.1. 2..03.1. 2.031.2. .a--..3b ---.P.02 a--.3120 2.a--.21 3a--.d-- .1203b-. c---.030 2.a---.3 131.Q..1 30.20.31 2b-.31.2 a-.31.2. b-.31d-0 2.021d-. ..a----- -------- -.c-..02 b-.d--.1 .d-02.03 a-.3..02 130c---. R.30c-13 0.202031 2031d-12 13b-..20 c-.a--.3 13b-.203 0213..02 b-202.13 1202a-31 213a-.21 30303... 13..1.2. 0.3.1203 1.2.0.3. 1.2.0312 0.3.1.2. 0.3.120. 3.120.3. 120...20 3.12031. 2031c-03 3.12031. 2031c-03 02130312 1303130. 20312130 313121.3 b------- -.c--.0. .2.13a-- ----.c-- -.b-...2 .a-...d- ...0c-.b --.c--.1 303.P..3 1c-03.12 0d--.b-3 0d-12.0. b-.31d-0 2.021d-. 1.d----- -------- -.c-..02 b-.d--.1 ..c-..02 b-.d--.1 d-02a-31 3.02a-21 3.020.21 d-.13.13 13b-..20 c-.a--.3 13a-.203 a-.c--.1 d-020..3 1.20c--. Q.3020d- -..1c--. b-..d-0' },
  'ek-raat': { steps: 4, chart: '0...........3.1. 2...........0.3. 1...........2... 0...........3.1. 1...........2... 0...........3.1. 2...........0.3. 1.......2.....0. .d--..b---..2.0. 2...1.3.1.2.0.d- ----..b--.c---.. a--...2.1.....2. b---..d---..a--- ....2.1.3.0.2.1. d---..0.2.1.3.0. 2.0.3.1.....c--. b--...3.0.3.b--. c---..0.3.1.3.0. 2.1.3.0.2.1.d--- ..0.2.1.....3.0. 2...0.3.1.3.a--. c---..1.3.1.3.0. 2.1.2.0.3.1.2.0. c---..1.......3. 0...2.1...3.0.2. 1...3.0.2.1.3.0. 2...1.3...0.2.1. 3...0.2.1....... .3.0...2.1....3. .1.....2....P... .3.0...2......1. .3..........0... .c---.a--.c---.. b---..d--.....1. 2...0.d---..1.2. a--...2...1...2. 0...3.1.2.b----. ..3.0.3.1.2.0.2. 0...d----...1.2. a--...3.1.2.b--. d--...0.2.1.d--. a---..2.1.3.0.c- --..1.3.0.3...0. c---..1.2...1.3. a---..2.1.3.0.c- ----..1.3.1.3.1. .c--..0.2.1.3.0. c---..0.2...1... 0...2.1...3.0.2. 1...3.0.2.1.3.0. 2...1.3...0.2.1. 3...0.2.1....... 3..0...2.1....3. .1.....2....Q... .3.0...2......1. .3.....0....R... 1.2.0.2.1.3..a-- ..2.0.2.1....... 3.0.3.1.2.1.d--- ..0.2.1......... 3.0.2.1...3.a--- ....2.0.3....... 1.3.0.2.1.3.a--. c---..0.2...0... d--...1...3.b--- ----..2.0.3.1.2. 0.3.1.3.0.2.1.d- --..0.2.1...3.1. 2.1.3.0.3.1.3.0. 2.1.2.0.3....b-- ....3.0.3.1.2.0. d---..1......... ............2... ..0.3.1..c--.... ..0......d--.... ....1.2.0.3.1.2. 0...3.1.2....... 1..2..0..d--..0. .3.1...2.b--.... 3..0...2.1..3... 1..2...0.3..1' },
  'general-levy-dubplate': { steps: 4, rapid: true, zigzag: true, storm: [252, 292], chart: '0...0...0...0... 0...0...0...0... 0...0...0...0... 0...0...0...0... 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 0..0..0.0..0..0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.0.0.000.0.0. 000.000.000.000. 000.000.000.000. 000.000.000.000. 000.000.000.000. 000.000.000.000. 000.000.000.000. 000.000.000.000. 000.000.000.000. 0...0...0...0... 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 000000000000000. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0. 0.0.0.0.0.0.0.0' },
  'co2': { steps: 4, chart: '0...P...1.3.0.2. ...a----...d--.. 1...2.0.3..b--.2 ........0....... 3...1.d---..0.2. ....a--.3..b--.. 2..a---.3..1...c --.........0..d- ----....b----.d- --..1.d--..a--.2 ..a--.3.1.3.0..c --..1.3.1..c--.0 .3...0.2..1..d-- ....Q...3.0.2..b ----.2..0....3.b --2.1.3.1..c--.0 .d---...0.3..b-- -..2.a------...3 ..0.c--.b--.3..a --2.0.3.1..d--.0 ..........2..... R...3.b-----..2. 0.c--.1.3.1.2..a --..2.1.3..a--.2 ..b---.....2.b-- ----..3..a--..c- --..1.3.0..c--.1 ..c----.1.2.0..3 ..0.3...P....3.a ---.....c---.b-- -..2.1.2..a---.d --.1..2...a---.. ..3.1...2..1.3.1 .3......0..2.1.d --..a--------..d ---.....0......c ----....1..d---- -----.0...2.1.3. 0...2...1.3..... ....1.3.0.2.0.2. ...a--..3.1.c--. ..0.3...1.2....0 .3.....1.c--.b-- -...2...1.3.0.c- --..a--.2.0.3..b --...d---.1...c- -.a----.2.1.c--a --..3.1.2..a--.c --..0.2.1.3.0..c --..0.3.1.3.0.c- -..0..2.1.3.1.c- -..0.3..b----..2 ..a--.3.1.2.1.3. .b---' },
  'diet-mountain-dew': { steps: 4, chart: '0.......3.0.2.1. 3.1.2.0.d--..... 1.3.0.......c--- ---..b--..3.0... 2.a--.c---..b--. P...0..2..1.d--. 0.2.1..3..1..... 2.0.3..b--...... 3.1.2.1.3.0.2.0. 3.1.2.........0. 3.b--.2..0..3.0. 2.1.3.0......... 2.0.2.1.3.1.2.0. 3.1.c--......... 1.3.0.2.0...3.1. 3..1....2.1..... 2.0.3...b----... c---..0..d--.... Q...2.0.3.b--... 2.1.3...R...3... .b----.c--..a--- ..2.1..3..0.c--. 0.2.1..3..1..... 2.0.3..b--...... .d---.b--.2.a--. c---..1.d--.0.2. 0.3.1..2..0..... 3.1.2..0........ 3.1.2.1.3.0.2.0. 3.1.3.0.2...0.2. 1.3.0.2.0.3..... 1..2.0.3..1.2.0. d--.1.2.a--.3.0. 2.1.3.0.2.0..... 3.1.2.0.3.1.2.0. 3.1...c--....... 0.2.1..d------.. 0.c---..b---.... .d--..0.2.b--... 2.1.3.0.3.1.2.1. .d---..a--...2.. 1...3..1..2.a--- ..2.0..3..1..... 2.0.d--...0..... .c---.a---...... d---..1.c--.0.3. 0.2.1..3..a--... 2..b--.2..1..... .d--.1.c---.b--. 3.1.2.0.3.1..2.. b---..d--...a--. c--.b------.3.0. d---..0.2.1.2.1. .d--..0...2..1.. d---........a--. c--.b------.d--- ---.a--.....2... .b---.c---..0.3. 1.2.0..3..1.c--. 0.3.1..2..b----- ..3.0..2........ 1.3.0.c-----.b-- ..3.0.d----.b--- ..2.a----.3..0.. 2..b---...2.0... 3.1.3.0.2.1.3... a--.c--.0..d--.. 1.2.0..3..0..... 2.1.d--...1.2.0. 3.b--.c--.0..d-- ..0.2..1..3.a--- ..2.0..d--.1.... 2.0.3..b--..c---' },
  'double-take': { steps: 2, chart: '0d----.. b--.2.a- .......d ---.a-.. 2......b --..3... 0...2... 1......2 0.3.0.20 2.13031. ...2120. 3a-.c-13 1.30202. b-302.02 ...b-.P. 0.2.1.20 313.1.20 31302.13 03120.2. b-..3.02 131.Q.02 131.3.03 13120.2b ---.R.1. 2...0213 02021302 0c-.1.c- ..P.3.0. 31203b-- .21302.. Q...2a-- ..3.0.c- b------- ---.3a-- --..2... 1...3..0 2.1.2.02 1303120. ...2031. R...a-.3 13021202 .1303120 ...2131. P...0.31 2131d-a- 2.Q.3.13 13020.2. b-....20 312.R.20 31303.12 13020.2. b--.P.0. 2...0213 02021302 0c-.1.c- 1.Q.0.21 30c-.b-- .30212.1 3...0c-- ..R.2.a- 2...0213 02021302 0d-.1.c- 0.P.1.2. 03a-.d-- .12130.. Q...0c-. b-2.0.c- a----.3. .0213... a--..... 2..0.20. ..3...1. ..3.a-.d -...1.21 302..... 1' },
  'die-for-you': { steps: 4, chart: '0...P...1...2... 0...Q...1...2.0. ......3...0..... ..c-........1.2. .02.1.302..13021 302.1.313...a--. 2.1.....R...0.21 3.1.2.03b-....2. ..0.3.1203..1.2a -.31d--.0.312..0 2.130.2...1.3..1 3021.d-...0....2 1.302...130c--.1 3.021...312a--.3 1.203...130c--.1 3.021...3120d-.1 2.031.202130d-.1 2..13..021.31..3 02120.302...1.30 21.d-.a--...d--. 1.2.1.21d-..0203 1.c---.a--..3..1 2.b---.20.3.0213 0..2b--.3.0.2..0 3.1.3.0d--..1202 1.3a--.3b-..2..0 2.1d-..02.1.3b-- .d-.0..21.2..... 031203021d--..1. 3.a--..3.1202.1. ..203b----.....2 0.313........0.2 031213021.20213. 0.2031203.1.213b ----..c---..0.31 c--.a---...21..3 1.30c--.021.d-.1 3.12a-..20312.03 1..20..31..20.31 3.02.0d---..1... 2.0.2.130.3.1203 1.3.1.21d-..02.0 3.1c--.02.1.31.3 0..c---.1.2.0..2 1.3.b-.d--..020d ----..13a-..c--. 1.3b-..c--..0313 0c-.12.a--.....3 1c----.b------.. .3..b--.2a-.d--. 0..2.b--..3...13 0c---.b-..2.0..3 1c-----.0..3..02 1d-.a--.21.30.20 3.1c--....130.21 31.30c--.b-..313 0.2.1.213.0.21.. 2...0.3.1.3.0..2 1.3a---.2.1.30.3 1c-.0..31.2.0.21 3.0.3.131.2.0212 0d-.1.302.1.2.a- ..30c---.03.0213 0c-.1...20..c--' },
  'no-lie': { steps: 4, chart: '0.3.1..302.1302. 0.313.1302.1.30. 2.1.d---..1.3.02 1.303.1213.02.03 1.312.03121303.. 1.212030.312031. 302.13.0213.0.21 30.21.3.0.213.12 02131.30.2..1.3. 1302031302121.3. 0..2b---...303.. 0.213.02130.2130 21.20.213.130..2 13.02.03...b---. .3..0.21.313.0.2 13.0d----..1203. 12.02.130.213..0 21.20.21...31.20 .2.12.03..1.3.02 13....1.3.0.2.0. 313.1.3120..202. 1.3.1.3.120.312. 0.3.1.302130.203 1.3.021.3.0.2.0. 2.131.3021.31.2. 02131...20.31.2. 0.3.1..2031..203 1.30213.0...202. 1.213.0c----..1. 312.031.2...0.2. 1.3.0..212131302 1.30203.1.2.021. ..302.1d---...0. 2.0.2131....2.03 1.2.03.03120.3.1 3.120.3.1...2... 02.13.0.2..1302. 0..21.3.0..3.120 21.30.31.2021.30 .21.3.1.d--.1203 1.20.31.2...0.30 .2.131.20..30212 .03120.31...3.13 .1302.1.c--.1.30 21.20.213.120.31 20212.03...13.02 .3..0.21.313.0.2 13.0d----..1203. 12.02.130.213..0 21.20.21...31.20 .2.12.03..1.3.02 13....1.3.0.2.0. 203.1.3120..203. 1.2.b--21303120. 2.1.3.120312.031 2..02.0.3.0.2.1. 2.131.3021.31.2. 02131...20.31.2. 1.2.b--2031..203 1.30212.0.3.121. 3.02131c----..03 120.213.1...2.0. 3.1.20.312131302 0.312.1.3.0.2.0. ..302.1d----..0. 2.0.2131....2.03 1.2.03.13130.2.0 2.120.3.1.2.1.3. 1.2.03.12.031.2. 0..31..21...2.0. 3.0.2b--3.021.3. 1..20..d----..0. 212.03..120.2.13 0.312..a----..3. 020.31.20.3.1.20 ..31213b----..2. 021.3.1302..121. 3.0.d---..1.212. 0.303.120312.031 2...0.3.1.2.0.2. 2.131.3021.31.2. 02131...20.31.2. 0.31d--0213..021 2.12031d---...1. 2.02130c----..0. 312.021.3...0.2. 1.3.0..213120302 1.30203.1...203. ..120.3b---...2. 0.2.0.31....2.03 1.2.03.13120.3.1 3.120.2.1...3.02 1' },
  'reflections': { steps: 2, chart: '0..31... 2..031.. 0..31... 2..031.. 2.....0. d-..a-c- ..1.20.d -.1.20.. 3..12.b- d--.12.. a--...20 d--..... 13.03.03 1.213.03 1..c--.0 2.13020. ...3130. 3b-.30c- ..12a-.d --....13 1.d-P.2a ---.2030 21c-a-20 .3b-c-.0 d-..1213 a---..Q. 12a-c-.b -.c-0d-. b--.d-.. a-..R.1d ----...0 .20....2 b-..P..0 c-.13.02 1...3.0. 2.1.3... 0...c-.0 21..3021 31.20203 .b--.... ..3.12b- 3..130.2 02020.31 .c--.... 03.02.03 1..20.31 3.02b-21 3.03021. ...3130. 3b-.30c- ..12a-.d -.....13 1.d-a-.c ---.0212 03a-c-02 .1d-a--. d---.120 d--.Q.2a -.c-.03b --..203. b-----.. 30c---.b ----...0 .20....2 a-..3..1 20d---.b ----..20 312031.2 ..0.3..0 .2....0d -13....a -2.a-213 ..1c--.a -2030.2b -3....1d -a---.2a ---..... 20.30213 .b-.c-.. 120302.1 3....0.3 12031... 302....1 c-....13 1.d-a-.c ---.0212 21c-a-20 .3b-c-.0 3b--.203 b--.R.0c -.a-.31c --..0d-. b-----.. d-.12.0d ----...1 203.P.2b -.d----- .1c---.a ---.2030 .3.1212a --..31.2 03.03120 ...20302 13.13021 c-.02.1. 3a--..3. ..1.2... 02.130.2 ...0...3 1.2.0..3 1.2.0... 3...1.20 3' },
  'sahiba': { steps: 4, chart: '0.......3....... 1.......2....... 0.......3.....1. 2.......0....... d---....1.2.0.3. 0...2...1.3.0.2. a----...3.1.2.0. 2..1..3.a--..... P...1...3.1.2..a ----....3.1.2.0. c---....1.3...0. ....2.1.3..0..2. 0.......3.1.2.0. 2.....1.3...Q... ......2.0.3.0.3. ......0.2...1... ........3.0.2.0. ....3.1.2...R... ......2.1.3.0.3. ....1.3.1...P... 1...2...0.3.0... 3..1..2......... 1.3.0...3.1.2... Q...3...a---..3. 1.2.0...3.1.2... 1..3...0.c---... ..1.3.1.2.0.d--- ..1.2.0.2...0.2. b------.c----... a--.R...b---...c ----.a----.d---. ....0.2.1....... d---...a--..2..b -----...3.1.2.0. 2...P...d----... ....1.2.0..3...b ---.........2... ....0.......3... 1.....2......... 0.....3......... 1.....2......... 0.....3......... 0..2..1.3....... 0..2..0.3....... 0..2..b--.d---.. 0.2.b-----...... 0..2..1.3....... 0..2..0.3....... a--3..b--.c---.. 0..c--------.... Q...d----....... 1..3..1.c---.... a--2..b--.d--.a- ---...d----..... b--d--1.c---.... a--2..1......... c--0..3.1..2..0. 2..1..d----..... a--.R...1.3.0..c ----....1.d---.a -----...c--b---. ...c--0.2.1..... P...0..c---....b ----....3.1.2.0. c---....b----... ....3.0.2..1..3. a---....2.0.3..b ----....2.1.2.0. 2...Q...3.1...2. ....0.3.1..2..0. c-------........ 1...3...0...2... 1.....3.0...2.1. 3...0.2.1...3.0' },
  'senorita': { steps: 2, chart: '03120312 031.2031 2.031.20 3.1...P. 0.2031.. 20..3.1. 203.12.0 3120312. 203.12.0 3120312. 03120... 31.21.3. 02a-31.2 1302130. Q.a-31.2 031203a- c--.02b- d--..12. 03.1.20. 312..0.2 .0d--..1 .20312.1 3020.2.1 3a--.202 1d----.0 ...203b- d---.b-. .2a-.203 0.c--.12 .1303120 31d-0..3 02b-.2.0 203....1 ...2130. c--..13a -2130.R. 13a-21.3 031203a- P.b-.2.1 3a--.2b- d--.1203 b--..30. 3b-..2a- -.30.21. c-a-31.2 030213b- Q.a-3b-2 030213a- c--..120 d--.12a- 30...c-. 131.20.3 120c-..1 31203020 d-12...1 3b--..30 .c-.a--. .....312 031202.. 13....R. ..2131.. 313...P. ..212031 3.120.Q. 13a-21.3 031203a- c-a-.2.1 3b--.2a- d--.13a- c--.13.0 2b-..2.a -.3a-.R. 1.c-13.0 312031d- P.3.1213 0312021. d--.1302 13..03b- 203120.3 1212030c --.1.d-. 031.203b -.d-.021 302.031. 3...0c-. .13..021 3.1.2a-. .d-..021 3.0..213 ...0213. ...1d-02 0.Q.03.. .12.0312 0312.1c- .0.203b- .30202.. 1.3.0.2. 1.302130 2.1.302. 1' },
  'starboy': { steps: 4, chart: '0.......3...1... 2...0.3...1.2... 0...3.1...2.0.3. 1...2.0...3.1.2. 0...3.1...2.0.3. .....1.3.a---... 2.0.3.1.2.0.3... 0.2.1.3.0.2.1.2. 0.3.1.3.0.2.1.c- -.0.d--...1.2.0. ..2.1.3.0.2.1.2. ..0.3.1..c--..a- -.3.1.2.a----... 2...1.3.0.2.1.3. 0.2.0.2.1.3.0.3. 1.2.1.2.0...3.1. 2.0.2.0.3.b--... 2.0.2.1.d-----.. 0.3..1.c----..1. 3.0..3..1.2.1.3. ..0.2.0.2.1.3.0. 2.1...2.0.3...1. 2.0...3.1..3.1.3 ..0...2.1..3..1. 3.0...2.1.d---.. 0.2...1.3..0..2. 1.3...0.2.1.3.1. 3.0...2.1..3..0. 2.1...3.0.d--... 1.2..b---...3.0. 2.0.3.b--...2.a- -.2.1.d--...0.2. ..0.3.1.2.0.3.0. ....2.1.2.0.3.a- -c--0.3.1.2.1.2. 0....3.1.c---... 0.3.b--...2.1.2. ....0.3.1.2.0.3. 0.2.0.2.1.3.0.3. 1.2.1.2.0...3.1. 2.0.2.0.3.b---.. 2.0.2.1.d-----.. 1.2.0.3.0.2.1.3. 1.2..0..3.1.3.1. ..0.2.0.2.1.3.0. 2.1...2.0.3...1. 2.0...3.1..3.1.3 ..0...2.1..3..1. 1.3...0.2.1.3.1. 3.0...2.1..3..0. 2.0...3.1..3..1. 2.0...3.1..2..0. 3.1...2.0.d--... 1.2...0.2.0.3.1. 2.0.3..b---...2. 1.3.0.2.b-----.. 3.0.2.1.3.0.2.0. 3.1.2.a---..d--- ..b--.c---...... 0.3.1.2.0..3..1. 2.0.3.1.2..0.d-- --..1.3.1.2.0.3. 1.2.0.2.1.3.0.3. 1.2.0..c---...1. 2.0.2.0.3.b---.. 2.0.2.1.d-----.. 0.3.1.2.0.3.1.3. ..0.3.1.2.0.3.1. ..0.2.0.2.1.3.0. 2.1...2.0.3...1. 2.0...3.1..3.1.3 ..0...2.1..3..1. 1.3...0.2.1.3.1. 3.0...2.1..3..0. 1.3...0.2.1.3.1. 3.0...2.1..3..0. 3.0...2.1.d---.. 0.2...1.3..0..2. 2.0...3.1..3.1.3 ..0...2.1..3..1. 3.0...2.1.d---.. 0.2...1.3..0..2. 0.2...0.3.1.2.1. 3.b--...2..0..3. ..1...3.1.d--... 0.2.....1' },
  'wine-pon-you': { steps: 4, chart: '0...3...1.....2. 0...3...1.....2. 0.......3...1.2. 0.3...1.2.....0. 3.......1...2.0. 2...1...3...0.2. 1.......3....... 0.......2....... 1.......d---..0. 3....b--.c--.... P...3...0.2.1.3. b--.2..a-----... Q.....a----...2. 1.3.0.2.0...3.1. 2.0...3.1.2.0.3. b--.d---.....1.c ---.b-------..2. a--..d------..1. 2...a--d---...1. ....2.1.d---..0. 2.1.2.1.3.0.2.1. d---.a------..2. 0.3.0.2.1.3.0.2. 1...3.1.2.a--... 2.0.3.1.3.0.2.1. 3.0.3.1.2....... R...3...1.2.1.3. 0.2.0.2.1....... 3.0.2...1.3.0.2. 1.3.0.2.1....... P...0...c----... 1...3.1.....3.1. 3.0.2.....1.2.1. 3.0.d--...1.2.0. 3.0.2.1.....2.1. 3.0.2.0.2.1.3.0. 3.b--2..0.3.0... 3.1.3.0.2.1.3.0. 2.1........2..0. .3.1....c---.... 0.2.0.3.1.2.0.2. 1.3.1.3.0.2.0.3. 0.2.0.3.1.2.0.2. 1.3.1.3.0.2.0.3. 1.2.0.3.0.2.1... 2.0.2.1.3...1... 3.0.3.0.2.0.3.1. 3.1.2.0.3.0..c-- ---.b---.d--..1. 2...0.3.1.3.0.3. 1.2.a-------..3. 1...2...a---..d- --..1.2.1.2.0.3. 1...2...a---..3. 1.2.0.3.1.3.0.2. 1....d--.a---... 2.0.3.1.3.0.2.1. 3.0.3.1.2....... Q...3...0.2.1.3. 0...2.0.3....... 1.3.....1.2.0.2. 1.3.0.3.1....... 2.0.....3.1.2... 0...3.1.2...1.3. 0.2...1.3.0.2.1. 3.1...3.0.2.1.3. 0.3.1...2.0.3.1. 2.0.3.1.3.0.2.1. 2.0.3.1.2.0.3... 0.2.b--...3.a--. 0.2.0.3.1.2.0.2. 1.3.1.3.0.2.0.3. b--.c-------...a ---..d------..0. 3...a------...2. b--...3.a---..2. 1.2.1.3.0.2.1.3. b--..c--....0.3. 1.2.0.3.1.2.0.3. 1....c------..1. 2.......0...3.1. 2.0.3.1.2.....0. 3.......1...2.0. 3.1...2.0...3.1. 2.......0' },
  'zara-zara': { steps: 4, chart: '0...3...1...2... 0...3...1...2... ....0.......3... 1...2.........0. .d--..1.2.1.3.0. ..2.b--.d-.a---. ..2.b-.d--..0.3. .b--------....2. 1...3.0.2.1.3... ..0.c--.1.c--.0. ..2.b------.3.b- ------........3. 1.2...0..d--..1. .d-.b--..c-.0..3 .b--..2.0.c--.0. d--.1.c--.0.3..a ---------.2.b--- .2.a-----.3..a-- ....P...1.3.0..2 ...b--...d--.a-. 2...1..3.0.d---- .1.c-----.1.d--- ....Q...2.1.3..0 ...c--..0.3..b-. c----...0.3.1... 2...0...3.1.2... 0...3...1.2.0... 3...1.........2. 1.3.1.2...0.3.0. ..c----.1...d--. ..0.d--.1...2..a ------------..2. 1...3..1.2..0... ..2..b-.d-----.. ..0.3.b--...3..a ------------..2. 1.3...0..c--..1. .d-.b--.2.0.2..1 .d--..0..c---.0. d----.a--.2.1..c ---------.0.d--- .0.c----..1.d--- ....R...1.3.0..2 ...b--...d--.a-. c-------.0.d---- .1.c----..1.d--- ....P...2.1.3..0 ...c--..0.3..b-. .2.0.3.1.3.1.2.0 .2.1.d--..1.2.0. 3.1.2.0.3.1.2.0. 3.1.3.1.2.0...3. 1...2..0.3..0..2 ..1.3.1.2.0.2.1. 3.0.2.1.2.0.3.1. 2.0.3...1.2.0.3. 1.2.0.3.1.3.0... 2.1.3.0.2..1.d-. .1.2.0..2.1.3.0. 3.0..2..0.3.1.2. ....0...3......a ---------..c---- .1.d-----.1.d--- ....Q...2.1..... 3..a--..2.1..d-. a----.......2... ..........b--..2 .a-.3.0....2.0' },
  'pal-pal': { steps: 4, chart: '0.............3. ........1.....2. ....0.........3. ....1.........2. ....0.........3. ....1.........2. ....0.........3. ..........1.2..a ----..d---..1..c ----..a---..3.1. 2...1.d---..1... 2.0.3.1...3.0.2. b---..d---..1..c ----...a---..... 3.0..c----..1.2. a--.3.1..d--0.2. b--.d---..1.2.0. 3.1.d--...1.2.0. 3.1.3.0.2...1.3. 0.2.1.3..0..2.0. 3.1.2.0.3...1..c ----..0..3..1.c- ----..0.3.1.2.0. 3.1.3.0..2.1..3. 1.2.0.3.0.2.0.c- --..1.2.1.3.0.3. 1.2.0...2.0.3.a- --..2.1.3.1.3.1. 3.a----.....2.1. ..3.0.2.1.3.0.3. 1.2.0.2.1.3.0..c --..1.2.0..d---. ..1.3.0.2.0.2... 0.3.1.2.0.2.0... 2.1.3.0.2.0.2.0. 3.1.2.0.2.0.2.1. d---..1.3.0.2... 1.3.1.2.0.2.0... 2.1.3.0.2.0.2.0. 3.b---..2.0.2.a- ----..d---..1.2. 0.3.1.c--.0.3.1. 2.0.3.a--.2.1.3. 0.2.1.3.0.3.1.2. a--.3.1.2.0.3..b ---...c--b----.. 3.0..d---...1.c- ----..0...3...1. c---..0...3.1.3. .1.2.a------..2. .1..3.a--.2...1. 3...1.2.0..2..1. 3...a----...2.1. 3.0.2.b--.2...0. 3..1..2...0..3.. 1.2.0.d--0..3... 1.2.1.3.0.2.0.3. 1...2.0...2..0.. .3..1.3...0.2... ..1.3.0.....P... 1...3.0......... ....2...1.3.0.2. ....1...3' },
  'badtameez-dil': { steps: 4, chart: '0.3.1.2.0.3.1... 2.0.3...1.2.0.3. 1...2...0...3... 1.......2.0.3... ....1...2...0... ....3...1.2.0.3. 1.........2.0.3. 0.3.1.2.0....... ....3..1.3..0.2. 1.3..0..2.1..... ........3.0..... ..2.1.3...0.2... 1..3.0.2.1....3. 1.2.1..3........ ........0.2.1.2. 0......3..1.2.0. 3.1.2.0.3.1..2.. 0.3............. 1.2..0..3.1.2... ........0.3.1.2. 0.3.........1.2. 0...3...1...2... ....0.......3.1. 2...0......3.... 1.2.....0..2..0. 3.0.c---..0..... ..3.1.2.......1. 3.........0.2.1. 3.....1.......2. ....0.3.......0. 2.....1.......2. 0...3..1....2.0. ..2.0.3.1.2.0.3. 1.2.0.3.0.2.1.3. 0.2.1.3.0.2.1.3. 0.2...1.3.0.2.1. 3.a-----..2...1. 2.1..3..0.3..1.. 2.0.2.1.3.1..2.1 ..3..0..2.1..2.. 1...3.1.3.0.2.1. 3.0.2.1.2.0.3... 1.3.0.2.0.2.1.3. 0.2..1..3.0.2.1. 3.a----...2...1. 3.0..2..1.2..1.3 .0..2.1...3...1. ..2.0.3.1.2..0.. 3...1.2.1.3..1.. 3.0.2...0..2.1.. 3...1.2.1.3..1.. 3.0.2...0..2.1.. 3......0.2.1.3.. 1..3.0.2..0..3.. 1..3..1.2.0.3.0. 3.1.2.0.2.1...3. 0.2.1.3.1.3.0.2. 1.2.0.3.1.3...0. 2.1.2.0.3.1...2. 0.2..1..3.0..2.. 0.2.1.3.1.3.0.2. 1.2.0.3.1.3...0. 2.0.d--.......1. ..3.0.3.......0. 2.....1.......3. 1...2.1.....3.0. ....2...0.2.0.3. 1.c---..0.3.1.2. 0.3.1.2.0.2...1. 3.0.2...1.3.0.2. 3.a-----..2...1. 2.1..3..0.3..1.. 2...0.3.1.3.a--. 2.1.3.0.2.1.3.0. 2.1.3.1.2.0.3... 1.2.0.3.1.2.0.3. 1.c--..0..3.1... 3.b---..2.0..2.. 0...3.1.3..0.3.. 1.2.0...2..0.d-- 1....3.1.2.0.2.. 1..3.0.2.b---... P...0...3.1.2.0. 3.1.3.0.3.1...3. 0.2.1.3.1.3.0.2. 1.2...0.3.1...2. ..0.d--.0....... 2.1.3.0.......3. ....1.........2. 1.........3.0.2. 1.3.0...2.1.3... ....0...2.1.3.0. 2.1.3.0.2.1.3... ....0...2.1.3.0. 2.1.3.0.2.....0. ......2.......1. ......3.......1. ......2.......0. 3.....1........2 ........0.....2. ........1.3.0.2. 1.3.0.2.1...3.0. 2.1.....3..0..c- ---........b--2. 1.3........a---- ..2.0...3..1..2. 1..........3.0.. 2..1...2...0.3.. 0...2.1.3...a--- ........2..0.3.b --..2.0.3.1..c-- 1.2.....0.3..1.. 2.0.3.1.d--1.3.. 0.2.1...2..0.3.. 1.....2.1.3..0.. 2..0.2..1..3..1. 3...0...3.1.2.0. 3.1...2.0.3...0. 0.2.1.3.1.3.0.2. 1.2...0.3.1...2. 1.2.0.3.0.3..1.. 2.0..3..1.2..0.. 0.2.1.3.1.3.0.2. 1.2...0.3.1...2. ..0.c--.1' },
  'baarish': { steps: 4, chart: '0.....3.1...2.0. 3.......1...2.0. 3.......1...c--. a--.c---------.b -----.d-----.... .......0........ ..2.....0.....2. 0.3.1.3.0....2.b ------........2. ..a---.d-------- ......0.3..0.c-- -.b--.d----..... P....2...0.3.b-- -.d----....0.c-- --........1.3.0. .2..1.....3.0..c --..Q....2..0.3. .1..2....a------ .d------...b--.. ..3.b----...R... 1.3.a--2..1.c--. 1...d-----..a--- -...c--.....1..d --..0...2.1.3... 0..c---..0..d--. ..1....d---.a--- ..3..1.c--.a---- ......3.1...2... 0...3.1.2.0.3... 1...2.0.3.1.2... 0.3.1.2.0.3.1... 2.....0.3.1.2... 0...3...1.2.0... 3...1.2.0.3.1... ....2...1.3.a--- .c-----...1.2.0. d--0.2.....1...d ---..0..2.1.3..a ------...3..0... 2.b---....3...b- --..3.0....d---. ....1.2...0.3.0. c--......1..2..0 .d---.....1.3.1. 3.0.2.....1.d--- -...a---..2.1.3. .1..2.0..2..b--. ...3........0... ....2......b---. ..2.a---..3.b--. 2.1.c--0..3.a--. P...b----...c--- -...a--....d---. ..1.c--.0.3.0... 2..a---..2..b--- -..3...b---.c--- ..1...d--.a---.. ....2.1.3...0... 2.1.3.0.2.1.3... 0...2.1.3.0.2... 1.3.0.2.1...3... 0.....2.1.3.0... 0...3...1.2.0... 3...1.2.0.3.1... ..3..b----...c-- -....a--.d---.b- ----.c--..b---.. 3..0.c--------.b ----------.c--.a --..2.1.....3.b- --..Q......0.2.b ---....3..0.3.1. c---..0....3..b- --..2....0..3..b ---...2..a--2.0. d--...1.2...0..d ----.....1.3..b- --..R...0.3.1.c- -..1.2..0.3..b-- --..2..0.c------ ----....a------- ---------------- ..........3.1..2 ..1.c---..1.d--. 0.3.a--2..1.c--- -...a----...d--- -...b--d-------. ..1.c--.0.3.1... 2..a---..2..a--- -......d---.b--- ..3..1.c--..0.2. ...b----....3..b ----..2.....0.2. ...b---..3..0.3. ...1....2...0.3. ....a--c--.b---- ---...d--...0.2. 1...d--.a------- -----...c---.... ....1.......3... ....2......b---. ..2.a---..3.b--. 0.3.a--2..1.c--- -...a----...d--- -...b--2' },
  'baarishein': { steps: 4, chart: '0.......3...1... 2.......0...3... 1.......2...0... 3.........1.2..a ---.......2.0... d---........1.3. 0.c--.0...2.1..d -------...a----. c--.......1.c--- -----......1..3. ..a----.2.0...3. b-------------.. 2.......0...3... 1..c---.0.3.1.2. 0.d---..0.2..... 1.3.a------....c --.a--.d--.b---- ....3.1.2.1..2.. 0.3.1.2...0.2... 1.3.a------....2 .0.d--.b--.d---- --.........0..2. 1.d---...1....2. 0.d---.1.2....0. d--...b----.3.0. c-------..0...2. b--...3.0.2...0. 3.1.2.1.3.....0. 3.....0.2..b--.d -------.0...2... 0.......3...1... 2.......0...3... ..1.....3.....0. ....2.....1..... 3.....0.....2... ..1.....3.....0. ....2.........1. 3.0..2...1..3.0. .c--.1...d---... ....0.........2. 1..3....0.2.1.3. a---.2..0....... 3...1.....2..... 0...c---..1.3.0. ..3.1.2..0...3.0 .3.1..c-----..0. ....2..1....3.1. 2.0.3.1.c---.... 0.2.1.3.a------- ---.........2... 0..2.1..3.0..c-- ..1...3.0......3 .b------...2..a- -.......3...0.3. .1..c----.a--... .2.1..3..a--...2 ....a--.2.b---.. .d----.b--.c---- -........0...... 3...1...2....... 0...3...1....... 2.......0' },
  'bekhayali': { steps: 4, chart: '0.......3...1... 2.......0.3.1... 2...0...3...1.2. 0...3.1.2....... 0........d------ -...b-------.... .c--------...b-- --......c------- --..a--------... .d--------...b-- -.......P...a--- --.d----..b---.. .c--..0......d-- --.......a--..c- --..b--.d-----.. a--...c---..Q... 3.b---..c--..1.. ....2...0.3..... .b---..c--..0... ..2.1.3.0...2.b- -...3...b----... .c--...a---.d--- --......R...3.1. 2...0...3.b--... 2.1.3.0.2..1.d-- --.a----....2.0. 2.1.3...1.2..0.. 3...1.2.0.3..b-- -----.d--------- -----------.a--- ...c------------ -...1.d--------- ---------------- ---------------- -----...P...c--- --..b---..d---.. .a--.d----...b-- -.......c---..a- --.d---.a-----.. c--...b---...d-- ..a---...c--..b- --...c--......1. 2.0.3.....0..d-- -.b--...2.0.3.1. .....c--..0..... .d---.b---..c--- --------..1..d-- ---------------- ------.a----.d-- -.b----...2.0.3. ....a--...2.b--- -...2.1.3....a-- -..2..1.2...1.3. .a------....2..0 .2.1....3.....a- --..c----...1.3. 0.2.a--d--...... 1.2.0.3...a---.d --......1....... ...c------------ ---...1.3.0.c--b ------------.d-- ---...1...3.0..2 ..1...3.0.2...1. ..3.0.2..1..3.a- -.c---....0.c--0 ..3....b---...2. 1.3.0.2..1.d---. a--.c----------- -.b-------..3.1. c-------.a------ -.c-----------.. ...b------------ ----------.d---- --..0.2.1...3.0. 2.1.3...0.2.1.3. 0...2.1.3.0.2... 1.3.0.2.1....... .2.a----..3...1. 3.0.2.0.3.1.3.1. 2.1.3.b---..c--- --.a----......3. 1.2.0.2.1.3.1.2. 0.3.1.d---..0.c- -.a---.d----..b- ---.c---...a--.. Q...0..c----...1 ..c---..a---.d-- -...b---...c--.. a---...d---.b--- ...c------------ -----------...0. 2...1..3....0..3 .1.c------..0.2. ..0.d--...0...2. 1...3.0.....R... ..0.2..b--d--... P...3.a--...3.1. 2.a--...3.1.2.a- -...2.1.3.0...2. .b---.d--...0.2. 1.c--....b----.. ....3..a--....3. 0...2.b--...2.0. 3.a--...3.1.2.a- -...2.1.3.a--... .d---.b--...Q... 0.c--....b--..d- ------.a----.... 2........a--.d-- ---......0..2.b- ----......2.a--. ..d----...b----- --....2....a---- -.d--...0...2... b---.d----.a---- ...c---...b----. ..c---....a---.. .d---...0.c---.b ----.....d--...1 .d---..0.c----.. 0.3.0...c--....b ---....c---...a- --...3...0..d--- -.b------....... ....2...0...3... 1' },
  'chidiya': { steps: 4, chart: '0.......3.....1. ....2.......0... ....3.....1..... 2.......P.....d- ------...0..c--- -...1..d-----.a- --....2.b----... 3.a-------.c---. .0.c------..a--- ----------...... ..3.1..d--...b-- -----...2..a---- ....Q.....b----. ..2....a------.. 3.b------.c----. .0.c-------...b- -------..d----.. ....0.2....1..c- ---...0......... d--1.2..0.d--.b- -----.......3..0 .2.a--..2..1.d-- -.......0..d--.. 1.c--.b--....... d-----..1.d----- -----...0.c----. ...1..d--------- --..0..c----...1 ..d------.a--... 2.b--------...d- -a------.d---.b- ------....2..a-- ------.....d---. ...1..c------.a- --.....d----...1 ..c------.a---.. 3..a-----.....c- ------..1....... 2.......1.....2. 0..3....1.2.1.3. ......0.3.1.2... 0.3.1...2.0.3.1. 2........1..3.0. 2.......R....... ................ ................ ........3....... 1.......2....... ........0....... 3.......1....... 2.......1.d----- -...1.c--.1.3.a- -.......P...1.d- -.1.2.a--...3.b- --......2.a---.. 3.b--.c--...0.3. 0.......2.1.3.0. 3.b-----....3.1. ....2.0...3.b--. ..3.0.2.1.3...1. 2.0.2.b--------. d-----..1.....2. 0.3.1.d---.b---. ..c---.a----..2. 0.3.0.3.b------. c-----------.... ....0.3.1.2.1.3. 0.3.b----..c---- ..1.c---..0.d--. ..1.3.0.2....... ..0.2.1.3.0...3. 1.3.a---..3.1.2. 0.3..b--..2.1.3. 0.d--------..... ..1.c---..0.3.1. 2.1.2.0.3.1...3. 0.2.0..d-------. b-----..3.0...2. 0.3.1.3.b--...3. ..a---.c----..0. 2.1.3.1.c------- ..a--------..... ....3....b------ -------.d--.a--- -...c---..b----. d----...Q...3.1. 2...0....d---... 1.2.a---....d--. ..0.c---..0..... d-------....1..c -----...a------. d-------..b----- -...c--...0..d-- --....1.2...0..d ----........1... ....2...0...3.1. 2...0...3...1... 2...0...3...1... 2...0...3...1... 2...0...3...1... 2.......0....... ..3.b--.c--.a--- ..2.1.3.a------- ..2.b---.d------ ..a---.c---..... ..1.d--.a--.c--- ..1.d--.a--.c--- ..1.3.1.c----... 0..d-----....b-- ....2.1.2.1.d--- ---...0.2.1.d--- ..0.3.1.2.1.d--- ..........0.2.1. 2...1.3.0.3.b--- -...2.1.2.1.d--- ..0.3.1.2.b---.. 3.1.......2.a--- ..3.1.3.0.3.1.2. 1.3...1.2.0.2..b -------.d-----.. 1.2...0.2.1.3.b- --.d---...a---.c ----..0.2.1.2.1. d------.a------- ----..2......... 0.3.1..d---.a--- -...3.1...2.1... 2.0.3.1.2.0.2.1. 3..1..3....1.... 2.0.3.1.2.a--... d--...1......... R...1.3.0.2..b-- -...3.1.....2.0. 3.0.3.1.2.1.c--- -...0.3.0.3.1.2. 0.2.1.d--b------ ..........3.0.2. 1...d---..1.c--- ..0.3.1.2.1.c--- -...0.3.1.3.b--- --........c----- -..a------..3.a- --....d-------.b ---------------- --' },
  'lovesong': { steps: 2, chart: '0.3..1.. 2.0..3.. 1.2..... 0.3..... 1.2..... 0...3... 1.2..... 0.3..1.. 2.0..3.. 1...2... 0.3.1..2 ....P..3 ...a---. .2..1... 3.0.2..1 ....Q..a --..c--. b-.2.0.. 3.0.2..1 ....R..a --.d-..1 .c--.... 0.3.1.2. ...b-..d -.a-c-.. b-2..0.. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. ..P.1..d --.a---- -.Q.0... 3.1.2.0. ..R.1..d --..b--. 3..a---. ..2.1.3. ....P..c --.a---. .d--..1. 3.1.2.0. ..Q.1..d --..a--. 3..b--.. 2.R.3.1. ..c-1..3 ...a---- --..c-.b -....c-- ..a-.d-- .b-c---- --..P..d -.b-..2. 0.d-.b-d -.a-..c- ....Q..c -.a-c--- ....b-.d -..a--.. R.1.3... 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 3.1.2.0. 2......a -.P.b--. ...d-a-- -.Q.1.3. 0.2.1.3. ..a-.2.b -.c-a--. d-..R.2. 1.3....0 .d-.b--. ...d-... 0.P.1.3. 0.2.1.3. ..a-c-.b --..d-.. b-.c--.. ..0.3.1. ..c-.0.d --.b---- --..Q..a -.d-a--- ..c-.b-- .d-.a--- ....R..b -.c-a--- ..2..b-d -.a-.c-. b--.P..b -.a-c--- ....b-.d --..Q... 2.1.3.0. 2.1.3.0. ..R.1... 3.1.2.0. 3.1.2.0. 3.0.2.1. P.0.2.1. 3.0.2.1. Q.0.2.1. 3.0.2.1. R.0...3. 1.2.0.3. P.....2. 3.0.2.1. Q.0.2.1. 0.2.1.3. ..a-.2.b --.c---- --..0..d -.a-c--- ..a-.d-b -c-a---- --...d-- .b-c-a-- ..R.b-.d -.b-.d-- --..b-.. .d-.a-.c -------- .0..P.a- .c-----. ...0..d- ..b----. ....c-.0 ..3...a- -...c--. ..1.3... 0.....2. 1.3.0... 2.1.3... 0.2.1... ..3...0. 2.1.3..0 ....2.1. 3.0.2... 1...3... 0.2' },
  'paaro': { steps: 4, chart: '0.......3....... ..1.....2...0... ....3...1....... 2...0.....3..... 1...2...0....d-- ....1.c--....... 0.3.1.2....a--.. ....3.1.2.0..... 3...1...P....0.. ....3...b--..... ..2.1.3.0....... ..2.....1...3... 0...2...1...3... 0.2.....1...3... ....0...2...1... 3.0.....2...a--- ..........3.1.2. ....0...3...Q... c---..0.3.a--... ....2...1...2.a- ---.....3.1..c-- ----........1..3 .0..2.1.3.a--... ....2.....1.3.1. 2.0.3.1.2.0.3.1. 2.0..d--..0.2.1. 2.0.3.1..c--..0. 3.0.2.....1.3.1. ....2.0..2.0..3. 1.2.0.3...1.2.1. c--.0.3.0.2.0.3. 1.2.0.......3... ..1.....3.a----. 2.......1.....3. 0.3...b--------- --......2......b --..2.0..d--...0 ..3.1..d--...... 1..c-..0..2..... b-.d-..b--...... d---..0.2.0..... 3.1.c--.1.3....a -----.2.0.2...1. 3.1.2.0.3.1.3.0. 2.0.3.1.2.0.3.1. 2...a--.....3.1. 2...0.3..a--..2. 1.2.0.....3.1.3. 0.2.1.3..a--..2. 0..d-...1.2.0.3. ..0.2.1.2...0.3. 1.2.a-.3........ 1.2.0.3.1.2.0.3. 1.2.0.3.1.....2. 0.3.1.2.0.3.1.2. 0.3.1.2.0...3... ........1...2... 0...3...1...2... 0...3.......1... 2...0...3....0.. ....2.....1.2' },
  'rakhlo-tum-chupake': { steps: 4, chart: '0...3.......1... ....2.......0.3. ....1...2.....0. ....3...1...2.1. ....3...0...2... 1.3.0.2.1...3... 0.2.1...3.b-..c- --..P...3....... 1...2.0.3...1.3. 0.2.1.3..1..2.0. 2...1.3.0...2.0. d--.b--..2.b--.. d--.0.3.1...2.0. ...2.b--....3.1. 3...0.2.1...2.0. .d---.1..3..0.2. ..0.2.1.3...0.2. 0...3.1..3..a--. c--...1.3.1.2.0. 2.0.d--..1..3... a-..3.b----...2. ..0.3.1...2.0.2. 1.3.0....3..1... Q...1.3.0.2.1.3. 1.2...0..2..1..3 ..0.2.1.3..a-.c- -.0..d-..1..2.0. c-..1.3..0.3.1.. ....3...0...2... 1.3.0.2.1...3... 0.2.1...3...R... 2.1.3...0...2... ....0.2..1..3.0. ..2.1.3..0.3.b-. 2...0.3..b-.c--. ..0.d--...1.2.0. d---..1.2...0.3. 1...3.0..2.0.d-. ..1.2.0.3.b-.... 2.0.3.1..2.0..d- ---...b--------- ---.d--..a---... .....d---------- --...b--..c-.... ..0.3...1...2... 0.3.1.2.0...3... 1.2.0...3...P... 2.0.3.1.2...0... 3.........1...2. 0.2.....1.3.0.2. .1.3..0..2...... ..0.....3....... 1...2' },
};

/* ==================== 12. INPUT AND START UP ==================== */

pen.canvas.addEventListener('pointerdown', event => {
  const x = event.clientX - pen.canvas.getBoundingClientRect().left;
  press(Math.min(LANES - 1, Math.max(0, Math.floor(x / view.lane))), event.pointerId);
});
addEventListener('pointerup', event => release(event.pointerId));
addEventListener('pointercancel', event => release(event.pointerId));

addEventListener('keydown', event => {
  if (event.code === 'Escape' && !event.repeat) state.screen === 'paused' ? askToResume() : pauseRound();
  const lane = LANE_KEYS.indexOf(event.code);
  if (lane >= 0 && !event.repeat) press(lane, event.code);
});
addEventListener('keyup', event => release(event.code));

$('replay').addEventListener('click', () => playSong(state.song));
$('change').addEventListener('click', showTitle);
$('next').addEventListener('click', () => playSong(SONGS[(SONGS.indexOf(state.song) + 1) % SONGS.length]));
$('own-song').addEventListener('change', event => {
  addOwnSongs([...event.target.files]);
  event.target.value = '';                                  // lets the same file be chosen again
});
$('pause').addEventListener('click', pauseRound);
$('leave').addEventListener('click', showTitle);
$('load-cancel').addEventListener('click', showTitle);
$('resume').addEventListener('click', askToResume);
for (const button of document.querySelectorAll('.sound')) button.addEventListener('click', () => setMuted(!muted));
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRound(); });
addEventListener('resize', resizeCanvases);

setMuted(storage.get('muted') === 'yes');
resizeCanvases();
showTitle();
listSavedSongs();
requestAnimationFrame(frame);
