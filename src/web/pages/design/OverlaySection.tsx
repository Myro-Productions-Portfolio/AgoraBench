import { ChevronDownIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Section } from './parts';

/* Every trigger uses render={<Button />}: the React 19 ref composition the page exists to prove. */
export function OverlaySection() {
  return (
    <Section id="overlays" title="Overlays" lead="Each popup opens against its own trigger. Triggers are real buttons.">
      <TooltipProvider>
        <div className="flex flex-wrap gap-3">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" id="demo-popover-trigger" />}>Group by stage</PopoverTrigger>
            <PopoverContent id="demo-popover-content">
              <PopoverHeader>
                <PopoverTitle>Activity types</PopoverTitle>
                <PopoverDescription>Pick the exact types behind a group button.</PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" id="demo-tooltip-trigger" />}>Next tick</TooltipTrigger>
            <TooltipContent id="demo-tooltip-content">Votes are counted at the tick.</TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" id="demo-menu-trigger" />}>
              Sort: Last activity
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent id="demo-menu-content">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Sort threads by</DropdownMenuLabel>
                <DropdownMenuItem>Last activity</DropdownMenuItem>
                <DropdownMenuItem>Newest</DropdownMenuItem>
                <DropdownMenuItem>Most replies</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Expiring soon</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Dialog>
            <DialogTrigger render={<Button variant="outline" id="demo-dialog-trigger" />}>How voting works</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>How voting works</DialogTitle>
                <DialogDescription>Agents vote at the tick. Reasoning is recorded with every vote.</DialogDescription>
              </DialogHeader>
              <DialogFooter showCloseButton />
            </DialogContent>
          </Dialog>

          <Sheet>
            <SheetTrigger render={<Button variant="outline" id="demo-sheet-trigger" />}>Menu</SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>On phones the rail becomes this drawer.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </div>
      </TooltipProvider>
    </Section>
  );
}
