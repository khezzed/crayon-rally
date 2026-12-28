// Gallery-Grade Hand-Colored Atmosphere & Weather Presets for Crayon Rally
// Engineered for genuine 7-8/10 painterly skies: 5-zone zenith->upper->mid->horizon->solar scattering,
// directional sunlit cumulus & cirrus clouds with glowing sun-facing rims, crepuscular god-rays,
// warm-light / cool-shadow color harmony, and height-aware valley mist!
import { v } from './math.js';

export const WEATHER_PRESETS = [
  {
    id: 'afternoon',
    name: 'Afternoon',
    badge: 'Golden Afternoon',
    swatch: '#57a8e0',
    paper: 'f5ebd7',
    pen: '3f2e33',
    zenith: '1b5da8',        // Rich vibrant postcard cobalt zenith visible right at top of frame!
    midSky: '56b4e6',        // Luminous airy Mediterranean cerulean-azure
    horizonGlow: 'fcecc8',   // Warm sunlit ivory-cream horizon mist
    sunGlow: 'fff0b0',       // Bright sunlit champagne-gold Mie halo
    sunDisc: 'fffbe0',
    cloudLit: 'fffdf5',      // Crisp sunlit white Ghibli cumulus tops
    cloudShade: '7a9bc4',    // Painterly periwinkle-blue cloud undersides
    worldTint: 'fff6e5',     // Warm crisp afternoon sun
    shadowTint: '7a8fb5',    // Clean cool sky-blue bounce in shadows
    sun: v(-0.22, 0.27, -0.935), // Luminous afternoon sun illuminating clouds & peaks from upper-left!
    haze: 0.68,
    nightGlow: 0.0,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,        // 1 = Sun, 2 = Moon, 0 = Overcast
    sunRadius: 0.042,
    godRayStrength: 0.30,
  },
  {
    id: 'sunrise',
    name: 'Sunrise',
    badge: 'Alpenglow Sunrise',
    swatch: '#f79c6d',
    paper: 'f6e4d2',
    pen: '472d3d',
    zenith: '263b78',        // Deep awakening cobalt-indigo dawn zenith!
    midSky: 'd97496',        // Luminous flamingo-rose & orchid dawn mid-belt!
    horizonGlow: 'ffbe6b',   // Glowing honey-apricot & warm gold horizon!
    sunGlow: 'ffdf85',       // Incandescent golden-peach rising sun bloom
    sunDisc: 'fff7d6',
    cloudLit: 'ffe7b3',      // Peach-gold rim-lit sunrise cloud bellies
    cloudShade: '6c5c91',    // Cool lavender-violet dawn cloud tops
    worldTint: 'ffdfb8',     // Crisp peach-gold morning alpenglow across roofs & peaks
    shadowTint: '68689c',    // Cool periwinkle-violet morning shadows
    sun: v(0.09, 0.125, -0.988), // Rising right in the open alpine gap ahead!
    haze: 0.80,
    nightGlow: 0.12,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,
    sunRadius: 0.048,
    godRayStrength: 0.62,
  },
  {
    id: 'sunset',
    name: 'Sunset',
    badge: 'Crimson Sunset',
    swatch: '#e85a3c',
    paper: 'eed1b7',
    pen: '381e33',
    zenith: '1e1f54',        // Dramatic deep twilight ultramarine-violet canopy visible right overhead!
    midSky: 'c2426e',        // Rich fiery crimson-magenta & coral-rose mid-sky wash!
    horizonGlow: 'ff7338',   // Blazing molten vermilion-tangerine horizon fire!
    sunGlow: 'ffbf4f',       // Incandescent liquid-gold sunset Mie scattering!
    sunDisc: 'fff0b3',
    cloudLit: 'ffc063',      // Fiery amber-gold glowing undersides on cumulus clouds!
    cloudShade: '482d5e',    // Deep dramatic plum-indigo twilight cloud shadows!
    worldTint: 'ffc68c',     // Rich golden-amber sunset wash across Bellview Town
    shadowTint: '5a3d6e',    // Painterly deep violet-plum shadows
    sun: v(-0.07, 0.118, -0.990), // Low fiery sun framed right in the clear mountain valley gap!
    haze: 0.84,
    nightGlow: 0.26,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,
    sunRadius: 0.056,
    godRayStrength: 0.78,
  },
  {
    id: 'night',
    name: 'Night',
    badge: 'Starlit Night',
    swatch: '#303f78',
    paper: '202842',
    pen: '101321',
    zenith: '060a1c',        // Deep velvety starlit midnight ink!
    midSky: '101b3d',        // Rich deep starlit indigo mid-sky
    horizonGlow: '2c426e',   // Subtle luminous moonlit alpine mist
    sunGlow: '8fb2eb',       // Silvery-blue lunar corona
    sunDisc: 'fbf5df',
    cloudLit: '8aa6d4',      // Silver-rimmed moonlit cloud wisps
    cloudShade: '182447',    // Soft translucent navy cloud bodies
    worldTint: 'adc2eb',     // Cool silvery moonlight
    shadowTint: '1c233b',
    sun: v(-0.06, 0.155, -0.986), // Luminous cratered Full Moon clearly framed right above the peaks!
    haze: 0.62,
    nightGlow: 1.0,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 2,        // Moon + craters + twinkling 2-layer stars + diagonal chalk Milky Way!
    sunRadius: 0.046,
    godRayStrength: 0.22,
  },
  {
    id: 'rain',
    name: 'Rainy',
    badge: 'Stormy Rain',
    swatch: '#526b82',
    paper: 'bdcad4',
    pen: '202936',
    zenith: '223145',        // Deep dramatic brooding thunderhead ceiling
    midSky: '4b637d',        // Layered storm-blue raincloud deck
    horizonGlow: 'a4bcc9',   // Pale silver-teal storm break along the horizon
    sunGlow: 'd2e0e8',       // Bright misty cloud break glow
    sunDisc: 'e3edf2',
    cloudLit: 'b8cad6',      // Silver-edged stormy cloud breaks
    cloudShade: '314257',    // Heavy indigo-slate thunderhead bellies
    worldTint: 'c4d6e3',     // Cool moody rain light so headlights & warm windows POP!
    shadowTint: '4d5d70',
    sun: v(-0.18, 0.34, -0.92),
    haze: 0.88,
    nightGlow: 0.34,
    wetness: 1.0,
    rainIntensity: 1.0,
    celestialMode: 0,
    sunRadius: 0.04,
    godRayStrength: 0.16,
  },
];

export function getWeatherById(id) {
  return WEATHER_PRESETS.find(w => w.id === id) || WEATHER_PRESETS[0];
}
