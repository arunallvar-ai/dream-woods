'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeChoice } from '@/components/layout/theme-provider';
import { cn } from '@/lib/utils/cn';

const OPTIONS: { value: ThemeChoice; label: string; hint: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', hint: 'Warm ivory and white', icon: Sun },
  { value: 'dark', label: 'Dark', hint: 'Deep forest green', icon: Moon },
  { value: 'system', label: 'System default', hint: 'Follow your device', icon: Monitor },
];

export function AppearanceSettings() {
  const { theme, resolved, setTheme } = useTheme();
  return (
    <section aria-labelledby="ap-h" className="flex flex-col gap-4">
      <div>
        <h2 id="ap-h" className="text-lg font-extrabold">
          Appearance
        </h2>
        <p className="text-sm text-muted-foreground">Your choice is remembered on this device and saved to your account.</p>
      </div>
      <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
        {OPTIONS.map(({ value, label, hint, icon: Icon }) => {
          const selected = theme === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={`theme-${value}`}
              onClick={() => setTheme(value)}
              className={cn(
                'surface-card flex items-center gap-3.5 p-4 text-left transition-all active:scale-[0.98]',
                selected ? 'border-primary ring-2 ring-primary/40' : 'hover:border-primary/40',
              )}
            >
              <span className={cn('grid size-11 place-items-center rounded-2xl', selected ? 'bg-primary text-primary-foreground' : 'bg-surface text-muted-foreground')}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-[15px] font-extrabold">{label}</span>
                <span className="block text-[13px] text-muted-foreground">{hint}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite" data-testid="theme-status">
        Currently showing the {resolved} theme.
      </p>
    </section>
  );
}
