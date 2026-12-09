import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Icon } from '../icon/icon';
import { refreshCwIcon } from '../icon/icons/refresh-cw';

let nextId = 0;

const TUNING_KEY = 'speedReader.tuning.v1';

/** One adjustable display setting. */
interface Setting {
  readonly key: 'highlight' | 'wordWeight' | 'letterWeight' | 'size';
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly initial: number;
}

const SETTINGS: readonly Setting[] = [
  { key: 'highlight', label: 'Highlight', min: 0, max: 100, step: 5, initial: 50 },
  { key: 'wordWeight', label: 'Word weight', min: 300, max: 900, step: 50, initial: 600 },
  { key: 'letterWeight', label: 'Letter weight', min: 300, max: 900, step: 50, initial: 700 },
  { key: 'size', label: 'Word size', min: 16, max: 48, step: 1, initial: 28 },
];

type Values = Record<Setting['key'], number>;

/** What is stored: the slider values and the negative-card switch. */
type Stored = Partial<Record<string, unknown>>;

/**
 * Experimental: sliders to find the best focal-letter contrast, weights and
 * word size by reading with them. The panel applies the values as custom
 * properties on the reader. Meant to come out once the defaults are settled.
 */
@Component({
  selector: 'app-speed-reader-tuning',
  imports: [Icon],
  templateUrl: './speed-reader-tuning.html',
  styleUrl: './speed-reader-tuning.scss',
})
export class SpeedReaderTuning {
  private readonly document = inject(DOCUMENT);

  protected readonly settings = SETTINGS;
  protected readonly resetIcon = refreshCwIcon;
  protected readonly idPrefix = `speed-reader-tuning-${++nextId}`;
  private readonly stored = this.readStored();
  readonly values = signal<Values>(storedValues(this.stored));
  /** Negative card: the presentation in the theme's colors, reversed. */
  readonly negative = signal(this.stored['negative'] === true);

  private readonly ratio = computed(() =>
    focalContrast(this.document, this.values().highlight / 100, this.negative()),
  );

  /** The value as a screen reader speaks it. */
  protected spoken(key: Setting['key']): string {
    const value = this.values()[key];
    if (key === 'highlight') return `${this.ratio().toFixed(1)} to 1 contrast with the text`;
    return key === 'size' ? `${value} pixels` : String(value);
  }

  /** The same value, short enough for a narrow column. */
  protected shown(key: Setting['key']): string {
    const value = this.values()[key];
    if (key === 'highlight') return `${this.ratio().toFixed(1)}:1`;
    return key === 'size' ? `${value}px` : String(value);
  }

  protected change(key: Setting['key'], event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.values.update((values) => ({ ...values, [key]: value }));
    this.save();
  }

  protected changeNegative(event: Event): void {
    this.negative.set((event.target as HTMLInputElement).checked);
    this.save();
  }

  protected reset(): void {
    this.values.set(initialValues());
    this.negative.set(false);
    try {
      this.document.defaultView?.localStorage.removeItem(TUNING_KEY);
    } catch {
      /* Nothing stored to clear. */
    }
  }

  private save(): void {
    const stored = { ...this.values(), negative: this.negative() };
    try {
      this.document.defaultView?.localStorage.setItem(TUNING_KEY, JSON.stringify(stored));
    } catch {
      /* The choice still applies for this visit. */
    }
  }

  private readStored(): Stored {
    try {
      const stored: unknown = JSON.parse(
        this.document.defaultView?.localStorage.getItem(TUNING_KEY) ?? '{}',
      );
      return typeof stored === 'object' && stored !== null ? (stored as Stored) : {};
    } catch {
      return {};
    }
  }
}

/** The stored slider values, each kept only when it is still in range. */
function storedValues(stored: Stored): Values {
  const values = initialValues();
  for (const setting of SETTINGS) {
    const value = stored[setting.key];
    if (typeof value === 'number' && value >= setting.min && value <= setting.max) {
      values[setting.key] = value;
    }
  }
  return values;
}

function initialValues(): Values {
  return Object.fromEntries(SETTINGS.map((setting) => [setting.key, setting.initial])) as Values;
}

/**
 * Contrast between the text color and the focal letter at a strength, mixed
 * the way CSS `color-mix(in srgb, ...)` mixes them, from the live theme. On
 * the negative card the text is the surface color and the focal color has
 * its lightness reversed, as the stylesheet does.
 */
function focalContrast(document: Document, strength: number, negative: boolean): number {
  const styles = document.defaultView?.getComputedStyle(document.documentElement);
  const textToken = negative ? '--section-surface' : '--page-foreground';
  const text = parseColor(styles?.getPropertyValue(textToken) ?? '');
  const themeFocal = parseColor(styles?.getPropertyValue('--reading-focal') ?? '');
  if (!text || !themeFocal) return 1;
  const focal = negative ? reverseLightness(themeFocal) : themeFocal;
  const mixed = text.map((channel, index) => channel + (focal[index] - channel) * strength);
  const lighter = Math.max(luminance(text), luminance(mixed));
  const darker = Math.min(luminance(text), luminance(mixed));
  return (lighter + 0.05) / (darker + 0.05);
}

/** "#873323" or "rgb(246.8, 92.1, 105.2)" as 0-255 channels. */
function parseColor(value: string): number[] | null {
  const hex = value.trim().match(/^#([\da-f]{6})$/i)?.[1];
  if (hex) return [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const rgb = value.match(/rgb\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}

/**
 * The color with its OKLab lightness reversed (L becomes 1 - L) and its hue
 * and chroma kept: CSS `oklch(from color calc(1 - l) c h)`. Conversions from
 * Björn Ottosson's OKLab reference.
 */
function reverseLightness(channels: number[]): number[] {
  const [red, green, blue] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const lightness = 1 - (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const l2 = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m2 = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s2 = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l2 - 3.3077115913 * m2 + 0.2309699292 * s2,
    -1.2684380046 * l2 + 2.6097574011 * m2 - 0.3413193965 * s2,
    -0.0041960863 * l2 - 0.7034186147 * m2 + 1.707614701 * s2,
  ];
  // Back to 0-255 sRGB, clipped to the gamut as a browser would.
  return linear.map((value) => {
    const clipped = Math.min(1, Math.max(0, value));
    const encoded =
      clipped <= 0.0031308 ? clipped * 12.92 : 1.055 * clipped ** (1 / 2.4) - 0.055;
    return encoded * 255;
  });
}

/** WCAG relative luminance. */
function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
