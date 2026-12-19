import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { deliverDue } from "@/lib/push.server";

// Called every minute by the managed schedule "push-tick"; sends the reminders due right now (WIB).
export const Route = createFileRoute("/api/public/jobs/push-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const result = await deliverDue(new Date());
        return Response.json({ success: true, ...result });
      },
    },
  },
});
