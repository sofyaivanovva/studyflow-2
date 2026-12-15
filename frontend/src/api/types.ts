// Сгенерировано из docs/openapi.json. Команда: node frontend/scripts/generate-api-types.mjs

export interface components {
  schemas: {
    "HealthResponse": { "status": "ok" }
    "Task": { "id": number; "course_id": number; "due_at": string | null }
    "Error": { "detail": string; "code": string }
  }
}

export interface paths {
  "/api/health": {
    get: {
      responses: {
        "200": { "content": { "application/json": components["schemas"]["HealthResponse"] } }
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
