import { splitList } from "@abw/badger-utils";

/**
 * Basic ANSI color names.
 */
export type ColorName =
  'black' | 'red' | 'green' | 'yellow' | 'blue' |
  'magenta' | 'cyan' | 'grey' | 'white'

/**
 * A color: a name (`red`), a name with a `bright` or `dark` prefix
 * (`bright red`), a hex string (`#ff8000`) or comma/whitespace separated
 * RGB values (`255,128,0`).  Any string is accepted; the named forms are
 * listed so that editors can suggest them.
 */
export type ColorString =
  | ColorName
  | `bright ${ColorName}`
  | `dark ${ColorName}`
  | (string & {})

/**
 * A color string for the foreground, or an object with foreground and/or
 * background colors.
 */
export type ColorSpec = ColorString | { fg?: ColorString, bg?: ColorString }

/**
 * A function which wraps text in ANSI escape codes for a color.
 */
export type ColorFunction = (...text: unknown[]) => string

export type ColorBase = 'fg' | 'bg'
type RGB = { r: number | string, g: number | string, b: number | string }

const ANSIStart  = '\u001B[';
const ANSIEnd    = 'm';
const ANSIColors: Record<string, number> = {
  reset:    0,
  bold:     1,
  bright:   1,
  dark:     2,
  black:    0,
  red:      1,
  green:    2,
  yellow:   3,
  blue:     4,
  magenta:  5,
  cyan:     6,
  grey:     7,
  white:    8,
  fg:      30,
  bg:      40,
};
const ANSIRGB: Record<ColorBase, (rgb: RGB) => string> = {
  fg: rgb => `38;2;${rgb.r};${rgb.g};${rgb.b}`,
  bg: rgb => `48;2;${rgb.r};${rgb.g};${rgb.b}`,
}

const isRGB = (color: string): RGB | null => {
  const triple = splitList(color) as string[]
  return triple.length === 3
    ? { r: triple[0], g: triple[1], b: triple[2]}
    : null
}

const isHex = (color: string): RGB | null => {
  const match = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i)
  return match
    ? {
        r: parseInt(match[1], 16),
        g: parseInt(match[2], 16),
        b: parseInt(match[3], 16)
      }
    : null;
}

const ANSIescapeCodes = (color: string, base: ColorBase | false = 'fg') => {
  const codes: number[] = [ ];
  const pair  = color.split(/ /, 2);
  const hue   = pair.pop() as string;
  const code  = (base ? ANSIColors[base] : 0) + ANSIColors[hue];
  codes.push(code);
  if (pair.length) {
    codes.push(ANSIColors[pair[0]])
  }
  return ANSIStart + codes.join(';') + ANSIEnd;
}

const ANSIRGBescapeCodes = (color: RGB, base: ColorBase = 'fg') =>
  ANSIStart + ANSIRGB[base](color) + ANSIEnd;


/**
 * Returns an ANSI escape code for a color string.  This can be a single color
 * name, e.g. `red`, `green`, etc., or a color prefixed with `bright` or `dark`,
 * e.g. `bright red`, `dark green`, etc.  An optional section argument can be
 * set to `fg` (default) to set a foreground color or `bg` for a background color.
 * @param color - color name with optional modifier prefix
 * @param [base='fg'] - `fg` or `bg` to set foreground or background color respectively
 * @return ANSI escape code string
 * @example
 * const str = escapeCode('red')
 * @example
 * const str = escapeCode('bright red')
 * @example
 * const str = escapeCode('bright red', 'bg')
 */
export const ANSIescapeCode = (color: ColorString, base: ColorBase | false = 'fg'): string => {
  const rgb = isHex(color) || isRGB(color)
  return rgb
    ? ANSIRGBescapeCodes(rgb, base || 'fg')
    : ANSIescapeCodes(color, base)
}

/**
 * Returns an ANSI escape code for a color string or combination of foreground and
 * background colors.
 * @param colors - either a simple color name or object contain foreground and background colors
 * @return ANSI escape code string
 * @example
 * const str = escape('red')
 * @example
 * const str = escape('bright red')
 * @example
 * const str = escape({ fg: 'bright yellow', bg: 'blue' })
 */
export const ANSIescape = (colors: ColorSpec = {}): string => {
  const col = typeof colors === 'string' ? { fg: colors } : colors;
  const escapes: string[] = [ ];
  if (col.bg) {
    escapes.push(ANSIescapeCode(col.bg, 'bg'));
  }
  if (col.fg) {
    escapes.push(ANSIescapeCode(col.fg, 'fg'));
  }
  return escapes.join('');
}

/**
 * Returns an ANSI escape code to reset all colors.
 * @return ANSI escape reset string
 */
export const ANSIresetCode = ANSIescapeCode('reset', false)


/**
 * Returns an ANSI escape code to reset all colors.
 * @return ANSI escape reset string
 */
export const ANSIreset = () => ANSIresetCode

/**
 * Returns a function to display strings in a particular color.
 * @param colors - color(s) to display string
 * @return function to display strings in the pre-defined color(s)
 */
export const color = (colors: ColorSpec): ColorFunction =>
  (...text) => ANSIescape(colors) + text.join('') + ANSIresetCode;

/**
 * Expand an object of color names into color functions.
 * @param palette - mapping arbitrary keys to color names
 * @return object mapping keys to color functions
 */
export const palette = <K extends string>(palette: Record<K, ColorSpec>): Record<K, ColorFunction> =>
  (Object.entries(palette) as [K, ColorSpec][]).reduce(
    (palette, [key, value]) => {
      palette[key] = color(value)
      return palette
    },
    { } as Record<K, ColorFunction>
  )

export const black         = color('black');
export const red           = color('red');
export const green         = color('green');
export const yellow        = color('yellow');
export const blue          = color('blue');
export const magenta       = color('magenta');
export const cyan          = color('cyan');
export const grey          = color('grey');
export const white         = color('white');
export const brightBlack   = color('bright black');
export const brightRed     = color('bright red');
export const brightGreen   = color('bright green');
export const brightYellow  = color('bright yellow');
export const brightBlue    = color('bright blue');
export const brightMagenta = color('bright magenta');
export const brightCyan    = color('bright cyan');
export const brightGrey    = color('bright grey');
export const brightWhite   = color('bright white');
export const darkBlack     = color('dark black');
export const darkRed       = color('dark red');
export const darkGreen     = color('dark green');
export const darkYellow    = color('dark yellow');
export const darkBlue      = color('dark blue');
export const darkMagenta   = color('dark magenta');
export const darkCyan      = color('dark cyan');
export const darkGrey      = color('dark grey');
export const darkWhite     = color('dark white');
