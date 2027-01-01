import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { ContactCard } from "@/components/contact-card";
import { ContactRow } from "@/components/contact-row";
import { TextField } from "@/components/text-field";
import { CountBadge } from "@/components/count-badge";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { MainNav } from "@/components/main-nav";
import { Notice } from "@/components/notice";
import { PipelineCard } from "@/components/pipeline-card";
import { StageDot } from "@/components/stage-dot";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Design system · simple_pipeline",
};

// Classes écrites en entier : Tailwind ne détecte pas les noms construits.
const colors = [
  { name: "Fond", token: "background", className: "bg-background" },
  { name: "Texte", token: "foreground", className: "bg-foreground" },
  { name: "Carte", token: "card", className: "bg-card" },
  { name: "Principale", token: "primary", className: "bg-primary" },
  { name: "Secondaire", token: "secondary", className: "bg-secondary" },
  { name: "Discret", token: "muted", className: "bg-muted" },
  { name: "Survol", token: "accent", className: "bg-accent" },
  { name: "Danger", token: "destructive", className: "bg-destructive" },
  { name: "Filet", token: "border", className: "bg-border" },
  { name: "À relancer", token: "due", className: "bg-due" },
  { name: "Fond de relance", token: "due-soft", className: "bg-due-soft" },
  { name: "Menu", token: "sidebar", className: "bg-sidebar" },
  { name: "Voile", token: "overlay", className: "bg-overlay" },
];

// Données fictives, pour l'illustration.
const stages = ["À contacter", "Contacté", "Rendez-vous", "Proposition", "Signé"];

export default function DesignSystemPage() {
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <h1 className="px-6 py-5 text-2xl font-semibold">
        Design system : Régie adoucie
      </h1>
      <div className="grid flex-1 lg:grid-cols-2">
        <Showcase mode="light" title="Clair" />
        <Showcase mode="dark" title="Sombre" />
      </div>
    </main>
  );
}

function Showcase({ mode, title }: { mode: "light" | "dark"; title: string }) {
  const id = (name: string) => `${mode}-${name}`;

  return (
    <section
      aria-labelledby={id("title")}
      className={`${mode} min-w-0 bg-background px-6 pt-6 pb-10 text-foreground`}
    >
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <h2 id={id("title")} className="text-xl font-semibold">
          {title}
        </h2>

        <Block title="Couleurs">
          <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {colors.map(({ name, token, className }) => (
              <li key={token} className="flex items-center gap-2.5">
                <span
                  className={`size-9 shrink-0 rounded-lg border ${className}`}
                />
                <span className="min-w-0">
                  {name}
                  <code className="block text-muted-foreground">{token}</code>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Typographie">
          <p className="text-2xl font-semibold tracking-tight">
            Qui relancer aujourd&apos;hui
          </p>
          <p className="mt-1 text-lg font-semibold">
            Trois contacts attendent ta réponse
          </p>
          <p className="mt-2">
            Rappeler après la démonstration, puis envoyer la proposition avant
            vendredi.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Texte secondaire : dernière prise de contact par email.
          </p>
          <p className="mt-2 tabular-nums">01 99 00 12 34 · 28/12/2026</p>
        </Block>

        <Block title="Boutons">
          <div className="flex flex-wrap gap-2">
            <Button>Ajouter</Button>
            <Button variant="secondary">Modifier</Button>
            <Button variant="outline">Exporter</Button>
            <Button variant="ghost">Annuler</Button>
            <Button variant="destructive">Supprimer</Button>
            <Button disabled>Indisponible</Button>
          </div>
        </Block>

        <Block title="Champs">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={id("name")} label="Nom">
              <Input
                id={id("name")}
                defaultValue="Camille Exemple"
                autoComplete="off"
              />
            </Field>
            <Field id={id("company")} label="Entreprise">
              <Input
                id={id("company")}
                placeholder="Atelier Modèle"
                autoComplete="off"
              />
            </Field>
            <Field id={id("email")} label="Email">
              <Input
                id={id("email")}
                defaultValue="camille@"
                autoComplete="off"
                aria-invalid
                aria-describedby={id("email-error")}
              />
              <p id={id("email-error")} className="text-sm text-destructive">
                L&apos;email n&apos;est pas valide.
              </p>
            </Field>
            <Field id={id("stage")} label="Étape">
              <Select defaultValue={stages[0]}>
                <SelectTrigger id={id("stage")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                {/* La liste s'ouvre hors de la section : on lui redonne le mode. */}
                <SelectContent className={mode}>
                  {stages.map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {stage}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </Block>

        <Block title="Champ de formulaire">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id={id("field-phone")}
              label="Téléphone (facultatif)"
              defaultValue="01 99 00 12 34"
              className="tabular-nums"
            />
            <TextField
              id={id("field-email")}
              label="Email"
              defaultValue="camille@"
              error="L'email n'est pas valide."
            />
            <TextField
              id={id("field-date")}
              label="Relance (facultatif)"
              type="date"
              defaultValue="2026-12-28"
              className="tabular-nums"
            />
            <TextField
              id={id("field-disabled")}
              label="Indisponible"
              defaultValue="Atelier Modèle"
              disabled
            />
          </div>
        </Block>

        <Block title="Fenêtre et panneau">
          <div className="flex flex-wrap gap-2">
            <Dialog>
              <DialogTrigger render={<Button />}>Nouveau contact</DialogTrigger>
              <DialogContent className={mode}>
                <DialogTitle>Nouveau contact</DialogTitle>
                <TextField id={id("dialog-name")} label="Nom" />
                <DialogFooter>
                  <DialogClose render={<Button variant="outline" />}>
                    Annuler
                  </DialogClose>
                  <Button disabled>Ajouter</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger render={<Button variant="outline" />}>
                Ouvrir la fiche
              </SheetTrigger>
              <SheetContent className={`${mode} p-5`}>
                <SheetTitle>Camille Exemple</SheetTitle>
                <TextField
                  id={id("sheet-company")}
                  label="Entreprise"
                  defaultValue="Atelier Modèle"
                />
              </SheetContent>
            </Sheet>
          </div>
        </Block>

        <Block title="Étapes et relances">
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
            {stages.map((stage, index) => (
              <li key={stage} className="flex items-center gap-1.5">
                <StageDot position={index + 1} />
                {stage}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <StageDot position={0} />
              Perdu
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-3">
            <FollowUpBadge label="28/12/2026" due={false} />
            <FollowUpBadge label="Aujourd'hui" due />
          </div>
        </Block>

        <Block title="Squelette de chargement">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
        </Block>

        <Block title="Message">
          <Notice action={<Button variant="secondary">Annuler</Button>}>
            Camille Exemple : Contacté
          </Notice>
        </Block>

        <Block title="Menu">
          <MainNav
            current="/contacts"
            badge={<CountBadge count={3} label="à relancer" />}
            className="static order-none rounded-xl md:h-72"
          />
        </Block>

        <Block title="Choix du thème, pour toute l'app">
          <ThemeToggle />
        </Block>

        <Block title="Carte du pipeline">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <PipelineCard
              name="Camille Exemple"
              company="Atelier Modèle"
              followUp={{ label: "Aujourd'hui", due: true }}
            >
              <Button variant="ghost" size="icon" aria-label="Étape suivante">
                <ArrowRight />
              </Button>
            </PipelineCard>
            <PipelineCard name="Alix Fictif" />
          </div>
        </Block>

        <Block title="Ligne de contact">
          <div className="flex flex-col gap-2">
            <ContactRow
              name="Camille Exemple"
              company="Atelier Modèle"
              email="camille@example.com"
              phone="01 99 00 12 34"
              stage={{ label: stages[2], position: 3 }}
              followUp={{ label: "Aujourd'hui", due: true }}
            />
            <ContactRow
              name="Alix Fictif"
              stage={{ label: "Perdu", position: 1, lost: true }}
            />
          </div>
        </Block>

        <Block title="Carte de contact">
          <div className="flex flex-col gap-2.5">
            <ContactCard name="Alix Fictif" company="Contact sans étape" />
            <ContactCard
              name="Morgan Modèle"
              company="Contact perdu"
              stage={{
                label: "Perdu",
                position: 2,
                total: stages.length,
                lost: true,
              }}
            >
              <Button>Rouvrir</Button>
            </ContactCard>
            <ContactCard
              name="Noa Témoin"
              company="Étape inconnue en base"
              stage={{
                label: "Étape inconnue",
                position: 0,
                total: stages.length,
              }}
            />
            <ContactCard
              name="Camille Exemple"
              company="Atelier Modèle"
              stage={{ label: stages[2], position: 3, total: stages.length }}
              followUp={{ label: "Aujourd'hui", due: true }}
            >
              <Button>Noter un appel</Button>
              <Button variant="outline">Étape suivante</Button>
            </ContactCard>
            <ContactCard
              name="Sacha Specimen"
              company="Studio Fictif"
              stage={{ label: stages[1], position: 2, total: stages.length }}
              followUp={{ label: "28/12/2026", due: false }}
            >
              <Button>Noter un appel</Button>
              <Button variant="outline">Étape suivante</Button>
            </ContactCard>
          </div>
        </Block>
      </div>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t pt-5">
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
