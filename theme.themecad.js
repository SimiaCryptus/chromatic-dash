export default {
  project: 'Chromatic Dash',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute', 'class'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `space oklab
units none deg
gamut srgb

var canvasL     = 0.24  locked
var canvasC     = 0.08  locked
var canvasH     = 265   locked
var brandL      = 0.78  locked
var brandC      = 0.16  locked
var brandH      = 288   locked
var stepL       = 0.06  locked
var hoverStepL  = 0.06  locked
var textL       = 0.94  locked
var mutedL      = 0.80  locked
var borderL     = 0.68  locked
var focalL      = 0.93  locked
var onAccentL   = 0.16  locked
var accentC     = 0.16  locked
var blockC      = 0.15  locked

# orientation references (not exported)
point readingGray at oklch(86% 0.04 265)   orientation
point dangerRef   at oklch(78% 0.16 25)    orientation
point warningRef  at oklch(80% 0.15 85)    orientation
point successRef  at oklch(80% 0.15 148)   orientation

# primary tokens (derived so perceptual contrast + gamut hold along transitions)
point canvas      at oklch(24% 0.08 265)   derived
point brand       at oklch(78% 0.16 288)   derived

# derived UI tokens (chromatic analogous surface ramp + tinted ink + colorful borders)
point surface1    at oklch(30% 0.08 275)   derived
point surface2    at oklch(36% 0.08 285)   derived
point text        at oklch(94% 0.04 265)   derived
point textMuted   at oklch(80% 0.04 265)   derived
point border      at oklch(68% 0.11 288)   derived
point brandHover  at oklch(84% 0.14 288)   derived
point onAccent    at oklch(16% 0.03 265)   derived
point link        at oklch(78% 0.16 288)   derived

# derived game spectrum tokens
point accent      at oklch(78% 0.16 103)   derived
point player      at oklch(93% 0.10 288)   derived
point trail       at oklch(93% 0.09 103)   derived
point block1      at oklch(78% 0.15 318)   derived
point block2      at oklch(78% 0.15 18)    derived
point block3      at oklch(78% 0.15 78)    derived
point block4      at oklch(78% 0.15 138)   derived
point block5      at oklch(78% 0.15 198)   derived
point block6      at oklch(78% 0.15 258)   derived
point pad         at oklch(78% 0.15 63)    derived
point portal      at oklch(78% 0.15 153)   derived
point warning     at oklch(78% 0.15 85)    derived
point danger      at oklch(78% 0.16 25)    derived
point success     at oklch(78% 0.15 148)   derived

# anchor targets (soft in L so contrast wins over mid-gray saddles; strong in C/H to stay vivid)
L canvas = canvasL weight 0.6
C canvas = canvasC weight 6
H canvas = canvasH weight 5
L brand  = brandL  weight 0.6
C brand  = brandC  weight 4
H brand  = brandH  weight 5

# strict sRGB gamut enforcement on all exported tokens
gamut canvas     <= 0 weight 30
gamut brand      <= 0 weight 30
gamut surface1   <= 0 weight 30
gamut surface2   <= 0 weight 30
gamut text       <= 0 weight 30
gamut textMuted  <= 0 weight 30
gamut border     <= 0 weight 30
gamut brandHover <= 0 weight 30
gamut onAccent   <= 0 weight 30
gamut link       <= 0 weight 30
gamut accent     <= 0 weight 30
gamut player     <= 0 weight 30
gamut trail      <= 0 weight 30
gamut block1     <= 0 weight 30
gamut block2     <= 0 weight 30
gamut block3     <= 0 weight 30
gamut block4     <= 0 weight 30
gamut block5     <= 0 weight 30
gamut block6     <= 0 weight 30
gamut pad        <= 0 weight 30
gamut portal     <= 0 weight 30
gamut warning    <= 0 weight 30
gamut danger     <= 0 weight 30
gamut success    <= 0 weight 30

# chromatic surface ramp (analogous hue rotation + minimum separation so surfaces never collapse)
dL canvas surface1   = stepL weight 2.5
dL surface1 surface2 = stepL weight 2.5
distance canvas surface1   >= 0.05 weight 5
distance surface1 surface2 >= 0.05 weight 5
dH canvas surface1   = 10 weight 0.6
dH surface1 surface2 = 10 weight 0.6
lock C canvas surface1 surface2 weight 1.2

# reading family (tinted chromatic ink with strong contrast against canvas AND elevated surfaces)
lock H readingGray text textMuted
lock C readingGray text textMuted weight 1.5
L text = textL weight 0.3
L textMuted = mutedL weight 0.3
contrast text canvas        >= 7   weight 5
contrast text surface1      >= 5.5 weight 4
contrast text surface2      >= 4.5 weight 4
contrast textMuted canvas   >= 4.5 weight 4
contrast textMuted surface1 >= 4   weight 3
contrast textMuted surface2 >= 3.5 weight 3

# colorful borders aligned to brand hue
lock H brand border weight 1.5
C border = 0.11 weight 1.5
L border = borderL weight 0.3
contrast border canvas >= 3 weight 3

# brand, brandHover, onAccent, link, accent
contrast brand canvas >= 4.5 weight 4

lock H brand brandHover weight 2
dL brand brandHover = hoverStepL weight 1.2
C brandHover = 0.14 weight 1.2
contrast brandHover canvas >= 4.5 weight 4

lock H readingGray onAccent weight 0.5
C onAccent = 0.025 weight 1.5
L onAccent = onAccentL weight 0.4
contrast onAccent brand  >= 4.5 weight 5
contrast onAccent accent >= 4.5 weight 4

lock H brand link
lock L brand link weight 0.5
lock C brand link weight 0.5
contrast link canvas   >= 4.5 weight 4
contrast link surface1 >= 4   weight 3

dH brand accent = 175
lock L brand accent weight 0.5
C accent = accentC weight 2
contrast accent canvas >= 4.5 weight 4

# focal entities (vivid glowing player icon & trail)
lock H brand player
L player = focalL weight 0.3
C player = 0.10 weight 1.5
contrast player canvas >= 7 weight 5

lock H accent trail
L trail = focalL weight 0.3
C trail = 0.09 weight 1.5
contrast trail canvas >= 7 weight 5

# block chord (6-color hexagonal harmonic spectrum distributed every 60° around brand)
dH brand block1 = 30
dH brand block2 = 90
dH brand block3 = 150
dH brand block4 = -150
dH brand block5 = -90
dH brand block6 = -30
lock L brand block1 weight 0.5
lock L brand block2 weight 0.5
lock L brand block3 weight 0.5
lock L brand block4 weight 0.5
lock L brand block5 weight 0.5
lock L brand block6 weight 0.5
C block1 = blockC weight 2
C block2 = blockC weight 2
C block3 = blockC weight 2
C block4 = blockC weight 2
C block5 = blockC weight 2
C block6 = blockC weight 2
contrast block1 canvas >= 4.5 weight 4
contrast block2 canvas >= 4.5 weight 4
contrast block3 canvas >= 4.5 weight 4
contrast block4 canvas >= 4.5 weight 4
contrast block5 canvas >= 4.5 weight 4
contrast block6 canvas >= 4.5 weight 4

# special mechanic indicators (jump pads/orbs & mode/gravity portals)
dH brand pad    = 135
dH brand portal = -135
lock L brand pad    weight 0.5
lock L brand portal weight 0.5
C pad    = blockC weight 2
C portal = blockC weight 2
contrast pad    canvas >= 4.5 weight 4
contrast portal canvas >= 4.5 weight 4

# semantic status (warnings, spikes/saws, checkpoints/clear)
lock H warningRef warning
lock L brand warning weight 0.5
C warning = 0.15 weight 2
contrast warning canvas >= 4.5 weight 4

lock H dangerRef danger
lock L brand danger weight 0.5
C danger = 0.16 weight 2
contrast danger canvas >= 4.5 weight 4

lock H successRef success
lock L brand success weight 0.5
C success = 0.15 weight 2
contrast success canvas >= 4.5 weight 4

# ---- 8 Canonical Core themes + 3 Tier C signature themes ------------------

theme mainMenu {
  # Main Menu (Default Dark): deep cosmic indigo canvas, luminous violet-indigo brand, lime-gold accent
  var canvasL = 0.24
  var canvasC = 0.08
  var canvasH = 265
  var brandL  = 0.78
  var brandC  = 0.16
  var brandH  = 288
  canvas      at oklch(24% 0.08 265)
  brand       at oklch(78% 0.16 288)
  readingGray at oklch(88% 0.035 260)
  surface1    at oklch(30% 0.08 275)
  surface2    at oklch(36% 0.08 285)
  text        at oklch(95% 0.035 260)
  textMuted   at oklch(81% 0.035 260)
  border      at oklch(68% 0.11 288)
  brandHover  at oklch(84% 0.14 288)
  onAccent    at oklch(16% 0.025 260)
  link        at oklch(78% 0.16 288)
  accent      at oklch(78% 0.16 103)
  player      at oklch(93% 0.10 288)
  trail       at oklch(93% 0.09 103)
  block1      at oklch(78% 0.15 318)
  block2      at oklch(78% 0.15 18)
  block3      at oklch(78% 0.15 78)
  block4      at oklch(78% 0.15 138)
  block5      at oklch(78% 0.15 198)
  block6      at oklch(78% 0.15 258)
  pad         at oklch(78% 0.15 63)
  portal      at oklch(78% 0.15 153)
}

theme newGame {
  # New Game (Default Light): crisp daylight periwinkle canvas, deep royal indigo brand & jewel blocks
  var canvasL    = 0.90
  var canvasC    = 0.055
  var canvasH    = 248
  var brandL     = 0.40
  var brandC     = 0.17
  var brandH     = 272
  var stepL      = -0.055
  var hoverStepL = -0.055
  var textL      = 0.18
  var mutedL     = 0.36
  var borderL    = 0.46
  var focalL     = 0.20
  var onAccentL  = 0.97
  canvas      at oklch(90% 0.055 248)
  brand       at oklch(40% 0.17 272)
  readingGray at oklch(24% 0.04 260)
  warningRef  at oklch(42% 0.13 70)
  dangerRef   at oklch(42% 0.16 25)
  successRef  at oklch(42% 0.14 148)
  surface1    at oklch(84.5% 0.055 258)
  surface2    at oklch(79% 0.055 268)
  text        at oklch(18% 0.04 260)
  textMuted   at oklch(36% 0.04 260)
  border      at oklch(46% 0.11 272)
  brandHover  at oklch(34.5% 0.14 272)
  onAccent    at oklch(97% 0.02 260)
  link        at oklch(40% 0.17 272)
  accent      at oklch(40% 0.14 87)
  player      at oklch(20% 0.10 272)
  trail       at oklch(20% 0.09 87)
  block1      at oklch(40% 0.15 302)
  block2      at oklch(40% 0.15 2)
  block3      at oklch(40% 0.14 62)
  block4      at oklch(40% 0.14 122)
  block5      at oklch(40% 0.14 182)
  block6      at oklch(40% 0.15 242)
  pad         at oklch(40% 0.14 47)
  portal      at oklch(40% 0.14 137)
  warning     at oklch(40% 0.13 70)
  danger      at oklch(40% 0.16 25)
  success     at oklch(40% 0.14 148)
}

theme synthwave {
  # Ultraviolet Arcade: lush violet canvas, hot magenta-coral brand, electric cyan-mint accent
  var canvasL = 0.27
  var canvasC = 0.13
  var canvasH = 305
  var brandL  = 0.80
  var brandC  = 0.17
  var brandH  = 340
  canvas      at oklch(27% 0.13 305)
  brand       at oklch(80% 0.17 340)
  readingGray at oklch(86% 0.04 315)
  surface1    at oklch(33% 0.13 315)
  surface2    at oklch(39% 0.13 325)
  text        at oklch(94% 0.04 315)
  textMuted   at oklch(80% 0.04 315)
  border      at oklch(68% 0.11 340)
  brandHover  at oklch(86% 0.14 340)
  onAccent    at oklch(16% 0.025 315)
  link        at oklch(80% 0.17 340)
  accent      at oklch(80% 0.16 155)
  player      at oklch(93% 0.10 340)
  trail       at oklch(93% 0.09 155)
  block1      at oklch(80% 0.15 10)
  block2      at oklch(80% 0.15 70)
  block3      at oklch(80% 0.15 130)
  block4      at oklch(80% 0.15 190)
  block5      at oklch(80% 0.15 250)
  block6      at oklch(80% 0.15 310)
  pad         at oklch(80% 0.15 115)
  portal      at oklch(80% 0.15 205)
}

theme hydroZone {
  # Electric Cobalt: saturated royal ultramarine canvas, blazing marigold brand, aqua accents
  var canvasL = 0.28
  var canvasC = 0.135
  var canvasH = 262
  var brandL  = 0.82
  var brandC  = 0.16
  var brandH  = 78
  canvas      at oklch(28% 0.135 262)
  brand       at oklch(82% 0.16 78)
  readingGray at oklch(88% 0.04 220)
  surface1    at oklch(34% 0.135 272)
  surface2    at oklch(40% 0.135 282)
  text        at oklch(95% 0.04 220)
  textMuted   at oklch(82% 0.04 220)
  border      at oklch(70% 0.11 78)
  brandHover  at oklch(88% 0.14 78)
  onAccent    at oklch(16% 0.025 220)
  link        at oklch(82% 0.16 78)
  accent      at oklch(82% 0.15 253)
  player      at oklch(93% 0.10 78)
  trail       at oklch(93% 0.09 253)
  block1      at oklch(82% 0.15 108)
  block2      at oklch(82% 0.15 168)
  block3      at oklch(82% 0.15 228)
  block4      at oklch(82% 0.15 288)
  block5      at oklch(82% 0.15 348)
  block6      at oklch(82% 0.15 48)
  pad         at oklch(82% 0.15 213)
  portal      at oklch(82% 0.15 303)
}

theme jungleBiome {
  # Emerald Canopy: rich jade-emerald canvas, electric lime brand, orchid-violet accents
  var canvasL = 0.27
  var canvasC = 0.075
  var canvasH = 165
  var brandL  = 0.82
  var brandC  = 0.16
  var brandH  = 128
  canvas      at oklch(27% 0.075 165)
  brand       at oklch(82% 0.16 128)
  readingGray at oklch(88% 0.04 145)
  surface1    at oklch(33% 0.075 175)
  surface2    at oklch(39% 0.075 185)
  text        at oklch(95% 0.04 145)
  textMuted   at oklch(82% 0.04 145)
  border      at oklch(70% 0.11 128)
  brandHover  at oklch(88% 0.14 128)
  onAccent    at oklch(16% 0.025 145)
  link        at oklch(82% 0.16 128)
  accent      at oklch(82% 0.15 303)
  player      at oklch(93% 0.10 128)
  trail       at oklch(93% 0.09 303)
  block1      at oklch(82% 0.15 158)
  block2      at oklch(82% 0.15 218)
  block3      at oklch(82% 0.15 278)
  block4      at oklch(82% 0.15 338)
  block5      at oklch(82% 0.15 38)
  block6      at oklch(82% 0.15 98)
  pad         at oklch(82% 0.15 263)
  portal      at oklch(82% 0.15 353)
}

theme questLog {
  # Sunlit Marigold Pop: vibrant mango-apricot canvas, deep royal cobalt brand & jewel blocks
  var canvasL    = 0.87
  var canvasC    = 0.11
  var canvasH    = 76
  var brandL     = 0.42
  var brandC     = 0.17
  var brandH     = 264
  var stepL      = -0.055
  var hoverStepL = -0.055
  var textL      = 0.20
  var mutedL     = 0.36
  var borderL    = 0.46
  var focalL     = 0.22
  var onAccentL  = 0.97
  canvas      at oklch(87% 0.11 76)
  brand       at oklch(42% 0.17 264)
  readingGray at oklch(26% 0.05 268)
  warningRef  at oklch(42% 0.13 70)
  dangerRef   at oklch(42% 0.16 25)
  successRef  at oklch(42% 0.14 148)
  surface1    at oklch(81.5% 0.11 86)
  surface2    at oklch(76% 0.11 96)
  text        at oklch(20% 0.05 268)
  textMuted   at oklch(36% 0.05 268)
  border      at oklch(46% 0.12 264)
  brandHover  at oklch(36.5% 0.14 264)
  onAccent    at oklch(97% 0.02 268)
  link        at oklch(42% 0.17 264)
  accent      at oklch(42% 0.14 79)
  player      at oklch(22% 0.11 264)
  trail       at oklch(22% 0.09 79)
  block1      at oklch(42% 0.15 294)
  block2      at oklch(42% 0.15 354)
  block3      at oklch(42% 0.14 54)
  block4      at oklch(42% 0.14 114)
  block5      at oklch(42% 0.14 174)
  block6      at oklch(42% 0.14 234)
  pad         at oklch(42% 0.14 39)
  portal      at oklch(42% 0.14 129)
  warning     at oklch(42% 0.13 70)
  danger      at oklch(42% 0.16 25)
  success     at oklch(42% 0.14 148)
}

theme powerUp {
  # Electric Chartreuse Pop: vibrant spring lime canvas, vivid magenta-plum brand & jewel blocks
  var canvasL    = 0.88
  var canvasC    = 0.12
  var canvasH    = 132
  var brandL     = 0.42
  var brandC     = 0.17
  var brandH     = 330
  var stepL      = -0.055
  var hoverStepL = -0.055
  var textL      = 0.20
  var mutedL     = 0.36
  var borderL    = 0.46
  var focalL     = 0.22
  var onAccentL  = 0.97
  canvas      at oklch(88% 0.12 132)
  brand       at oklch(42% 0.17 330)
  readingGray at oklch(26% 0.05 322)
  warningRef  at oklch(42% 0.13 70)
  dangerRef   at oklch(42% 0.16 25)
  successRef  at oklch(42% 0.14 148)
  surface1    at oklch(82.5% 0.12 142)
  surface2    at oklch(77% 0.12 152)
  text        at oklch(20% 0.05 322)
  textMuted   at oklch(36% 0.05 322)
  border      at oklch(46% 0.12 330)
  brandHover  at oklch(36.5% 0.14 330)
  onAccent    at oklch(97% 0.02 322)
  link        at oklch(42% 0.17 330)
  accent      at oklch(42% 0.14 145)
  player      at oklch(22% 0.11 330)
  trail       at oklch(22% 0.09 145)
  block1      at oklch(42% 0.15 0)
  block2      at oklch(42% 0.14 60)
  block3      at oklch(42% 0.14 120)
  block4      at oklch(42% 0.14 180)
  block5      at oklch(42% 0.15 240)
  block6      at oklch(42% 0.15 300)
  pad         at oklch(42% 0.14 105)
  portal      at oklch(42% 0.14 195)
  warning     at oklch(42% 0.13 70)
  danger      at oklch(42% 0.16 25)
  success     at oklch(42% 0.14 148)
}

theme hardcoreMode {
  # Bauhaus Acid: deep sapphire-ink canvas, blazing acid-yellow brand, maximum contrast
  var canvasL = 0.18
  var canvasC = 0.07
  var canvasH = 265
  var brandL  = 0.86
  var brandC  = 0.17
  var brandH  = 100
  var textL   = 0.97
  var mutedL  = 0.84
  var borderL = 0.72
  var focalL  = 0.95
  canvas      at oklch(18% 0.07 265)
  brand       at oklch(86% 0.17 100)
  readingGray at oklch(96% 0.025 230)
  surface1    at oklch(24% 0.07 275)
  surface2    at oklch(30% 0.07 285)
  text        at oklch(97% 0.025 230)
  textMuted   at oklch(84% 0.025 230)
  border      at oklch(72% 0.12 100)
  brandHover  at oklch(92% 0.14 100)
  onAccent    at oklch(14% 0.02 230)
  link        at oklch(86% 0.17 100)
  accent      at oklch(86% 0.16 275)
  player      at oklch(95% 0.10 100)
  trail       at oklch(95% 0.09 275)
  block1      at oklch(86% 0.15 130)
  block2      at oklch(86% 0.15 190)
  block3      at oklch(86% 0.15 250)
  block4      at oklch(86% 0.15 310)
  block5      at oklch(86% 0.15 10)
  block6      at oklch(86% 0.15 70)
  pad         at oklch(86% 0.15 235)
  portal      at oklch(86% 0.15 325)
}

theme rosewood {
  # Crimson Velvet (Tier C): saturated carmine-ruby canvas, bright peach-coral brand, turquoise accent
  var canvasL = 0.26
  var canvasC = 0.105
  var canvasH = 18
  var brandL  = 0.81
  var brandC  = 0.16
  var brandH  = 34
  canvas      at oklch(26% 0.105 18)
  brand       at oklch(81% 0.16 34)
  readingGray at oklch(88% 0.04 42)
  surface1    at oklch(32% 0.105 28)
  surface2    at oklch(38% 0.105 38)
  text        at oklch(95% 0.04 42)
  textMuted   at oklch(82% 0.04 42)
  border      at oklch(70% 0.11 34)
  brandHover  at oklch(87% 0.14 34)
  onAccent    at oklch(16% 0.025 42)
  link        at oklch(81% 0.16 34)
  accent      at oklch(81% 0.15 209)
  player      at oklch(93% 0.10 34)
  trail       at oklch(93% 0.09 209)
  block1      at oklch(81% 0.15 64)
  block2      at oklch(81% 0.15 124)
  block3      at oklch(81% 0.15 184)
  block4      at oklch(81% 0.15 244)
  block5      at oklch(81% 0.15 304)
  block6      at oklch(81% 0.15 4)
  pad         at oklch(81% 0.15 169)
  portal      at oklch(81% 0.15 259)
}

theme amberCrt {
  # Molten Ochre (Tier C): rich warm copper-bronze canvas, solar gold brand, electric azure accent
  var canvasL = 0.26
  var canvasC = 0.072
  var canvasH = 58
  var brandL  = 0.83
  var brandC  = 0.16
  var brandH  = 86
  canvas      at oklch(26% 0.072 58)
  brand       at oklch(83% 0.16 86)
  readingGray at oklch(88% 0.045 82)
  surface1    at oklch(32% 0.072 68)
  surface2    at oklch(38% 0.072 78)
  text        at oklch(95% 0.045 82)
  textMuted   at oklch(82% 0.045 82)
  border      at oklch(70% 0.11 86)
  brandHover  at oklch(89% 0.14 86)
  onAccent    at oklch(16% 0.025 82)
  link        at oklch(83% 0.16 86)
  accent      at oklch(83% 0.15 261)
  player      at oklch(93% 0.10 86)
  trail       at oklch(93% 0.09 261)
  block1      at oklch(83% 0.15 116)
  block2      at oklch(83% 0.15 176)
  block3      at oklch(83% 0.15 236)
  block4      at oklch(83% 0.15 296)
  block5      at oklch(83% 0.15 356)
  block6      at oklch(83% 0.15 56)
  pad         at oklch(83% 0.15 221)
  portal      at oklch(83% 0.15 311)
}

theme solstice {
  # Deep Peacock Teal (Tier C): vivid oceanic teal canvas, blazing tangerine brand, periwinkle accent
  var canvasL = 0.28
  var canvasC = 0.078
  var canvasH = 212
  var brandL  = 0.81
  var brandC  = 0.16
  var brandH  = 48
  canvas      at oklch(28% 0.078 212)
  brand       at oklch(81% 0.16 48)
  readingGray at oklch(88% 0.04 195)
  surface1    at oklch(34% 0.078 222)
  surface2    at oklch(40% 0.078 232)
  text        at oklch(95% 0.04 195)
  textMuted   at oklch(82% 0.04 195)
  border      at oklch(70% 0.11 48)
  brandHover  at oklch(87% 0.14 48)
  onAccent    at oklch(16% 0.025 195)
  link        at oklch(81% 0.16 48)
  accent      at oklch(81% 0.15 223)
  player      at oklch(93% 0.10 48)
  trail       at oklch(93% 0.09 223)
  block1      at oklch(81% 0.15 78)
  block2      at oklch(81% 0.15 138)
  block3      at oklch(81% 0.15 198)
  block4      at oklch(81% 0.15 258)
  block5      at oklch(81% 0.15 318)
  block6      at oklch(81% 0.15 18)
  pad         at oklch(81% 0.15 183)
  portal      at oklch(81% 0.15 273)
}

solver gauss-newton iterations 200 tolerance 1e-6`,

  preview: {
    html: `<h2>Chromatic Dash</h2>
<p>Dynamic OKLab palette solved by ThemeCAD.</p>
<div class="card"><span class="chip b1"></span><span class="chip b2"></span><span class="chip b3"></span><span class="chip b4"></span><span class="chip b5"></span><span class="chip b6"></span></div>`,
    css: `body { margin: 0; padding: 20px; background: var(--color-canvas); color: var(--color-text); font: 14px/1.5 system-ui, sans-serif; }
.card { background: var(--color-surface-1); border: 1px solid var(--color-border); padding: 12px; border-radius: 8px; display: flex; gap: 8px; }
.chip { width: 32px; height: 18px; border-radius: 4px; display: inline-block; }
.b1 { background: var(--color-block-1); } .b2 { background: var(--color-block-2); } .b3 { background: var(--color-block-3); } .b4 { background: var(--color-block-4); } .b5 { background: var(--color-block-5); } .b6 { background: var(--color-block-6); }`,
  },
};
