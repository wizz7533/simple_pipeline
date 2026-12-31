import { Button } from "@/components/ui/button";

export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <>
      <p role="alert" className="text-muted-foreground">
        La page n&apos;a pas pu s&apos;afficher ou ton dernier changement
        n&apos;a pas été enregistré. Réessaie dans un instant.
      </p>
      <Button onClick={() => retry()} className="self-start">
        Réessayer
      </Button>
    </>
  );
}
