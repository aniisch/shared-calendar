"use client";

import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Formulaire générique de l'espace « Nous » : chaque section décrit ses
// champs, ce composant affiche le dialogue et renvoie les valeurs.

export type FieldValue = string | boolean | string[] | null;
export type FormValues = Record<string, FieldValue>;

export interface Option {
  value: string;
  label: string;
}

export type Field =
  | { name: string; label: string; type: "text" | "url"; placeholder?: string; required?: boolean }
  | { name: string; label: string; type: "textarea"; placeholder?: string; rows?: number }
  | { name: string; label: string; type: "date" | "datetime" | "month" }
  | { name: string; label: string; type: "select"; options: Option[]; emptyLabel?: string }
  | { name: string; label: string; type: "checkbox"; hint?: string }
  | { name: string; label: string; type: "multi"; options: Option[]; emptyText?: string };

interface FieldDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: Field[];
  initial: FormValues;
  submitLabel?: string;
  onSubmit: (values: FormValues) => Promise<void>;
  onDelete?: () => Promise<void>;
  // Champs affichés selon les valeurs courantes (ex. heure seulement si pas « journée entière »)
  visible?: (field: Field, values: FormValues) => boolean;
}

const inputClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-base";

export function FieldDialog({ open, onOpenChange, title, description, fields, initial, submitLabel = "Enregistrer", onSubmit, onDelete, visible }: FieldDialogProps) {
  const [values, setValues] = useState<FormValues>(initial);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Réinitialiser à l'ouverture
  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      setValues(initial);
      setError(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: string, value: FieldValue) => setValues((v) => ({ ...v, [name]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("save");
    setError(null);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!onDelete || !window.confirm("Supprimer définitivement ?")) return;
    setBusy("delete");
    try {
      await onDelete();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {fields.filter((f) => !visible || visible(f, values)).map((field) => {
            const id = `field-${field.name}`;
            const value = values[field.name];
            switch (field.type) {
              case "text":
              case "url":
                return (
                  <div key={field.name} className="space-y-1.5">
                    <Label htmlFor={id}>{field.label}</Label>
                    <Input id={id} type={field.type} className="h-11 text-base" placeholder={field.placeholder} required={field.required}
                      value={(value as string) ?? ""} onChange={(e) => set(field.name, e.target.value)} />
                  </div>
                );
              case "textarea":
                return (
                  <div key={field.name} className="space-y-1.5">
                    <Label htmlFor={id}>{field.label}</Label>
                    <Textarea id={id} rows={field.rows ?? 3} className="text-base" placeholder={field.placeholder}
                      value={(value as string) ?? ""} onChange={(e) => set(field.name, e.target.value)} />
                  </div>
                );
              case "date":
              case "datetime":
              case "month":
                return (
                  <div key={field.name} className="space-y-1.5">
                    <Label htmlFor={id}>{field.label}</Label>
                    <input id={id} className={inputClass} type={field.type === "datetime" ? "datetime-local" : field.type}
                      value={(value as string) ?? ""} onChange={(e) => set(field.name, e.target.value || null)} />
                  </div>
                );
              case "select":
                return (
                  <div key={field.name} className="space-y-1.5">
                    <Label htmlFor={id}>{field.label}</Label>
                    <select id={id} className={inputClass} value={(value as string) ?? ""}
                      onChange={(e) => set(field.name, e.target.value || null)}>
                      {field.emptyLabel !== undefined && <option value="">{field.emptyLabel}</option>}
                      {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                );
              case "checkbox":
                return (
                  <label key={field.name} htmlFor={id} className="flex items-center gap-3 min-h-11 cursor-pointer">
                    <input id={id} type="checkbox" className="h-5 w-5 accent-primary" checked={value === true}
                      onChange={(e) => set(field.name, e.target.checked)} />
                    <span>
                      {field.label}
                      {field.hint && <span className="block text-xs text-muted-foreground">{field.hint}</span>}
                    </span>
                  </label>
                );
              case "multi": {
                const selected = (value as string[]) ?? [];
                return (
                  <div key={field.name} className="space-y-1.5">
                    <Label>{field.label}</Label>
                    {field.options.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{field.emptyText ?? "Aucun élément"}</p>
                    ) : (
                      <div className="flex flex-wrap gap-2" role="group" aria-label={field.label}>
                        {field.options.map((o) => {
                          const on = selected.includes(o.value);
                          return (
                            <button key={o.value} type="button" aria-pressed={on}
                              onClick={() => set(field.name, on ? selected.filter((v) => v !== o.value) : [...selected, o.value])}
                              className={cn("min-h-9 px-3 rounded-full border text-sm text-left", on ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}>
                              {o.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
            }
          })}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="gap-2 sm:justify-between">
            {onDelete ? (
              <Button type="button" variant="ghost" className="text-destructive" onClick={remove} disabled={busy !== null}>
                {busy === "delete" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
                Supprimer
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
              <Button type="submit" disabled={busy !== null}>
                {busy === "save" && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {submitLabel}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
