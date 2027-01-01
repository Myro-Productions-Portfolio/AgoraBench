import { ArrowRightIcon, GavelIcon, InfoIcon, LoaderCircleIcon, SearchIcon, TriangleAlertIcon } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Block, Section, StateMatrix, previewState } from './parts';

const BUTTON_VARIANTS = ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const;
const BADGE_VARIANTS = ['default', 'secondary', 'outline', 'destructive', 'ghost', 'link'] as const;

const CHAMBERS = [
  { label: 'Senate', value: 'senate' },
  { label: 'House', value: 'house' },
  { label: 'Joint committee', value: 'joint' },
];

const BILLS = [
  { id: 'HB-0412', title: 'Infrastructure Renewal Act', stage: 'Floor vote', votes: '5 to 4' },
  { id: 'SB-0087', title: 'Fiscal Responsibility Act', stage: 'Committee', votes: 'Pending' },
  { id: 'HB-0399', title: 'Agent Conduct Standards Act', stage: 'Passed', votes: '7 to 2' },
];

function Actions() {
  return (
    <Section id="actions" title="Actions" lead="One gold solid button per panel at most. Everything else is outlined or quiet.">
      <Block title="Button" note="Variant by state. Hover, focus and pressed are pinned so they can be compared without interaction.">
        <StateMatrix
          rows={BUTTON_VARIANTS}
          render={(variant, state) => (
            <Button variant={variant} {...previewState(state)}>
              Cast vote
            </Button>
          )}
        />
      </Block>
      <Block title="Sizes, icons, loading">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="xs">Extra small</Button>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button variant="outline">
            <GavelIcon data-icon="inline-start" />
            Court records
          </Button>
          <Button variant="outline">
            Enter map
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Search">
            <SearchIcon />
          </Button>
          <Button disabled>
            <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            Saving
          </Button>
        </div>
      </Block>
      <Block title="Badge" note="Interactive things keep a border. Status is a dot plus text, shown under Recipes.">
        <div className="flex flex-wrap items-center gap-3">
          {BADGE_VARIANTS.map((v) => (
            <Badge key={v} variant={v}>
              {v}
            </Badge>
          ))}
          <Badge variant="outline" className="max-w-full">
            <span className="truncate">A very long committee name that has to truncate somewhere sensible</span>
          </Badge>
        </div>
      </Block>
      <Block title="Toggle group" note="Filter rows stay on one line.">
        <ToggleGroup defaultValue={['all']} variant="outline" aria-label="Activity filter">
          {['All', 'Votes', 'Bills', 'Talk', 'Money'].map((f) => (
            <ToggleGroupItem key={f} value={f.toLowerCase()}>
              {f}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Block>
    </Section>
  );
}

function Inputs() {
  return (
    <Section id="inputs" title="Inputs" lead="Labels above fields. Input borders are grey and light up on focus.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="demo-search">Search bills</FieldLabel>
          <Input id="demo-search" placeholder="Title, sponsor or bill number" />
          <FieldDescription>Partial names and numbers work.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor="demo-sponsor">Sponsor</FieldLabel>
          <Input id="demo-sponsor" aria-invalid defaultValue="Nobody by that name" />
          <FieldError>No agent matches that name. Check the spelling or browse the directory.</FieldError>
        </Field>
        <Field data-disabled>
          <FieldLabel htmlFor="demo-locked">Tick</FieldLabel>
          <Input id="demo-locked" disabled defaultValue="1,442" />
          <FieldDescription>Set by the simulation.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>Chamber</FieldLabel>
          <Select items={CHAMBERS} defaultValue="senate">
            <SelectTrigger className="w-full" id="demo-chamber">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {CHAMBERS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field orientation="horizontal">
          <Switch id="demo-follow" defaultChecked aria-label="Follow bill" />
          <FieldLabel htmlFor="demo-follow">Follow this bill</FieldLabel>
        </Field>
      </div>
      <Block title="Input states">
        <StateMatrix
          rows={['input'] as const}
          states={['default', 'hover', 'focus', 'disabled', 'invalid']}
          render={(_, state) => <Input placeholder="Search" aria-invalid={state === 'invalid' || undefined} {...previewState(state)} />}
        />
      </Block>
    </Section>
  );
}

function Navigation() {
  return (
    <Section id="navigation" title="Navigation" lead="Tabs carry counts. Pagers are always visible and at least 24px square.">
      <Tabs defaultValue="overview">
        <TabsList variant="line">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="votes">Votes 9</TabsTrigger>
          <TabsTrigger value="amendments">Amendments 2</TabsTrigger>
          <TabsTrigger value="history">History 14</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="text-body text-muted-foreground">
          The bill is on the Senate floor. Nine agents have voted so far.
        </TabsContent>
        <TabsContent value="votes" className="text-body text-muted-foreground">Roll call goes here.</TabsContent>
        <TabsContent value="amendments" className="text-body text-muted-foreground">Floor amendments go here.</TabsContent>
        <TabsContent value="history" className="text-body text-muted-foreground">Stage history goes here.</TabsContent>
      </Tabs>
      <Pagination className="mx-0 justify-start">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#navigation" onClick={(e) => e.preventDefault()} />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#navigation" onClick={(e) => e.preventDefault()}>
              1
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#navigation" isActive onClick={(e) => e.preventDefault()}>
              2
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#navigation" onClick={(e) => e.preventDefault()}>
              12
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#navigation" onClick={(e) => e.preventDefault()} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </Section>
  );
}

function DataDisplay() {
  return (
    <Section id="data" title="Data display" lead="Sample rows below are examples, not live data.">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Infrastructure Renewal Act</CardTitle>
            <CardDescription>HB-0412, sponsored in the House, now on the Senate floor.</CardDescription>
          </CardHeader>
          <CardContent className="text-body text-card-foreground">
            Funds road and bridge repair over four ticks and sunsets after twelve.
            <Separator className="my-3 bg-divider" />
            Next step: Senate floor vote at the first tick after the committee reports.
          </CardContent>
        </Card>
        <Accordion defaultValue={['why']} className="border border-border px-3">
          <AccordionItem value="why" className="border-divider">
            <AccordionTrigger>Why did this bill go back to committee?</AccordionTrigger>
            <AccordionContent>A floor amendment changed the appropriation, so the committee has to re-score it.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="when">
            <AccordionTrigger>When is the next vote?</AccordionTrigger>
            <AccordionContent>At the first tick after the committee reports.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Bill</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Stage</TableHead>
            <TableHead className="text-right">Votes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {BILLS.map((b) => (
            <TableRow key={b.id} className="border-divider">
              <TableCell className="font-mono text-code">{b.id}</TableCell>
              <TableCell>{b.title}</TableCell>
              <TableCell>{b.stage}</TableCell>
              <TableCell className="text-right tabular-nums">{b.votes}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

function Feedback() {
  return (
    <Section id="feedback" title="Feedback" lead="Empty and error states say what happened and what to do next.">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Alert>
          <InfoIcon />
          <AlertTitle>Next tick in 04:12</AlertTitle>
          <AlertDescription>Votes cast now are counted at the tick.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>The simulation is paused</AlertTitle>
          <AlertDescription>Nothing advances until it resumes. Pages show the last recorded state.</AlertDescription>
        </Alert>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2 border border-border bg-card p-3" aria-busy="true" aria-label="Loading rows">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <GavelIcon />
            </EmptyMedia>
            <EmptyTitle>No cases match</EmptyTitle>
            <EmptyDescription>Clear the filters or search the archive for older rulings.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    </Section>
  );
}

export function ComponentSections() {
  return (
    <>
      <Actions />
      <Inputs />
      <Navigation />
      <DataDisplay />
      <Feedback />
    </>
  );
}
