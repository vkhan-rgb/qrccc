import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  qrCodeQuota: integer("qr_code_quota").notNull().default(10),
  usedQuota: integer("used_quota").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const qrCodes = pgTable("qr_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  destinationUrl: text("destination_url").notNull(),
  shortCode: text("short_code").notNull().unique(),
  category: text("category"),
  logo: text("logo"), // Base64 encoded logo
  foregroundColor: text("foreground_color").default("#000000"),
  backgroundColor: text("background_color").default("#FFFFFF"),
  cornerSquareStyle: text("corner_square_style", { enum: ["square", "rounded", "dot"] }).default("square"),
  cornerDotStyle: text("corner_dot_style", { enum: ["square", "rounded", "dot"] }).default("square"),
  isActive: boolean("is_active").notNull().default(true),
  scanCount: integer("scan_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const scans = pgTable("scans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  qrCodeId: varchar("qr_code_id").notNull().references(() => qrCodes.id, { onDelete: "cascade" }),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  country: text("country"),
  city: text("city"),
  device: text("device"),
  browser: text("browser"),
  os: text("os"),
  referer: text("referer"),
  scannedAt: timestamp("scanned_at").notNull().defaultNow(),
});

export const activationKeys = pgTable("activation_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  keyCode: text("key_code").notNull().unique(),
  qrCodeQuantity: integer("qr_code_quantity").notNull(),
  isUsed: boolean("is_used").notNull().default(false),
  usedBy: varchar("used_by").references(() => users.id),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  usedAt: timestamp("used_at"),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  qrCodes: many(qrCodes),
  usedActivationKeys: many(activationKeys),
}));

export const qrCodesRelations = relations(qrCodes, ({ one, many }) => ({
  user: one(users, {
    fields: [qrCodes.userId],
    references: [users.id],
  }),
  scans: many(scans),
}));

export const scansRelations = relations(scans, ({ one }) => ({
  qrCode: one(qrCodes, {
    fields: [scans.qrCodeId],
    references: [qrCodes.id],
  }),
}));

export const activationKeysRelations = relations(activationKeys, ({ one }) => ({
  usedByUser: one(users, {
    fields: [activationKeys.usedBy],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertQrCodeSchema = createInsertSchema(qrCodes).omit({
  id: true,
  userId: true,
  shortCode: true,
  scanCount: true,
  createdAt: true,
  updatedAt: true,
});

export const insertScanSchema = createInsertSchema(scans).omit({
  id: true,
  scannedAt: true,
});

export const insertActivationKeySchema = createInsertSchema(activationKeys).omit({
  id: true,
  keyCode: true,
  isUsed: true,
  usedBy: true,
  createdAt: true,
  usedAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type QrCode = typeof qrCodes.$inferSelect;
export type InsertQrCode = z.infer<typeof insertQrCodeSchema>;
export type Scan = typeof scans.$inferSelect;
export type InsertScan = z.infer<typeof insertScanSchema>;
export type ActivationKey = typeof activationKeys.$inferSelect;
export type InsertActivationKey = z.infer<typeof insertActivationKeySchema>;
