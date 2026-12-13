import { now } from '@abw/badger-timestamp';
import { isInteger, isString } from '@abw/badger-utils';
import { addDebug, DebugFunction } from './Debug.js';
import { color, ColorFunction, ColorSpec } from './Color.js';
import process from 'node:process';

/**
 * Maps a character type (e.g. `border`) to the characters of that type.
 * Characters that aren't listed are `foreground`.
 */
export type ProgressCharTypes = Record<string, string>

/**
 * Maps a character type to a color.
 */
export type ProgressColours = Record<string, ColorSpec>

/**
 * A progress picture: its source text and character types.
 */
export type ProgressPicture = {
  source: string,
  charTypes?: ProgressCharTypes,
}

export type ProgressOptions = {
  /** number of steps to complete (default: 100) */
  size?: number,
  /** show elapsed time at the end of each line (default: false) */
  elapsed?: boolean,
  /** a picture, or just its source text */
  picture?: ProgressPicture | string,
  /** colours for character types */
  colours?: ProgressColours,
  /** alias for colours */
  colors?: ProgressColours,
  /** enable debugging (and disable the picture) */
  debug?: boolean,
}

export const charTypes: ProgressCharTypes = {
  border: '┌─┐│└─┘|-',
  background: '+∙',
  fill: '*',
};

export const colours: ProgressColours = {
  border:     'green',
  background: 'dark grey',
  foreground: 'blue',
  fill:       'bright yellow'
};

export const picture: ProgressPicture = {
  charTypes,
  source: `
┌────────────────────────────────────────────────────────────────┐
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙ ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●● ∙∙ │
│ ∙∙ ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●● ∙∙ │
│ ∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙ │
│ ∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙ │
│ ∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙ │
│ ∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙ │
│ ∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙ │
│ ∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙ ●● *◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦* ●● ∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙ ●● **◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦** ●● ∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙ ●● *****◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦◦***** ●● ∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● *******◦◦◦◦◦◦◦◦◦◦******* ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ****************** ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ************ ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ****** ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● **** ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● **** ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● **** ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ◦****◦ ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ◦◦◦◦****◦◦◦◦ ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦****◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦******◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦********◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦◦************◦◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦◦******************◦◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙∙∙ │
│ ∙∙∙∙∙∙ ●● ◦◦◦◦◦◦◦◦◦************************◦◦◦◦◦◦◦◦◦ ●● ∙∙∙∙∙∙ │
│ ∙∙∙∙∙ ●● ◦◦◦◦◦◦◦******************************◦◦◦◦◦◦◦ ●● ∙∙∙∙∙ │
│ ∙∙∙∙ ●● ◦◦◦◦◦************************************◦◦◦◦◦ ●● ∙∙∙∙ │
│ ∙∙∙ ●● ◦◦◦◦****************************************◦◦◦◦ ●● ∙∙∙ │
│ ∙∙ ●● ◦◦◦********************************************◦◦◦ ●● ∙∙ │
│ ∙∙ ●● ◦◦**********************************************◦◦ ●● ∙∙ │
│ ∙∙ ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●● ∙∙ │
│ ∙∙ ●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●●● ∙∙ │
│ ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙ │
└────────────────────────────────────────────────────────────────┘
`
};

const defaults = {
  size:    100,
  elapsed: false,
  picture,
  colours
}

export function preparePicture(config: ProgressPicture) {
  const { source, charTypes={ background: '' } } = config
  const picture  = source.trim() + "\n";
  const length   = picture.length;
  const charType = Object
    .entries(charTypes)
    .reduce(
      (types, [type, chars]) => {
        chars.split('').forEach(
          char => types[char] = type
        );
        return types
      },
      { } as Record<string, string>
    )
  const lineLength = source
    .split("\n")
    .reduce(
      (longest, line) => Math.max(longest, line.length),
      0
    )
  return { picture, length, lineLength, charType };
}

export function prepareColours(colours: ProgressColours): Record<string, ColorFunction> {
  return Object.entries(colours).reduce(
    (formatters, [type, colour]) => {
      formatters[type] = color(colour);
      return formatters;
    },
    { } as Record<string, ColorFunction>
  )
}

export function formatPicture(config: {
  picture: string,
  charType?: Record<string, string>,
  colours?: Record<string, ColorFunction>,
}): string {
  const { picture, charType={}, colours={} } = config;
  return picture
    .split('')
    .map(
      char => {
        const type = charType[char] || 'foreground'
        const col  = colours[type];
        return col ? col(char) : char;
      }
    )
    .join('')
}

export function formatElapsed(elapsed: number): string {
  const s = elapsed % 60;
  const m = Math.floor(elapsed / 60) % 60;
  const h = Math.floor(elapsed / 3600);
  return [h, m, s].map( x => x.toString().padStart(2, '0') ).join(':');
}

export class Progress {
  size:        number
  picture:     string
  pixels:      string[]
  length:      number
  lineLength:  number
  charType:    Record<string, string>
  colours:     Record<string, ColorFunction>
  count:       number
  lastCount:   number
  lastPixel:   number
  startTime:   number
  elapsed:     number
  elapsedCol:  ColorFunction
  showElapsed: boolean
  debugging:   boolean | undefined
  declare debug: DebugFunction

  constructor(params: ProgressOptions | number = {}) {
    const config: ProgressOptions & Required<Pick<ProgressOptions, 'size' | 'elapsed' | 'picture' | 'colours'>> = {
      ...defaults,
      ...(
        // you wouldn't believe the number of times I've tried to create a
        // progress object passing only the size as an argument instead of
        // { size: N } so this de-numpties my numptiness
        isInteger(params)
          ? { size: params }
          : params
      )
    };
    const { size, colours, colors, debug, elapsed } = config;
    const { picture, length, lineLength, charType } =
      preparePicture(
        isString(config.picture)
          ? { source: config.picture, charTypes }
          : config.picture
      );
    this.size        = size;
    this.picture     = picture;
    this.pixels      = this.picture.split('');
    this.length      = length;
    this.lineLength  = lineLength;
    this.charType    = charType;
    this.colours     = prepareColours(colors || colours);
    this.count       = 0;
    this.lastCount   = 0;
    this.lastPixel   = 0;
    this.startTime   = now().epochSeconds();
    this.elapsed     = 0;
    this.elapsedCol  = color('dark grey');
    this.showElapsed = elapsed;
    this.debugging   = debug;
    addDebug(this, debug, 'Progress > ', 'blue');
  }

  progress(n: number = 1): string {
    this.count += n;

    const time     = now().epochSeconds();
    const elapsed  = time - this.startTime;
    this.elapsed   = elapsed;
    // const duration = elapsed - this.elapsed;

    const end = Math.floor(this.length * this.count / this.size);
    if (end > this.lastPixel) {
      const start = this.lastPixel;
      this.lastPixel = end;
      this.debug(`count: ${this.count}/${this.size}  pixels from ${start} to ${end}`);
      return this.pictureSegment(start, end);
    }
    else {
      return '';
    }
  }

  remains(): string {
    this.count  = this.size;
    const start = this.lastPixel;
    const end   = this.length;
    if (end > start) {
      this.lastPixel = this.length;
      return this.pictureSegment(start, end);
    }
    else {
      return '';
    }
  }
  pictureSegment(start: number, end: number): string {
    if (this.debugging) {
      return '';
    }

    let slice = formatPicture({
      picture:  this.picture.substring(start, end),
      charType: this.charType,
      colours:  this.colours,
    });

    // this.picture.substring(start, end);
    if (this.showElapsed && slice.match("\n")) {
      const lines = slice.split("\n");
      const last = lines.pop() as string;
      slice = lines
        .map( line => line + ` ` + this.elapsedCol(formatElapsed(this.elapsed)) )
        .join("\n")
        .concat("\n", last)
    }
    return slice;
  }

  printProgress(n: number = 1): void {
    process.stdout.write(this.progress(n));
  }

  printRemains(): void {
    process.stdout.write(this.remains());
  }
}

export const progress = (config?: ProgressOptions | number) => new Progress(config);

export default progress
