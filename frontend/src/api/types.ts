// Сгенерировано из docs/openapi.json. Команда: node frontend/scripts/generate-api-types.mjs

export interface components {
  schemas: {
    "HealthResponse": { "status": "ok"; "version": string; "uptime_seconds": number; "timestamp": string }
    "ReadinessResponse": { "status": "ready" }
    "Task": { "id": number; "course_id": number; "due_at": string | null; "title": string; "status": "todo" | "in_progress" | "done" }
    "Error": { "detail": string; "code": string }
    "TaskCreate": { "title": string; "course_id": number; "status"?: "todo" | "in_progress" | "done"; "due_at"?: string | null }
    "TaskPatch": { "title"?: string; "course_id"?: number; "status"?: "todo" | "in_progress" | "done"; "due_at"?: string | null }
    "CourseCreate": { "name": string }
    "CourseResponse": { "id": number; "name": string }
    "TaskSummary": { "todo": number; "in_progress": number; "done": number; "total": number }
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
      parameters: { "query"?: { "course_id"?: number; "status"?: "todo" | "in_progress" | "done"; "limit"?: number; "offset"?: number } }
      responses: {
        "200": { "headers": { "X-Total-Count": number }; "content": { "application/json": Array<components["schemas"]["Task"]> } }
        "404": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "COURSE_NOT_FOUND" }) } }
        "422": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "VALIDATION_ERROR" }) } }
        "500": { "content": { "application/json": (components["schemas"]["Error"]) & ({ "code"?: "INTERNAL_ERROR" }) } }
      }
    }
    post: {
      "requestBody": { "content": { "application/json": components["schemas"]["TaskCreate"] } }
      responses: {
        "201": { "content": { "application/json": components["schemas"]["Task"] } }
        "404": { "content": { "application/json": { "detail": string; "code": "COURSE_NOT_FOUND" } } }
        "422": { "content": { "application/json": { "detail": string; "code": "VALIDATION_ERROR" } } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
  }
  "/api/tasks/summary": {
    get: {
      parameters: { "query"?: { "course_id"?: number } }
      responses: {
        "200": { "content": { "application/json": components["schemas"]["TaskSummary"] } }
        "404": { "content": { "application/json": { "detail": string; "code": "COURSE_NOT_FOUND" } } }
        "422": { "content": { "application/json": { "detail": string; "code": "VALIDATION_ERROR" } } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
  }
  "/api/tasks/{task_id}": {
    patch: {
      parameters: { "path": { "task_id": number } }
      "requestBody": { "content": { "application/json": components["schemas"]["TaskPatch"] } }
      responses: {
        "200": { "content": { "application/json": components["schemas"]["Task"] } }
        "404": { "content": { "application/json": { "detail": string; "code": "TASK_NOT_FOUND" | "COURSE_NOT_FOUND" } } }
        "422": { "content": { "application/json": { "detail": string; "code": "VALIDATION_ERROR" } } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
    delete: {
      parameters: { "path": { "task_id": number } }
      responses: {
        "204": { "content": never }
        "404": { "content": { "application/json": { "detail": string; "code": "TASK_NOT_FOUND" } } }
        "422": { "content": { "application/json": { "detail": string; "code": "VALIDATION_ERROR" } } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
  }
  "/api/courses": {
    get: {
      responses: {
        "200": { "content": { "application/json": Array<components["schemas"]["CourseResponse"]> } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
    post: {
      "requestBody": { "content": { "application/json": components["schemas"]["CourseCreate"] } }
      responses: {
        "201": { "content": { "application/json": components["schemas"]["CourseResponse"] } }
        "422": { "content": { "application/json": { "detail": string; "code": "VALIDATION_ERROR" } } }
        "500": { "content": { "application/json": { "detail": string; "code": "INTERNAL_ERROR" } } }
      }
    }
  }
}
