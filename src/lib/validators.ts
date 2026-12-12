import { z } from "zod";
import { isAllowedRecurrenceRule } from "./recurrence";

// Validation de l'inscription
export const registerSchema = z.object({
  email: z
    .string()
    .min(1, "L'email est requis")
    .email("Email invalide"),
  password: z
    .string()
    .min(8, "Le mot de passe doit faire au moins 8 caractères")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre"
    ),
  name: z
    .string()
    .min(2, "Le nom doit faire au moins 2 caractères")
    .max(50, "Le nom ne peut pas dépasser 50 caractères"),
});

// Validation de la connexion
export const loginSchema = z.object({
  email: z.string().min(1, "L'email est requis").email("Email invalide"),
  password: z.string().min(1, "Le mot de passe est requis"),
});

// Validation mot de passe oublié
export const forgotPasswordSchema = z.object({
  email: z.string().min(1, "L'email est requis").email("Email invalide"),
});

// Validation reset password
export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token requis"),
  password: z
    .string()
    .min(8, "Le mot de passe doit faire au moins 8 caractères")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre"
    ),
});

// Validation magic link
export const magicLinkSchema = z.object({
  email: z.string().min(1, "L'email est requis").email("Email invalide"),
});

// Rappels proposés (minutes avant l'événement), partagés par le formulaire,
// les paramètres, l'API et l'envoi
export const REMINDER_PRESETS = [
  { value: 0, label: "Au début", long: "Au moment de l'événement" },
  { value: 5, label: "5 min", long: "5 minutes avant" },
  { value: 15, label: "15 min", long: "15 minutes avant" },
  { value: 30, label: "30 min", long: "30 minutes avant" },
  { value: 60, label: "1 h", long: "1 heure avant" },
  { value: 120, label: "2 h", long: "2 heures avant" },
  { value: 1440, label: "La veille", long: "1 jour avant" },
  { value: 10080, label: "1 semaine", long: "1 semaine avant" },
] as const;
const REMINDER_VALUES: number[] = REMINDER_PRESETS.map((r) => r.value);

// Validation événement
export const eventSchema = z.object({
  title: z
    .string()
    .min(1, "Le titre est requis")
    .max(100, "Le titre ne peut pas dépasser 100 caractères"),
  description: z.string().max(1000).optional().nullable(),
  location: z.string().max(200).optional().nullable(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isAllDay: z.boolean().default(false),
  visibility: z.enum(["PRIVATE", "SHARED", "BUSY_ONLY"]).default("PRIVATE"),
  status: z.enum(["BUSY", "AVAILABLE", "OUT_OF_FRANCE", "TENTATIVE"]).default("BUSY"),
  categoryId: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  isRecurring: z.boolean().default(false),
  recurrenceRule: z
    .string()
    .optional()
    .nullable()
    .refine((rule) => !rule || isAllowedRecurrenceRule(rule), "Récurrence invalide"),
  recurrenceEnd: z.coerce.date().optional().nullable(),
  // Minutes avant ; absent = ne pas toucher aux rappels (création : rappel par défaut)
  reminders: z
    .array(z.number().int().refine((v) => REMINDER_VALUES.includes(v), "Rappel invalide"))
    .max(5)
    .optional(),
}).refine(
  (data) => data.endDate >= data.startDate,
  { message: "La date de fin doit être après la date de début", path: ["endDate"] }
);

// Validation todo
export const todoSchema = z.object({
  title: z
    .string()
    .min(1, "Le titre est requis")
    .max(200, "Le titre ne peut pas dépasser 200 caractères"),
  description: z.string().max(1000).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  dueDate: z.coerce.date().optional().nullable(),
  isShared: z.boolean().default(false),
  assigneeId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
});

// Validation catégorie
export const categorySchema = z.object({
  name: z
    .string()
    .min(1, "Le nom est requis")
    .max(50, "Le nom ne peut pas dépasser 50 caractères"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Couleur invalide").default("#6366f1"),
  icon: z.string().max(50).optional().nullable(),
});

// Validation invitation partenaire
export const partnerInviteSchema = z.object({
  email: z.string().min(1, "L'email est requis").email("Email invalide"),
  message: z.string().max(500).optional(),
});

// Validation mise à jour profil
export const profileSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  firstName: z.string().max(50).optional().nullable(),
  lastName: z.string().max(50).optional().nullable(),
});

// Validation settings
export const settingsSchema = z.object({
  theme: z.enum(["LIGHT", "DARK", "SYSTEM"]).optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  calendarStartDay: z.number().min(0).max(6).optional(),
  defaultCalendarView: z.enum(["DAY", "WEEK", "MONTH", "YEAR"]).optional(),
  timeFormat: z.enum(["H12", "H24"]).optional(),
  dateFormat: z.string().max(20).optional(),
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  reminderDefault: z.number().refine((v) => v === -1 || REMINDER_VALUES.includes(v)).optional(), // -1 = aucun
  shareLocationWithPartner: z.boolean().optional(),
  showBusyToPartner: z.boolean().optional(),
});

// Types inférés
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type MagicLinkInput = z.infer<typeof magicLinkSchema>;
export type EventInput = z.infer<typeof eventSchema>;
export type TodoInput = z.infer<typeof todoSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type PartnerInviteInput = z.infer<typeof partnerInviteSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;

// ===========================================
// Espace « Nous » (activités, semaine, surprise du mois, réunions, sujets)
// ===========================================
// responsibleId / organizerId / raisedById : id d'un des deux partenaires,
// ou null pour « les deux » (vérifié côté API).
const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();
const optionalDate = z.coerce.date().optional().nullable();
const optionalId = z.string().max(50).optional().nullable();

export const activitySchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis").max(150),
  category: z.enum(["ACTIVE", "CREATIVE", "FOOD", "CULTURE", "COZY"]).optional().nullable(),
  budget: z.enum(["FREE", "LOW", "MEDIUM", "HIGH"]).optional().nullable(),
  location: optionalText(200),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Le lien doit commencer par http(s)://")
    .optional()
    .nullable(),
  notes: optionalText(2000),
  doneTogether: z.boolean().optional(),
});

// Planifier une activité : date libre
export const planSchema = z.object({
  start: z.coerce.date(),
  isAllDay: z.boolean(),
});

// Ajouter une activité ou une discussion à l'ordre du jour (réunion donnée ou prochaine)
export const agendaAddSchema = z
  .object({
    activityId: optionalId,
    topicId: optionalId,
    meetingId: optionalId,
  })
  .refine((v) => !!v.activityId !== !!v.topicId, "Une activité ou une discussion");

// Traiter un point de l'ordre du jour pendant la réunion
export const agendaItemSchema = z.object({
  outcome: z.enum(["PENDING", "PLANNED", "LATER", "RESOLVED", "CONTINUE"]),
  note: optionalText(5000),
  plan: planSchema.optional(), // activité planifiée
});

export const monthlySurpriseSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis").max(150),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mois invalide (AAAA-MM)"),
  date: optionalDate,
  status: z.enum(["NOT_YET", "PREPARING", "DONE"]).optional(),
  activityId: optionalId,
  responsibleId: optionalId,
  secretNotes: optionalText(2000),
});

export const coupleMeetingSchema = z.object({
  title: z.string().trim().min(1, "Le titre est requis").max(150),
  type: z.enum(["MONTHLY", "EXCEPTIONAL"]).optional(),
  status: z.enum(["TO_PLAN", "PLANNED", "DONE"]).optional(),
  date: optionalDate,
  isAllDay: z.boolean().optional(),
  location: optionalText(200),
  notes: optionalText(10000),
  organizerId: optionalId,
});

export const topicSchema = z.object({
  title: z.string().trim().min(1, "Le sujet est requis").max(200),
  priority: z.enum(["URGENT", "IMPORTANT", "TO_PLAN", "DISCUSSED"]).optional(),
  status: z.enum(["NOT_YET", "PLANNED", "IN_PROGRESS", "RESOLVED"]).optional(),
  discussionDate: optionalDate,
  actions: optionalText(5000),
  raisedById: optionalId,
});

// Idées du moment : réaction (null = retirer) et filtres de la liste
export const ideaReactionSchema = z.object({ value: z.enum(["LIKE", "HIDE"]).nullable() });

// Réglages de la synchro Google Agenda
export const googleCalendarSettingsSchema = z.object({
  calendarId: z.string().trim().min(1).max(300).optional(),
  exportPrivate: z.boolean().optional(),
  includePartnerShared: z.boolean().optional(),
  importVisibility: z.enum(["PRIVATE", "SHARED", "BUSY_ONLY"]).optional(),
});

export const ideaQuerySchema = z.object({
  when: z.enum(["all", "weekend", "week", "month"]).catch("all"),
  view: z.enum(["all", "liked", "hidden"]).catch("all"),
  source: z.enum(["QFAP", "SORTIRAPARIS"]).optional().catch(undefined),
  category: z.enum(["ACTIVE", "CREATIVE", "FOOD", "CULTURE", "COZY"]).optional().catch(undefined),
  free: z.literal("1").optional().catch(undefined),
  kids: z.literal("1").optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  offset: z.coerce.number().int().min(0).max(10000).catch(0),
});

export type ActivityInput = z.infer<typeof activitySchema>;
export type MonthlySurpriseInput = z.infer<typeof monthlySurpriseSchema>;
export type CoupleMeetingInput = z.infer<typeof coupleMeetingSchema>;
export type TopicInput = z.infer<typeof topicSchema>;
