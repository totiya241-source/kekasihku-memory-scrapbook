import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { kuliahSchema } from "./push-schedule";
import { isPushEndpoint, saveSubscription, sendTest, vapidPublicKey } from "./push.server";

const endpoint = z.string().max(1000).refine(isPushEndpoint, "Not a browser push address");

const saveSchema = z.object({
  endpoint,
  p256dh: z.string().min(20).max(200),
  auth: z.string().min(8).max(100),
  kuliah: kuliahSchema,
  nightModeDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
});

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => ({
  publicKey: await vapidPublicKey(),
}));

// No sign-in in this app: the browser's own secret push address identifies the device.
export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((d) => saveSchema.parse(d))
  .handler(async ({ data }) => saveSubscription(data));

export const sendTestPush = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ endpoint }).parse(d))
  .handler(async ({ data }) => sendTest(data.endpoint, 5000));
