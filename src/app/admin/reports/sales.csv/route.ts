import { csvResponse } from "@/server/reports/csv-response";
import { salesCsv } from "@/server/reports/service";

export const GET = (request: Request) => csvResponse(request, "sales", salesCsv);
