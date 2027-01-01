/**
 * Lien « Écrire ». Le contenu de l'email est encodé : un `?` ou un `&` ne peut
 * pas ajouter de champ au message. Le @ reste tel quel, il sépare l'adresse.
 */
export function mailtoLink(email: string): string {
  return `mailto:${email.split("@").map(encodeURIComponent).join("@")}`;
}
