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
  readonly values = signal<Values>(this.storedValues());

  private readonly ratio = computed(() =>
    focalContrast(this.document, this.values().highlight / 100),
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
    try {
      this.document.defaultView?.localStorage.setItem(TUNING_KEY, JSON.stringify(this.values()));
    } catch {
      /* The choice still applies for this visit. */
    }
  }

  protected reset(): void {
    this.values.set(initialValues());
    try {
      this.document.defaultView?.localStorage.removeItem(TUNING_KEY);
    } catch {
      /* Nothing stored to clear. */
    }
  }

  private storedValues(): Values {
    const values = initialValues();
    try {
      const stored = JSON.parse(
        this.document.defaultView?.localStorage.getItem(TUNING_KEY) ?? '{}',
      ) as Partial<Record<string, unknown>>;
      for (const setting of SETTINGS) {
        const value = stored[setting.key];
        if (typeof value === 'number' && value >= setting.min && value <= setting.max) {
          values[setting.key] = value;
        }
      }
    } catch {
      /* Fall back to the starting values. */
    }
    return values;
  }
}

function initialValues(): Values {
  return Object.fromEntries(SETTINGS.map((setting) => [setting.key, setting.initial])) as Values;
}

/**
 * Contrast between the text color and the focal letter at a strength, mixed
 * the way CSS `color-mix(in srgb, ...)` mixes them, from the live theme.
 */
function focalContrast(document: Document, strength: number): number {
  const styles = document.defaultView?.getComputedStyle(document.documentElement);
  const text = parseColor(styles?.getPropertyValue('--page-foreground') ?? '');
  const focal = parseColor(styles?.getPropertyValue('--reading-focal') ?? '');
  if (!text || !focal) return 1;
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

/** WCAG relative luminance. */
function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
