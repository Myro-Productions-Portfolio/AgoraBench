import { useLayoutEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useNewUi } from '@/lib/use-new-ui';
import { ColorSection } from './ColorSection';
import { ComponentSections } from './ComponentSections';
import { DoDontSection } from './DoDontSection';
import { FoundationSections } from './FoundationSections';
import { OverlaySection } from './OverlaySection';
import { RecipeSection } from './RecipeSection';

const ANCHORS = [
  ['color', 'Colour'],
  ['type', 'Type'],
  ['shape', 'Shape'],
  ['icons', 'Icons'],
  ['actions', 'Actions'],
  ['inputs', 'Inputs'],
  ['navigation', 'Navigation'],
  ['data', 'Data'],
  ['feedback', 'Feedback'],
  ['overlays', 'Overlays'],
  ['recipes', 'Recipes'],
  ['rules', 'Rules'],
] as const;

export function DesignPage() {
  useNewUi();
  useLayoutEffect(() => {
    const title = document.title;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    document.title = 'Design system | AgoraBench';
    return () => {
      meta.remove();
      document.title = title;
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="flex flex-col gap-2 pb-4">
        <h1 className="font-serif text-display text-foreground">AGORABENCH</h1>
        <p className="max-w-3xl text-body text-muted-foreground">
          Tokens and components for the new look, rendered live from DESIGN.md. Sample figures on this page are examples, not live
          simulation data.
        </p>
        <nav aria-label="Sections" className="flex flex-wrap gap-2 pt-2">
          {ANCHORS.map(([id, label]) => (
            <Button key={id} variant="outline" size="sm" nativeButton={false} render={<a href={`#${id}`} />}>
              {label}
            </Button>
          ))}
        </nav>
      </header>
      <ColorSection />
      <FoundationSections />
      <ComponentSections />
      <OverlaySection />
      <RecipeSection />
      <DoDontSection />
    </main>
  );
}
