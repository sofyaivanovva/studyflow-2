// Сгенерировано из docs/openapi.json. Команда: node frontend/scripts/generate-api-types.mjs

export interface components {
  schemas: {
    "HealthResponse": { "status": "ok"; "version": string; "uptime_seconds": number; "timestamp": string }
    "ReadinessResponse": { "status": "ready" }
    "Task": { "id": number; "course_id": number; "due_at": string | null }
    "Error": { "detail": string; "code": string }
  }
}

export interface paths {
  "/api/health": {
    get: {
      parameters: { "header"?: { "X-Request-ID"?: string } }
      responses: {
        "200": { "headers": { "X-Request-ID": string }; "content": { "application/json": components["schemas"]["HealthResponse"] } }
      }
    }
  }
  "/api/health/ready": {
    get: {
      parameters: { "header"?: { "X-Request-ID"?: string } }
      responses: {
        "200": { "headers": { "X-Request-ID": string }; "content": { "application/json": components["schemas"]["ReadinessResponse"] } }
        "503": { "headers": { "X-Request-ID": string }; "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "DATABASE_UNAVAILABLE" }) } }
      }
    }
  }
  "/api/tasks": {
    get: {
      parameters: { "query"?: { "course_id"?: number; "limit"?: number; "offset"?: number } }
      responses: {
        "200": { "headers": { "X-Total-Count": number }; "content": { "application/json": Array<components["schemas"]["Task"]> } }
        "404": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "COURSE_NOT_FOUND" }) } }
        "422": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "VALIDATION_ERROR" }) } }
        "500": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "INTERNAL_ERROR" }) } }
      }
    }
  }
}
