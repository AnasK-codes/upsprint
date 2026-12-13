"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AppBackground } from "@/components/AppBackground";
import { useToast } from "@/hooks/useToast";

const colors = [
  ["Canvas", "background"], ["Surface", "card-bg"], ["Border", "card-border"],
  ["Ink", "foreground"], ["Muted ink", "muted"], ["Brand", "primary"], ["Deep blue", "primary-dark"],
  ["Cyan", "secondary"], ["Action", "action"], ["Action hover", "action-hover"], ["Action ink", "action-text"],
  ["Action tint", "action-soft"], ["Success", "success"], ["Success tint", "success-soft"],
  ["Warning", "warning"], ["Warning tint", "warning-soft"], ["Danger", "danger"], ["Danger tint", "danger-soft"],
  ["Hover", "panel-hover"], ["Overlay", "overlay"],
];

export function DesignShowcase() {
  const { success } = useToast();
  return (
    <div className="mx-auto grid max-w-6xl gap-section px-gutter py-12 sm:px-6">
      <header className="grid gap-2">
        <h1 className="text-display font-semibold tracking-tight text-balance">UpSprint design system</h1>
        <p className="text-muted">Use the appearance menu to compare the light and dark tokens.</p>
      </header>
      <section className="grid gap-4" aria-labelledby="tokens">
        <h2 id="tokens" className="text-xl font-semibold">Color</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {colors.map(([label, name]) => (
            <div key={name} className="grid gap-2 rounded-control border border-line bg-surface p-2">
              <div className="h-12 rounded-sm border border-line" style={{ background: `var(--${name})` }} />
              <p className="text-label font-medium">{label}</p>
              <code className="break-all text-xs text-muted">--{name}</code>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-4" aria-labelledby="rhythm">
        <h2 id="rhythm" className="text-xl font-semibold">Type and layout</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Outfit + Geist Mono</CardTitle>
              <CardDescription>Sans for interface copy and mono for handles, codes, and data.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              <span className="text-display font-semibold">Display</span>
              <span className="text-base">Body copy</span>
              <span className="text-label">Interface label</span>
              <span className="font-mono tabular-nums">@upsprint 0123456789</span>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Spacing, radius, elevation, and motion</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Badge variant="secondary">16 px gutter</Badge>
              <Badge variant="secondary">48 px section gap</Badge>
              <Badge variant="secondary" className="rounded-control">8 px control</Badge>
              <Badge variant="secondary" className="rounded-panel">14 px panel</Badge>
              <Badge variant="secondary" className="shadow-float">Floating shadow</Badge>
              <Badge variant="secondary" className="shadow-focus">Focus ring</Badge>
              <Badge variant="secondary">120 ms feedback</Badge>
              <Badge variant="secondary">180 ms entrance</Badge>
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(["hero", "app", "minimal"] as const).map((variant) => (
            <AppBackground key={variant} variant={variant} className="rounded-panel border border-line p-4 capitalize">{variant} background</AppBackground>
          ))}
        </div>
      </section>
      <section className="grid gap-4" aria-labelledby="primitives">
        <h2 id="primitives" className="text-xl font-semibold">Primitives</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Controls and status</CardTitle></CardHeader>
            <CardContent className="grid gap-5">
              <div className="flex flex-wrap items-center gap-2">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild><Button onClick={() => success("Preview saved")}>Show toast</Button></TooltipTrigger>
                    <TooltipContent>Preview a success notification</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <Dialog>
                  <DialogTrigger asChild><Button variant="outline">Open dialog</Button></DialogTrigger>
                  <DialogContent>
                    <DialogTitle>Dialog preview</DialogTitle>
                    <DialogDescription>A modal with keyboard focus management.</DialogDescription>
                    <DialogFooter><DialogClose asChild><Button>Done</Button></DialogClose></DialogFooter>
                  </DialogContent>
                </Dialog>
                <Button disabled>Disabled</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge>Active</Badge><Badge variant="success">Verified</Badge>
                <Badge variant="warning">Pending</Badge><Badge variant="destructive">Failed</Badge>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="example-handle">Handle</Label>
                <Input id="example-handle" placeholder="Enter a coding handle" />
              </div>
              <Select defaultValue="all">
                <SelectTrigger aria-label="Platform"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>
                  <SelectItem value="all">All platforms</SelectItem>
                  <SelectItem value="leetcode">LeetCode</SelectItem>
                  <SelectItem value="codeforces">Codeforces</SelectItem>
                </SelectGroup></SelectContent>
              </Select>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Content and state</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <Tabs defaultValue="ready">
                <TabsList aria-label="Data state"><TabsTrigger value="ready">Ready</TabsTrigger><TabsTrigger value="loading">Loading</TabsTrigger></TabsList>
                <TabsContent value="ready" className="flex items-center gap-3 py-3">
                  <Avatar><AvatarFallback>US</AvatarFallback></Avatar>
                  <code className="text-sm">@upsprint</code>
                </TabsContent>
                <TabsContent value="loading" className="flex items-center gap-3 py-3">
                  <Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-28" />
                </TabsContent>
              </Tabs>
              <Empty>
                <EmptyHeader><EmptyTitle>No linked accounts</EmptyTitle><EmptyDescription>Link a coding platform to start syncing.</EmptyDescription></EmptyHeader>
                <EmptyContent><Button variant="outline" asChild><a href="/profile">Open profile</a></Button></EmptyContent>
              </Empty>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
