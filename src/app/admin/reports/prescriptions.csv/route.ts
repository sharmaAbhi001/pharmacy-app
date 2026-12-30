import { csvResponse } from "@/server/reports/csv-response";
import { registerCsv } from "@/server/reports/service";

export const GET = (request: Request) => csvResponse(request, "prescriptions", registerCsv);
