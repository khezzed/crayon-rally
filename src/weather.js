// Physically Inspired Hand-Colored Atmosphere & Weather Presets for Crayon Rally
// Each preset defines full zenith -> mid-sky -> horizon -> solar-glow scattering palettes,
// directional sun/moon lighting tints, shadow color grading, and celestial disc styling!
import { v } from './math.js';

export const WEATHER_PRESETS = [
  {
    id: 'afternoon',
    name: 'Afternoon',
    badge: 'Sunny Afternoon',
    swatch: '#f5d26b',
    paper: 'f4ead5',
    pen: '423134',
    zenith: '7cb2cf',        // Clear cerulean crayon upper sky
    midSky: 'b9d9e4',        // Airy pastel blue mid-sky
    horizonGlow: 'f7e8cc',   // Warm luminous cream horizon mist
    sunGlow: 'fff0b8',       // Soft warm afternoon solar halo
    sunDisc: 'fff6cf',
    worldTint: 'fffaf0',     // Neutral warm daylight
    shadowTint: '95a0b8',    // Cool clean sky-blue shadow bounce
    sun: v(-0.48, 0.76, 0.44),
    haze: 0.68,
    nightGlow: 0.0,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,        // 1 = Sun, 2 = Moon, 0 = Overcast
    sunRadius: 0.048,
  },
  {
    id: 'sunrise',
    name: 'Sunrise',
    badge: 'Morning Sunrise',
    swatch: '#f4a574',
    paper: 'f5e3cf',
    pen: '49323c',
    zenith: '6b80a8',        // Cool waking periwinkle-indigo upper sky
    midSky: 'dfa6a4',        // Soft rose-blush dawn band
    horizonGlow: 'ffd494',   // Luminous honey-apricot sunrise horizon!
    sunGlow: 'ffdf9c',       // Bright golden-peach morning solar bloom
    sunDisc: 'fff4cc',
    worldTint: 'ffe6cf',     // Warm peach-gold morning light on facades
    shadowTint: '7d7d9e',    // Crisp morning violet-blue shadows
    sun: v(0.76, 0.195, -0.62), // Kissing right above the distant mountain ridge ahead-right!
    haze: 0.80,
    nightGlow: 0.14,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,
    sunRadius: 0.064,
  },
  {
    id: 'sunset',
    name: 'Sunset',
    badge: 'Golden Sunset',
    swatch: '#e06348',
    paper: 'edd0b4',
    pen: '3c2334',
    zenith: '434873',        // Deep twilight indigo-violet upper sky!
    midSky: 'c96e7a',        // Rich dusty crimson-magenta belt
    horizonGlow: 'ff9652',   // Blazing molten tangerine-gold horizon!
    sunGlow: 'ffb35c',       // Radiant sunset solar afterglow
    sunDisc: 'ffe094',
    worldTint: 'ffd1a8',     // Rich golden-amber sunset light across buildings
    shadowTint: '6b5173',    // Painterly deep plum-violet sunset shadows
    sun: v(-0.46, 0.175, -0.87), // Sitting dramatically right above the Grand Boulevard horizon skyline!
    haze: 0.85,
    nightGlow: 0.30,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 1,
    sunRadius: 0.072,
  },
  {
    id: 'night',
    name: 'Night',
    badge: 'Moonlit Night',
    swatch: '#3a4673',
    paper: '262e47',
    pen: '121524',
    zenith: '0e1326',        // Deep starry midnight indigo
    midSky: '1c2542',        // Velvety navy sky
    horizonGlow: '3b486b',   // Misty cool moonlit horizon glow
    sunGlow: 'a9bce0',       // Silvery lunar halo
    sunDisc: 'faf4de',
    worldTint: 'b8c7e6',     // Cool silvery moonlight
    shadowTint: '242a40',
    sun: v(-0.32, 0.23, -0.92), // Luminous cratered Full Moon framed cleanly above the city skyline!
    haze: 0.66,
    nightGlow: 1.0,
    wetness: 0.0,
    rainIntensity: 0.0,
    celestialMode: 2,        // Moon + crater texture + chalk stars!
    sunRadius: 0.056,
  },
  {
    id: 'rain',
    name: 'Rainy',
    badge: 'Stormy Rain',
    swatch: '#5e768a',
    paper: 'c2ced6',
    pen: '232b36',
    zenith: '435366',        // Deep brooding stormcloud ceiling!
    midSky: '6b7f94',        // Dramatic stormy slate-blue rainclouds
    horizonGlow: 'b3c2cc',   // Cool silver-mist rain horizon
    sunGlow: 'cfdbe3',       // Diffused stormy overcast break
    sunDisc: 'dce6ed',
    worldTint: 'cfdce6',     // Cool moody rain daylight so warm car lights & windows POP!
    shadowTint: '5a697a',
    sun: v(-0.28, 0.88, 0.28),
    haze: 0.90,
    nightGlow: 0.34,
    wetness: 1.0,
    rainIntensity: 1.0,
    celestialMode: 0,
    sunRadius: 0.04,
  },
];

export function getWeatherById(id) {
  return WEATHER_PRESETS.find(w => w.id === id) || WEATHER_PRESETS[0];
}
